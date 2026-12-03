import type Peer from 'peerjs'
import type { DataConnection } from 'peerjs'
import { CHARACTERS } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import type { GameAction, GameState, TokenId } from '~/types/game'
import type { LateJoinRequestNotice, LobbyState, TradeChatMessage } from '~/types/networking'
import { applyAction } from '~/engine/gameEngine'
import { attachMessageListener, createPeerInstance, sendTypedMessage, type IceServerConfig } from '~/networking/peerClient'
import type { NetworkMessage } from '~/networking/protocol'
import {
  addHumanToLobby,
  createInitialLobbyState,
  createRoomIdentity,
  findAvailableCharacter,
  findAvailableToken,
} from '~/networking/roomManager'
import { PeerRateLimiter, sanitizeUsername, validatePlayerName } from '~/networking/validation'
import { generateSecureId } from '~/utils/random'

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T
}

interface AuthenticatedPeer {
  playerId: string
  reconnectToken: string
  connection: DataConnection
  lastPongAt: number
}

export interface HostCallbacks {
  onLobbyChanged: (lobby: LobbyState) => void
  onGameStateChanged: (state: GameState) => void
  onGuestDisconnected: (playerId: string, playerName: string) => void
  onGuestReconnected: (playerId: string, playerName: string) => void
  onTradeChat?: (msg: TradeChatMessage) => void
  onLateJoinRequested?: (req: LateJoinRequestNotice) => void
  onStatusChanged: (status: 'connecting' | 'connected' | 'disconnected' | 'error', error?: string) => void
}

export class HostManager {
  private peer: Peer | null = null
  private connections = new Map<string, AuthenticatedPeer>() // key = remote peerId
  private pendingLatePeers = new Map<string, { conn: DataConnection; username: string; preferredCharacter?: LobbyState['slots'][0]['characterId']; preferredToken?: TokenId }>()
  private rateLimiter = new PeerRateLimiter(40, 2000)
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private destroyed = false

  public lobby: LobbyState | null = null
  public gameState: GameState | null = null

  constructor(private readonly callbacks: HostCallbacks) {}

  async startRoom(params: {
    hostName: string
    hostCharacterId: LobbyState['slots'][0]['characterId']
    hostTokenId?: TokenId | null
    iceServers?: IceServerConfig[]
  }): Promise<LobbyState> {
    this.destroy()
    this.destroyed = false
    this.callbacks.onStatusChanged('connecting')

    const cleanName = sanitizeUsername(params.hostName) || DARIJA.multiplayer.host
    const hostPlayerId = generateSecureId('host')

    let created: { peer: Peer; id: string } | null = null
    let roomCode = ''

    // Retry room code generation up to 5 times on PeerJS ID collision
    for (let attempt = 0; attempt < 5; attempt++) {
      const identity = createRoomIdentity()
      try {
        created = await createPeerInstance(identity.hostPeerId, { iceServers: params.iceServers })
        roomCode = identity.roomCode
        break
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (attempt === 4 || (!msg.includes('unavailable-id') && !msg.includes('taken'))) {
          if (attempt === 4) {
            this.callbacks.onStatusChanged('error', `Ma t9derch tfet7 room: ${msg}`)
            throw err
          }
        }
      }
    }

    if (!created) {
      throw new Error('Failed to create unique room peer ID.')
    }

    this.peer = created.peer
    this.lobby = createInitialLobbyState({
      roomCode,
      hostPeerId: created.id,
      hostPlayerId,
      hostName: cleanName,
      hostCharacterId: params.hostCharacterId ?? 'businessman',
      hostTokenId: params.hostTokenId ?? undefined,
    })

    this.bindPeerEvents()
    this.startHeartbeat()
    this.callbacks.onStatusChanged('connected')
    this.callbacks.onLobbyChanged(deepClone(this.lobby))

    return this.lobby
  }

