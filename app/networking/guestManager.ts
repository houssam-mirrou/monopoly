import type Peer from 'peerjs'
import type { DataConnection } from 'peerjs'
import type { CharacterId, GameAction, GameState, TokenId } from '~/types/game'
import type { LobbyState, ReconnectCredentials, TradeChatMessage } from '~/types/networking'
import { attachMessageListener, createPeerInstance, sendTypedMessage, type IceServerConfig } from '~/networking/peerClient'
import type { NetworkMessage } from '~/networking/protocol'
import { roomCodeToPeerId } from '~/networking/roomManager'
import { normalizeRoomCode, sanitizeUsername } from '~/networking/validation'
import { generateSecureId } from '~/utils/random'

export interface GuestCallbacks {
  onStatusChanged: (
    status: 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'error',
    detail?: string,
  ) => void
  onJoined: (creds: ReconnectCredentials, lobby: LobbyState) => void
  onReconnected: (lobby: LobbyState, state: GameState | null) => void
  onRejected: (reason: string, code: string) => void
  onLobbyUpdated: (lobby: LobbyState) => void
  onGameStarted: (state: GameState) => void
  onGameStateSync: (state: GameState) => void
  onActionRejected: (reason: string) => void
  onLatencyUpdate: (ms: number) => void
  onHostUnavailable: (reason: string) => void
  onTradeChat?: (msg: TradeChatMessage) => void
  onLateJoinPending?: (message: string) => void
  onSpectateAccepted?: (spectatorId: string, lobby: LobbyState, state: GameState) => void
}

export class GuestManager {
  private peer: Peer | null = null
  private hostConn: DataConnection | null = null
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private lastHostMessageAt = 0
  private localPlayerId: string | null = null
  private destroyed = false

  constructor(private readonly callbacks: GuestCallbacks) {}

  async joinRoom(params: {
    roomCode: string
    username: string
    preferredCharacter?: CharacterId
    preferredToken?: TokenId
    iceServers?: IceServerConfig[]
    lateJoinMode?: 'play' | 'spectate'
  }): Promise<void> {
    this.destroy()
    this.destroyed = false
    const code = normalizeRoomCode(params.roomCode)
    const cleanName = sanitizeUsername(params.username) || 'L3ab'
    const hostPeerId = roomCodeToPeerId(code)

    this.callbacks.onStatusChanged('connecting', `Kan-connectiw l room ${code}...`)

    const { peer } = await createPeerInstance(undefined, { iceServers: params.iceServers })
    this.peer = peer
    this.bindPeerLifecycle()

    await this.openHostConnection(hostPeerId, () => {
      if (!this.hostConn) return
      sendTypedMessage(this.hostConn, {
        type: 'JOIN_REQUEST',
        roomCode: code,
        username: cleanName,
        preferredCharacter: params.preferredCharacter,
        preferredToken: params.preferredToken,
        sessionId: generateSecureId('sess'),
        lateJoinMode: params.lateJoinMode,
      })
    })
  }

  async reconnectRoom(
    creds: ReconnectCredentials,
    iceServers?: IceServerConfig[],
  ): Promise<void> {
    this.destroy()
    this.destroyed = false
    this.callbacks.onStatusChanged('reconnecting', `Reconnecting to room ${creds.roomCode}...`)

    const { peer } = await createPeerInstance(undefined, { iceServers })
    this.peer = peer
    this.bindPeerLifecycle()

    await this.openHostConnection(creds.hostPeerId, () => {
      if (!this.hostConn) return
      sendTypedMessage(this.hostConn, {
        type: 'RECONNECT_REQUEST',
        roomCode: creds.roomCode,
        playerId: creds.playerId,
        reconnectToken: creds.reconnectToken,
      })
    })
  }

