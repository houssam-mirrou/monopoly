import Peer, { type DataConnection, type PeerOptions } from 'peerjs'
import { z } from 'zod'
import type { NetworkMessage } from '~/networking/protocol'
import { parseNetworkMessage } from '~/networking/validation'

export interface IceServerConfig {
  urls: string | string[]
  username?: string
  credential?: string
}

export interface PeerClientOptions {
  iceServers?: IceServerConfig[]
  debug?: number
}

const DEFAULT_ICE_SERVERS: IceServerConfig[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

const relayResponse = z.object({
  iceServers: z.array(z.object({
    urls: z.union([z.string(), z.array(z.string()).min(1)]),
    username: z.string().min(1),
    credential: z.string().min(1),
  })).min(1),
})

async function getIceServers(customServers?: IceServerConfig[]): Promise<IceServerConfig[]> {
  if (customServers?.length) return customServers

  const endpoint = import.meta.env.VITE_WEBRTC_ICE_URL?.trim()
  if (!endpoint) return DEFAULT_ICE_SERVERS

  try {
    const response = await fetch(endpoint, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    })
    if (!response.ok) throw new Error('Relay credential request failed')

    const { iceServers } = relayResponse.parse(await response.json())
    const relayServers = iceServers.map((server) => ({
      ...server,
      urls: (typeof server.urls === 'string' ? [server.urls] : server.urls)
        .filter((url) => /^turns?:[^\s]+$/i.test(url)),
    })).filter((server) => server.urls.length > 0)

    if (!relayServers.length) throw new Error('Relay credential response had no TURN servers')
    return [...DEFAULT_ICE_SERVERS, ...relayServers]
  } catch {
    console.warn('WebRTC relay unavailable. Trying a direct connection.')
    return DEFAULT_ICE_SERVERS
  }
}

export async function createPeerInstance(
  desiredId?: string,
  options?: PeerClientOptions,
): Promise<{ peer: Peer; id: string }> {
  const iceServers = await getIceServers(options?.iceServers)
  return new Promise((resolve, reject) => {
    const peerConfig: PeerOptions = {
      debug: options?.debug ?? 0,
      config: {
        iceServers,
      },
    }

    const peer = desiredId ? new Peer(desiredId, peerConfig) : new Peer(peerConfig)

    const timer = setTimeout(() => {
      peer.destroy()
      reject(new Error('Signaling server connection timed out.'))
    }, 15000)

    peer.once('open', (id) => {
      clearTimeout(timer)
      resolve({ peer, id })
    })

    peer.once('error', (err) => {
      clearTimeout(timer)
      reject(err)
    })
  })
}

export function sendTypedMessage(conn: DataConnection, message: NetworkMessage): boolean {
  if (!conn.open) return false
  try {
    // Strip undefined keys before PeerJS BinaryPack serializes them as null
    const cleanPayload = JSON.parse(JSON.stringify(message))
    conn.send(cleanPayload)
    return true
  } catch {
    return false
  }
}

export function attachMessageListener(
  conn: DataConnection,
  onMessage: (msg: NetworkMessage) => void,
  onInvalid?: (reason: string) => void,
): void {
  conn.on('data', (raw) => {
    const parsed = parseNetworkMessage(raw)
    if (parsed.ok) {
      onMessage(parsed.message)
    } else {
      onInvalid?.(parsed.reason)
    }
  })
}