  private bindPeerEvents(): void {
    if (!this.peer) return

    this.peer.on('connection', (conn) => {
      // Attach immediately before 'open' so early packets arriving right as the channel opens are never dropped.
      attachMessageListener(
        conn,
        (msg) => this.handleIncomingMessage(conn, msg),
        (reason) => {
          console.warn('[HostManager] Dropped invalid network packet:', reason)
        },
      )

      conn.on('close', () => {
        this.handleConnectionClosed(conn.peer)
      })

      conn.on('iceStateChanged', (iceState) => {
        if (iceState === 'disconnected' || iceState === 'failed' || iceState === 'closed') {
          this.handleConnectionClosed(conn.peer)
        }
      })

      conn.on('error', () => {
        this.handleConnectionClosed(conn.peer)
      })
    })

    this.peer.on('disconnected', () => {
      if (this.destroyed) return
      this.callbacks.onStatusChanged('disconnected', 'T9te3 l-itissal m3a PeerJS.')
      try {
        this.peer?.reconnect()
      } catch {
        // Ignore reconnect error; user sees status
      }
    })

    this.peer.on('error', (err) => {
      if (this.destroyed) return
      this.callbacks.onStatusChanged('error', err.message)
    })
  }

  private handleIncomingMessage(conn: DataConnection, msg: NetworkMessage): void {
    if (!this.rateLimiter.allow(conn.peer)) {
      return
    }

    if (msg.type === 'JOIN_REQUEST') {
      this.handleJoinRequest(conn, msg)
      return
    }

    if (msg.type === 'RECONNECT_REQUEST') {
      this.handleReconnectRequest(conn, msg)
      return
    }

    // All subsequent messages require authenticated connection identity
    const auth = this.connections.get(conn.peer)
    if (!auth) {
      sendTypedMessage(conn, {
        type: 'JOIN_REJECTED',
        code: 'INVALID_ROOM',
        reason: 'Unauthenticated peer connection.',
      })
      return
    }

    auth.lastPongAt = Date.now()

    switch (msg.type) {
      case 'PING':
        sendTypedMessage(conn, {
          type: 'PONG',
          sentAt: msg.sentAt,
          receivedAt: Date.now(),
        })
        break

      case 'PONG':
        auth.lastPongAt = Date.now()
        break

      case 'PLAYER_READY': {
        if (msg.playerId !== auth.playerId || !this.lobby) return
        const slot = this.lobby.slots.find((s) => s.playerId === auth.playerId)
        if (slot) {
          slot.ready = msg.ready
          this.broadcastLobby()
        }
        break
      }

      case 'CHARACTER_SELECTED': {
        if (msg.playerId !== auth.playerId || !this.lobby || this.lobby.status !== 'lobby') return
        const takenByOther = this.lobby.slots.some(
          (s) => s.playerId && s.playerId !== auth.playerId && s.characterId === msg.characterId,
        )
        if (takenByOther) return
        const slot = this.lobby.slots.find((s) => s.playerId === auth.playerId)
        if (slot) {
          slot.characterId = msg.characterId
          if (!slot.tokenId) {
            slot.tokenId = findAvailableToken(
              this.lobby,
              CHARACTERS[msg.characterId].defaultTokenId,
            )
          }
          this.broadcastLobby()
        }
        break
      }

      case 'TOKEN_SELECTED': {
        if (msg.playerId !== auth.playerId || !this.lobby || this.lobby.status !== 'lobby') return
        const takenByOther = this.lobby.slots.some(
          (s) => s.playerId && s.playerId !== auth.playerId && s.tokenId === msg.tokenId,
        )
        if (takenByOther) return
        const slot = this.lobby.slots.find((s) => s.playerId === auth.playerId)
        if (slot) {
          slot.tokenId = msg.tokenId
          this.broadcastLobby()
        }
        break
      }

      case 'ACTION_REQUEST': {
        // Enforce connection identity matches claimed playerId
        if (msg.action.playerId !== auth.playerId) {
          sendTypedMessage(conn, {
            type: 'ACTION_REJECTED',
            actionId: msg.action.actionId,
            reason: 'Player identity mismatch.',
            currentStateVersion: this.gameState?.stateVersion,
          })
          return
        }
        this.processAuthoritativeAction(msg.action, conn)
        break
      }

      case 'TRADE_OFFER': {
        if (msg.offer.fromPlayerId !== auth.playerId) return
        this.processAuthoritativeAction(
          {
            actionId: msg.actionId,
            playerId: auth.playerId,
            gameId: msg.gameId,
            expectedStateVersion: msg.expectedStateVersion,
            payload: { type: 'PROPOSE_TRADE', offer: msg.offer },
          },
          conn,
        )
        break
      }

      case 'TRADE_RESPONSE': {
        if (msg.playerId !== auth.playerId) return
        this.processAuthoritativeAction(
          {
            actionId: msg.actionId,
            playerId: auth.playerId,
            gameId: msg.gameId,
            payload: {
              type: 'RESPOND_TRADE',
              tradeId: msg.tradeId,
              decision: msg.decision,
              counterOffer: msg.counterOffer,
            },
          },
          conn,
        )
        break
      }

      case 'TRADE_CHAT': {
        if (msg.fromPlayerId !== auth.playerId) return
        const chatMsg: TradeChatMessage = {
          id: msg.id,
          fromPlayerId: msg.fromPlayerId,
          toPlayerId: msg.toPlayerId,
          senderName: msg.senderName,
          text: msg.text,
          timestamp: msg.timestamp,
        }
        this.deliverTradeChat(chatMsg)
        break
      }
    }
  }