  private openHostConnection(hostPeerId: string, onOpenSend: () => void): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.peer) {
        reject(new Error('Peer not initialized'))
        return
      }

      const peer = this.peer
      const conn = peer.connect(hostPeerId, { reliable: true })
      this.hostConn = conn
      attachMessageListener(conn, (msg) => this.handleHostMessage(msg, hostPeerId))

      const connectionFailure =
        'Ma t7ellch l-itissal WebRTC m3a Mol room. Khalliw tab dyal Mol room m7loula. Jerrbo réseau akhor wla TURN f Parametres.'
      let pending = true
      const clearPending = () => {
        pending = false
        clearTimeout(timeout)
        peer.off('error', onPeerError)
      }
      const fail = (message: string) => {
        if (!pending) return
        clearPending()
        if (!this.destroyed) {
          this.destroy()
          this.callbacks.onStatusChanged('error', message)
        }
        reject(new Error(message))
      }
      const onPeerError = (error: Error & { type?: string }) => {
        fail(error.type === 'peer-unavailable'
          ? 'Room ma kaynach wla Mol room khrej. T2ekked mn code o khalli Mol room y7ellha.'
          : error.message)
      }
      const timeout = setTimeout(() => fail(connectionFailure), 15000)
      peer.on('error', onPeerError)

      conn.once('open', () => {
        if (!pending || this.destroyed) return
        clearPending()
        this.lastHostMessageAt = Date.now()
        this.startHeartbeat()
        onOpenSend()
        resolve()
      })

      conn.on('close', () => {
        if (pending) {
          fail(connectionFailure)
          return
        }
        if (this.destroyed) return
        this.callbacks.onStatusChanged('disconnected', 'T9te3 l-itissal m3a Mol room.')
        this.callbacks.onHostUnavailable('T9te3 l-itissal m3a Mol room.')
      })

      conn.on('iceStateChanged', (iceState) => {
        if (this.destroyed) return
        if (pending) {
          if (iceState === 'failed' || iceState === 'closed') fail(connectionFailure)
          return
        }
        if (iceState === 'disconnected' || iceState === 'failed' || iceState === 'closed') {
          this.callbacks.onStatusChanged('disconnected', 'Connexion WebRTC t9et3at.')
          this.callbacks.onHostUnavailable('T9te3 l-itissal m3a Mol room.')
        }
      })

      conn.on('error', (err) => {
        if (this.destroyed) return
        if (pending) fail(connectionFailure)
        else this.callbacks.onStatusChanged('error', err.message)
      })
    })
  }

  private bindPeerLifecycle(): void {
    if (!this.peer) return
    this.peer.on('error', (err) => {
      if (this.destroyed) return
      if (err.message.includes('Could not connect to peer')) {
        this.callbacks.onStatusChanged('error', 'Room ma kaynach wla Mol room khrej.')
        this.callbacks.onHostUnavailable('Room ma kaynach wla Mol room khrej.')
      } else {
        this.callbacks.onStatusChanged('error', err.message)
      }
    })
  }

  private handleHostMessage(msg: NetworkMessage, hostPeerId: string): void {
    this.lastHostMessageAt = Date.now()

    switch (msg.type) {
      case 'JOIN_ACCEPTED': {
        this.localPlayerId = msg.playerId
        this.callbacks.onStatusChanged('connected')
        const selfSlot = msg.lobby.slots.find((s) => s.playerId === msg.playerId)
        this.callbacks.onJoined(
          {
            roomCode: msg.lobby.roomCode,
            hostPeerId,
            playerId: msg.playerId,
            reconnectToken: msg.reconnectToken,
            username: selfSlot?.name ?? 'Player',
            savedAt: Date.now(),
          },
          msg.lobby,
        )
        break
      }

      case 'RECONNECT_ACCEPTED': {
        this.localPlayerId = msg.playerId
        this.callbacks.onStatusChanged('connected')
        this.callbacks.onReconnected(msg.lobby, msg.state as GameState | null)
        break
      }

      case 'JOIN_REJECTED': {
        this.callbacks.onStatusChanged('error', msg.reason)
        this.callbacks.onRejected(msg.reason, msg.code)
        break
      }

      case 'LOBBY_UPDATED':
        this.callbacks.onLobbyUpdated(msg.lobby)
        break

      case 'GAME_STARTED':
        this.callbacks.onGameStarted(msg.state as GameState)
        break

      case 'GAME_STATE_SYNC':
      case 'GAME_OVER':
        this.callbacks.onGameStateSync(msg.state as GameState)
        break

      case 'ACTION_REJECTED':
        this.callbacks.onActionRejected(msg.reason)
        break

      case 'TRADE_CHAT':
        this.callbacks.onTradeChat?.({
          id: msg.id,
          fromPlayerId: msg.fromPlayerId,
          toPlayerId: msg.toPlayerId,
          senderName: msg.senderName,
          text: msg.text,
          timestamp: msg.timestamp,
        })
        break

      case 'LATE_JOIN_PENDING':
        this.callbacks.onLateJoinPending?.(msg.message)
        break

      case 'SPECTATE_ACCEPTED':
        this.localPlayerId = msg.playerId
        this.callbacks.onStatusChanged('connected')
        this.callbacks.onSpectateAccepted?.(msg.playerId, msg.lobby, msg.state as GameState)
        break

      case 'PING':
        if (this.hostConn) {
          sendTypedMessage(this.hostConn, {
            type: 'PONG',
            sentAt: msg.sentAt,
            receivedAt: Date.now(),
          })
        }
        break

      case 'PONG': {
        const rtt = Math.max(1, Date.now() - msg.sentAt)
        this.callbacks.onLatencyUpdate(rtt)
        break
      }
    }
  }

  public setReady(ready: boolean): void {
    if (!this.hostConn || !this.localPlayerId) return
    sendTypedMessage(this.hostConn, {
      type: 'PLAYER_READY',
      playerId: this.localPlayerId,
      ready,
    })
  }

  public selectCharacter(characterId: CharacterId): void {
    if (!this.hostConn || !this.localPlayerId) return
    sendTypedMessage(this.hostConn, {
      type: 'CHARACTER_SELECTED',
      playerId: this.localPlayerId,
      characterId,
    })
  }

  public selectToken(tokenId: TokenId): void {
    if (!this.hostConn || !this.localPlayerId) return
    sendTypedMessage(this.hostConn, {
      type: 'TOKEN_SELECTED',
      playerId: this.localPlayerId,
      tokenId,
    })
  }

  public sendAction(action: GameAction): boolean {
    if (!this.hostConn) return false
    return sendTypedMessage(this.hostConn, {
      type: 'ACTION_REQUEST',
      action,
    })
  }

  public sendTradeChat(msg: TradeChatMessage): boolean {
    if (!this.hostConn) return false
    return sendTypedMessage(this.hostConn, {
      type: 'TRADE_CHAT',
      ...msg,
    })
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer)
    this.heartbeatTimer = setInterval(() => {
      if (this.destroyed || !this.hostConn?.open || !this.localPlayerId) return
      const now = Date.now()
      sendTypedMessage(this.hostConn, { type: 'PING', sentAt: now })
      if (now - this.lastHostMessageAt > 12000) {
        this.callbacks.onStatusChanged('disconnected', 'Host heartbeat timed out.')
        this.callbacks.onHostUnavailable('Host connection timed out.')
      }
    }, 3000)
  }

  public destroy(): void {
    this.destroyed = true
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
    if (this.hostConn) {
      try {
        this.hostConn.close()
      } catch {
        // Ignore
      }
      this.hostConn = null
    }
    if (this.peer) {
      try {
        this.peer.destroy()
      } catch {
        // Ignore
      }
      this.peer = null
    }
  }
}
