import Peer, { type DataConnection, type PeerOptions } from 'peerjs'
import type { NetworkMessage } from '~/networking/protocol'
import { parseNetworkMessage } from '~/networking/validation'

export interface IceServerConfig {
  urls: string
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

export function createPeerInstance(
  desiredId?: string,
  options?: PeerClientOptions,
): Promise<{ peer: Peer; id: string }> {
  return new Promise((resolve, reject) => {
    const iceServers =
      options?.iceServers && options.iceServers.length > 0
        ? options.iceServers
        : DEFAULT_ICE_SERVERS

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