  public deliverTradeChat(chatMsg: TradeChatMessage): void {
    if (!this.lobby) return
    if (chatMsg.toPlayerId === this.lobby.hostPlayerId || chatMsg.fromPlayerId === this.lobby.hostPlayerId) {
      this.callbacks.onTradeChat?.(chatMsg)
    }
    for (const auth of this.connections.values()) {
      if ((auth.playerId === chatMsg.toPlayerId || auth.playerId === chatMsg.fromPlayerId) && auth.connection.open) {
        sendTypedMessage(auth.connection, {
          type: 'TRADE_CHAT',
          ...chatMsg,
        })
      }
    }
  }

  private handleJoinRequest(
    conn: DataConnection,
    msg: Extract<NetworkMessage, { type: 'JOIN_REQUEST' }>,
  ): void {
    if (!this.lobby || msg.roomCode !== this.lobby.roomCode) {
      sendTypedMessage(conn, {
        type: 'JOIN_REJECTED',
        code: 'INVALID_ROOM',
        reason: 'Code dyal room ma kaynch.',
      })
      return
    }

    const nameCheck = validatePlayerName(msg.username)
    if (!nameCheck.valid) {
      sendTypedMessage(conn, {
        type: 'JOIN_REJECTED',
        code: 'BAD_USERNAME',
        reason: nameCheck.reason ?? DARIJA.validation.emptyName,
      })
      return
    }

    if (this.lobby.status === 'in_game' && this.gameState) {
      if (msg.lateJoinMode === 'spectate') {
        const specId = generateSecureId('spec')
        this.connections.set(conn.peer, {
          playerId: specId,
          reconnectToken: generateSecureId('rtok'),
          connection: conn,
          lastPongAt: Date.now(),
        })
        sendTypedMessage(conn, {
          type: 'SPECTATE_ACCEPTED',
          playerId: specId,
          lobby: this.lobby,
          state: this.gameState,
        })
        return
      }
      if (msg.lateJoinMode === 'play') {
        const hasSpace = this.lobby.slots.some(
          (s) => s.seatIndex < this.lobby!.maxPlayers && s.playerId === null && !s.reserved,
        )
        if (!hasSpace) {
          sendTypedMessage(conn, {
            type: 'JOIN_REJECTED',
            code: 'ROOM_FULL',
            reason: DARIJA.multiplayer.roomFull,
          })
          return
        }
        const requestId = generateSecureId('lj')
        this.pendingLatePeers.set(requestId, {
          conn,
          username: nameCheck.sanitized,
          preferredCharacter: msg.preferredCharacter,
          preferredToken: msg.preferredToken,
        })
        sendTypedMessage(conn, {
          type: 'LATE_JOIN_PENDING',
          roomCode: this.lobby.roomCode,
          message: DARIJA.multiplayer.waitingHostApproval,
        })
        this.callbacks.onLateJoinRequested?.({
          requestId,
          peerId: conn.peer,
          username: nameCheck.sanitized,
          requestedMode: 'play',
          timestamp: Date.now(),
        })
        return
      }
    }

    const added = addHumanToLobby(this.lobby, {
      peerId: conn.peer,
      username: nameCheck.sanitized,
      preferredCharacter: msg.preferredCharacter,
      preferredToken: msg.preferredToken,
    })

    if (!added.ok) {
      sendTypedMessage(conn, {
        type: 'JOIN_REJECTED',
        code: added.code,
        reason: added.reason,
      })
      return
    }

    const reconnectToken = generateSecureId('rtok')
    this.connections.set(conn.peer, {
      playerId: added.slot.playerId!,
      reconnectToken,
      connection: conn,
      lastPongAt: Date.now(),
    })

    sendTypedMessage(conn, {
      type: 'JOIN_ACCEPTED',
      playerId: added.slot.playerId!,
      reconnectToken,
      lobby: this.lobby,
    })

    this.broadcast({ type: 'PLAYER_JOINED', slot: added.slot }, conn.peer)
    this.broadcastLobby()
  }

  public resolveLateJoinRequest(requestId: string, decision: 'accept' | 'spectate' | 'decline'): void {
    const req = this.pendingLatePeers.get(requestId)
    this.pendingLatePeers.delete(requestId)
    if (!req || !req.conn.open || !this.lobby || !this.gameState) return

    if (decision === 'decline') {
      sendTypedMessage(req.conn, {
        type: 'JOIN_REJECTED',
        code: 'ALREADY_STARTED',
        reason: 'Mol room ma9belch talab dyal dokhol.',
      })
      return
    }

    if (decision === 'spectate') {
      const specId = generateSecureId('spec')
      this.connections.set(req.conn.peer, {
        playerId: specId,
        reconnectToken: generateSecureId('rtok'),
        connection: req.conn,
        lastPongAt: Date.now(),
      })
      sendTypedMessage(req.conn, {
        type: 'SPECTATE_ACCEPTED',
        playerId: specId,
        lobby: this.lobby,
        state: this.gameState,
      })
      return
    }

    const openSlot = this.lobby.slots.find(
      (s) => s.seatIndex < this.lobby!.maxPlayers && s.playerId === null && !s.reserved,
    )
    if (!openSlot) {
      sendTypedMessage(req.conn, {
        type: 'JOIN_REJECTED',
        code: 'ROOM_FULL',
        reason: DARIJA.multiplayer.roomFull,
      })
      return
    }

    const playerId = generateSecureId('p')
    const charId = findAvailableCharacter(this.lobby, req.preferredCharacter ?? undefined)
    const tokenId = findAvailableToken(this.lobby, req.preferredToken ?? CHARACTERS[charId].defaultTokenId)
    const reconnectToken = generateSecureId('rtok')

    openSlot.playerId = playerId
    openSlot.peerId = req.conn.peer
    openSlot.name = req.username
    openSlot.characterId = charId
    openSlot.tokenId = tokenId
    openSlot.isHost = false
    openSlot.isAI = false
    openSlot.ready = true
    openSlot.connected = true
    openSlot.lastSeenAt = Date.now()

    this.gameState.players.push({
      id: playerId,
      name: req.username,
      characterId: charId,
      tokenId,
      color: CHARACTERS[charId].colorHex,
      isAI: false,
      cash: this.gameState.rules.startingCash,
      position: 0,
      inJail: false,
      jailTurns: 0,
      jailFreeCards: 0,
      consecutiveDoubles: 0,
      bankrupt: false,
      connected: true,
      seatIndex: this.gameState.players.length,
    })
    this.gameState.stateVersion += 1

    this.connections.set(req.conn.peer, {
      playerId,
      reconnectToken,
      connection: req.conn,
      lastPongAt: Date.now(),
    })

    sendTypedMessage(req.conn, {
      type: 'JOIN_ACCEPTED',
      playerId,
      reconnectToken,
      lobby: this.lobby,
    })
    sendTypedMessage(req.conn, {
      type: 'GAME_STARTED',
      state: this.gameState,
    })

    this.broadcastLobby()
    this.broadcastGameState()
    this.callbacks.onGameStateChanged(deepClone(this.gameState))
  }

  private handleReconnectRequest(
    conn: DataConnection,
    msg: Extract<NetworkMessage, { type: 'RECONNECT_REQUEST' }>,
  ): void {
    if (!this.lobby || msg.roomCode !== this.lobby.roomCode) {
      sendTypedMessage(conn, {
        type: 'JOIN_REJECTED',
        code: 'INVALID_ROOM',
        reason: 'Code dyal room ma b9ach khdam.',
      })
      return
    }

    // Check existing auth record by playerId or matching reconnect token stored
    let matchedToken = ''
    for (const [oldPeerId, info] of this.connections.entries()) {
      if (info.playerId === msg.playerId && info.reconnectToken === msg.reconnectToken) {
        matchedToken = info.reconnectToken
        this.connections.delete(oldPeerId)
        break
      }
    }

    const slot = this.lobby.slots.find((s) => s.playerId === msg.playerId && !s.isAI)
    if (!slot || !matchedToken) {
      sendTypedMessage(conn, {
        type: 'JOIN_REJECTED',
        code: 'INVALID_ROOM',
        reason: 'Ma b9atch sela7iya dyal l-reconnection.',
      })
      return
    }

    slot.peerId = conn.peer
    slot.connected = true
    slot.lastSeenAt = Date.now()

    this.connections.set(conn.peer, {
      playerId: slot.playerId!,
      reconnectToken: matchedToken,
      connection: conn,
      lastPongAt: Date.now(),
    })

    if (this.gameState) {
      const p = this.gameState.players.find((pl) => pl.id === slot.playerId)
      if (p) p.connected = true
      this.callbacks.onGameStateChanged(deepClone(this.gameState))
      this.broadcastGameState()
    }

    sendTypedMessage(conn, {
      type: 'RECONNECT_ACCEPTED',
      playerId: slot.playerId!,
      lobby: this.lobby,
      state: this.gameState,
    })

    this.broadcastLobby()
    this.callbacks.onGuestReconnected(slot.playerId!, slot.name)
  }

  private handleConnectionClosed(remotePeerId: string): void {
    if (this.destroyed) return
    const auth = this.connections.get(remotePeerId)
    if (!auth || !this.lobby) return

    const slot = this.lobby.slots.find((s) => s.playerId === auth.playerId)
    if (!slot) return

    if (this.lobby.status === 'lobby') {
      // Remove player cleanly if still in pre-game lobby
      this.connections.delete(remotePeerId)
      this.rateLimiter.clear(remotePeerId)
      slot.playerId = null
      slot.peerId = null
      slot.name = ''
      slot.characterId = null
      slot.tokenId = null
      slot.ready = false
      slot.connected = false
      this.broadcast({ type: 'PLAYER_LEFT', playerId: auth.playerId, reason: 'Disconnected' })
      this.broadcastLobby()
    } else {
      // In-game: keep auth record with reconnectToken for grace-period reconnection
      slot.connected = false
      if (this.gameState) {
        const gp = this.gameState.players.find((p) => p.id === auth.playerId)
        if (gp) gp.connected = false
        this.callbacks.onGameStateChanged(deepClone(this.gameState))
        this.broadcastGameState()
      }
      this.broadcastLobby()
      this.callbacks.onGuestDisconnected(slot.playerId!, slot.name)
    }
  }

  public kickPlayer(playerId: string): void {
    if (!this.lobby || this.lobby.status !== 'lobby') return
    const slot = this.lobby.slots.find((s) => s.playerId === playerId && !s.isHost)
    if (!slot) return

    for (const [peerId, auth] of this.connections.entries()) {
      if (auth.playerId === playerId) {
        sendTypedMessage(auth.connection, {
          type: 'JOIN_REJECTED',
          code: 'KICKED',
          reason: 'Khrejk Mol room mn salon.',
        })
        auth.connection.close()
        this.connections.delete(peerId)
        break
      }
    }

    slot.playerId = null
    slot.peerId = null
    slot.name = ''
    slot.characterId = null
    slot.tokenId = null
    slot.isAI = false
    slot.ready = false
    slot.connected = false
    this.broadcast({ type: 'PLAYER_LEFT', playerId, reason: 'Khrejo Mol room' })
    this.broadcastLobby()
  }

  public replaceDisconnectedWithAI(playerId: string): void {
    if (!this.gameState || !this.lobby) return
    const player = this.gameState.players.find((p) => p.id === playerId)
    if (!player) return
    player.isAI = true
    player.aiDifficulty = this.lobby.aiDifficulty
    player.connected = true
    if (!player.name.includes('(Bot)')) {
      player.name = `${player.name.slice(0, 14)} (Bot)`
    }
    const slot = this.lobby.slots.find((s) => s.playerId === playerId)
    if (slot) {
      slot.isAI = true
      slot.connected = true
    }
    this.callbacks.onGameStateChanged(deepClone(this.gameState))
    this.broadcastGameState()
    this.broadcastLobby()
  }

  public processAuthoritativeAction(
    action: GameAction,
    sourceConn?: DataConnection,
  ): { accepted: boolean; reason?: string } {
    if (!this.gameState) return { accepted: false, reason: 'L3ba mazal ma bdat.' }

    const result = applyAction(this.gameState, action)
    if (!result.accepted) {
      if (sourceConn) {
        sendTypedMessage(sourceConn, {
          type: 'ACTION_REJECTED',
          actionId: action.actionId,
          reason: result.reason ?? 'Had l7araka ma m9boulach.',
          currentStateVersion: this.gameState.stateVersion,
        })
      }
      return { accepted: false, reason: result.reason }
    }

    this.gameState = result.state
    if (sourceConn) {
      sendTypedMessage(sourceConn, {
        type: 'ACTION_ACCEPTED',
        actionId: action.actionId,
        stateVersion: this.gameState.stateVersion,
      })
    }

    this.callbacks.onGameStateChanged(deepClone(this.gameState))
    this.broadcastGameState()

    if (this.gameState.phase === 'GAME_OVER') {
      this.broadcast({
        type: 'GAME_OVER',
        winnerId: this.gameState.winnerId,
        state: this.gameState,
      })
    }

    return { accepted: true }
  }

  public startGame(initialState: GameState): void {
    if (!this.lobby) return
    this.lobby.status = 'in_game'
    this.gameState = initialState
    this.broadcastLobby()
    this.broadcast({ type: 'GAME_STARTED', state: initialState })
    this.callbacks.onGameStateChanged(deepClone(initialState))
  }

  public updateHostCharacter(characterId: LobbyState['slots'][0]['characterId']): void {
    if (!this.lobby || !characterId) return
    const taken = this.lobby.slots.some(
      (s) => s.playerId && !s.isHost && s.characterId === characterId,
    )
    if (taken) return
    const hostSlot = this.lobby.slots.find((s) => s.isHost)
    if (hostSlot) {
      hostSlot.characterId = characterId
      if (!hostSlot.tokenId) {
        hostSlot.tokenId = findAvailableToken(
          this.lobby,
          CHARACTERS[characterId].defaultTokenId,
        )
      }
      this.broadcastLobby()
    }
  }

  public updateHostToken(tokenId: TokenId): void {
    if (!this.lobby || !tokenId) return
    const taken = this.lobby.slots.some(
      (s) => s.playerId && !s.isHost && s.tokenId === tokenId,
    )
    if (taken) return
    const hostSlot = this.lobby.slots.find((s) => s.isHost)
    if (hostSlot) {
      hostSlot.tokenId = tokenId
      this.broadcastLobby()
    }
  }

  public broadcastLobby(): void {
    if (!this.lobby) return
    // Ensure host character and token are valid
    const hostSlot = this.lobby.slots.find((s) => s.isHost)
    if (hostSlot) {
      if (!hostSlot.characterId) {
        hostSlot.characterId = findAvailableCharacter(this.lobby)
      }
      if (!hostSlot.tokenId) {
        hostSlot.tokenId = findAvailableToken(
          this.lobby,
          CHARACTERS[hostSlot.characterId].defaultTokenId,
        )
      }
    }
    this.callbacks.onLobbyChanged(deepClone(this.lobby))
    this.broadcast({ type: 'LOBBY_UPDATED', lobby: this.lobby })
  }

  public broadcastGameState(): void {
    if (!this.gameState) return
    this.broadcast({ type: 'GAME_STATE_SYNC', state: this.gameState })
  }

  public broadcast(msg: NetworkMessage, excludePeerId?: string): void {
    for (const [peerId, auth] of this.connections.entries()) {
      if (peerId !== excludePeerId && auth.connection.open) {
        sendTypedMessage(auth.connection, msg)
      }
    }
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer)
    this.heartbeatTimer = setInterval(() => {
      if (this.destroyed || !this.lobby) return
      const now = Date.now()
      for (const [peerId, auth] of this.connections.entries()) {
        const slot = this.lobby.slots.find((s) => s.playerId === auth.playerId)
        if (auth.connection.open && slot?.connected) {
          sendTypedMessage(auth.connection, { type: 'PING', sentAt: now })
          if (now - auth.lastPongAt > 18000) {
            this.handleConnectionClosed(peerId)
          }
        }
      }
    }, 5000)
  }

  public destroy(): void {
    this.destroyed = true
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
    for (const auth of this.connections.values()) {
      try {
        auth.connection.close()
      } catch {
        // Ignore
      }
    }
    this.connections.clear()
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
