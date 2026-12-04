import { defineStore } from 'pinia'
import { CHARACTERS } from '~/data/characters'
import type { AIDifficulty, CharacterId, GameAction, GameState, HouseRules, TokenId } from '~/types/game'
import type { LateJoinRequestNotice, PeerConnectionStatus, TradeChatMessage } from '~/types/networking'
import { createNewGame } from '~/engine/gameEngine'
import { GuestManager } from '~/networking/guestManager'
import { HostManager } from '~/networking/hostManager'
import { addAISlotToLobby, canStartLobbyMatch } from '~/networking/roomManager'
import { storageService } from '~/services/storage.service'
import { useGameStore } from '~/stores/game.store'
import { useLobbyStore } from '~/stores/lobby.store'
import { useProfileStore } from '~/stores/profile.store'
import { useSettingsStore } from '~/stores/settings.store'
import { generateSecureId } from '~/utils/random'

let activeHostManager: HostManager | null = null
let activeGuestManager: GuestManager | null = null

export interface DisconnectedGuestNotice {
  playerId: string
  name: string
  since: number
}

export const useMultiplayerStore = defineStore('multiplayer', {
  state: () => ({
    status: 'idle' as PeerConnectionStatus,
    statusDetail: '',
    errorMessage: '',
    lastJoinErrorCode: null as string | null,
    latencyMs: 0,
    disconnectedGuests: [] as DisconnectedGuestNotice[],
    lateJoinRequests: [] as LateJoinRequestNotice[],
    lateJoinPendingMessage: null as string | null,
    isSpectator: false,
    tradeMessages: [] as TradeChatMessage[],
    hostUnavailableReason: null as string | null,
    actionFeedback: null as string | null,
    gamePausedForDisconnect: false,
  }),
  actions: {
    async createOnlineRoom() {
      const profile = useProfileStore()
      const settings = useSettingsStore()
      const lobbyStore = useLobbyStore()
      const gameStore = useGameStore()

      profile.hydrate()
      settings.hydrate()
      this.cleanupConnections()
      this.errorMessage = ''
      this.lastJoinErrorCode = null
      this.hostUnavailableReason = null
      this.disconnectedGuests = []

      activeHostManager = new HostManager({
        onLobbyChanged: (lobby) => {
          lobbyStore.setOnlineLobby(lobby, lobby.hostPlayerId, true)
        },
        onGameStateChanged: (state) => {
          storageService.saveHostSnapshot(state)
          gameStore.syncAuthoritativeState(state)
        },
        onGuestDisconnected: (playerId, playerName) => {
          if (!this.disconnectedGuests.some((d) => d.playerId === playerId)) {
            this.disconnectedGuests.push({
              playerId,
              name: playerName,
              since: Date.now(),
            })
          }
        },
        onGuestReconnected: (playerId) => {
          this.disconnectedGuests = this.disconnectedGuests.filter((d) => d.playerId !== playerId)
          if (this.disconnectedGuests.length === 0) {
            this.gamePausedForDisconnect = false
          }
        },
        onTradeChat: (msg) => {
          if (!this.tradeMessages.some((m) => m.id === msg.id)) {
            this.tradeMessages.push(msg)
          }
        },
        onLateJoinRequested: (req) => {
          if (!this.lateJoinRequests.some((r) => r.requestId === req.requestId)) {
            this.lateJoinRequests.push(req)
          }
        },
        onStatusChanged: (status, err) => {
          this.status = status
          if (err) this.errorMessage = err
        },
      })

      const lobby = await activeHostManager.startRoom({
        hostName: profile.username,
        hostCharacterId: profile.characterId,
        hostTokenId: profile.tokenId,
        iceServers: settings.iceServers,
      })

      lobbyStore.setOnlineLobby(lobby, lobby.hostPlayerId, true)
      return lobby.roomCode
    },

    async joinOnlineRoom(roomCode: string, explicitUsername?: string, lateJoinMode?: 'play' | 'spectate') {
      const profile = useProfileStore()
      const settings = useSettingsStore()
      const lobbyStore = useLobbyStore()
      const gameStore = useGameStore()

      profile.hydrate()
      settings.hydrate()
      const chosenName = (explicitUsername ?? profile.username).trim()
      this.cleanupConnections()
      this.errorMessage = ''
      this.lastJoinErrorCode = null
      this.lateJoinPendingMessage = null
      this.isSpectator = false
      this.hostUnavailableReason = null

      return new Promise<void>((resolve, reject) => {
        let settled = false
        activeGuestManager = new GuestManager({
          onStatusChanged: (status, detail) => {
            this.status = status
            if (detail) this.statusDetail = detail
          },
          onJoined: (creds, lobby) => {
            profile.saveReconnect(creds)
            lobbyStore.setOnlineLobby(lobby, creds.playerId, false)
            if (!settled) {
              settled = true
              resolve()
            }
          },
          onReconnected: (lobby, state) => {
            lobbyStore.setOnlineLobby(lobby, lobbyStore.localPlayerId ?? profile.reconnectCredentials?.playerId ?? '', false)
            if (state) {
              gameStore.syncAuthoritativeState(state, true)
            }
            if (!settled) {
              settled = true
              resolve()
            }
          },
          onRejected: (reason, code) => {
            this.errorMessage = reason
            this.lastJoinErrorCode = code
            if (!settled) {
              settled = true
              reject(new Error(reason))
            }
          },
          onLobbyUpdated: (lobby) => {
            lobbyStore.updateOnlineLobby(lobby)
          },
          onGameStarted: (state) => {
            gameStore.syncAuthoritativeState(state)
            navigateTo('/game')
          },
          onGameStateSync: (state) => {
            gameStore.syncAuthoritativeState(state)
          },
          onActionRejected: (reason) => {
            this.actionFeedback = reason
            setTimeout(() => {
              if (this.actionFeedback === reason) this.actionFeedback = null
            }, 3500)
          },
          onLatencyUpdate: (ms) => {
            this.latencyMs = ms
          },
          onHostUnavailable: (reason) => {
            this.hostUnavailableReason = reason
          },
          onTradeChat: (msg) => {
            if (!this.tradeMessages.some((m) => m.id === msg.id)) {
              this.tradeMessages.push(msg)
            }
          },
          onLateJoinPending: (message) => {
            this.lateJoinPendingMessage = message
          },
          onSpectateAccepted: (spectatorId, lobby, state) => {
            this.isSpectator = true
            this.lateJoinPendingMessage = null
            lobbyStore.setOnlineLobby(lobby, spectatorId, false)
            gameStore.syncAuthoritativeState(state)
            if (!settled) {
              settled = true
              resolve()
            }
            navigateTo('/game')
          },
        })

        activeGuestManager
          .joinRoom({
            roomCode,
            username: chosenName || profile.username,
            preferredCharacter: profile.characterId,
            preferredToken: profile.tokenId,
            iceServers: settings.iceServers,
            lateJoinMode,
          })
          .catch((err) => {
            this.errorMessage = err instanceof Error ? err.message : 'Ma t9derch tdkhol l room.'
            if (!settled) {
              settled = true
              reject(err)
            }
          })
      })
    },

    async reconnectSavedSession() {
      const profile = useProfileStore()
      const settings = useSettingsStore()
      const lobbyStore = useLobbyStore()
      const gameStore = useGameStore()

      profile.hydrate()
      settings.hydrate()
      const creds = profile.reconnectCredentials
      if (!creds) throw new Error('No saved online session found.')

      this.cleanupConnections()
      this.errorMessage = ''
      this.hostUnavailableReason = null

      return new Promise<'lobby' | 'game'>((resolve, reject) => {
        let settled = false
        activeGuestManager = new GuestManager({
          onStatusChanged: (status, detail) => {
            this.status = status
            if (detail) this.statusDetail = detail
          },
          onJoined: () => {},
          onReconnected: (lobby, state) => {
            lobbyStore.setOnlineLobby(lobby, creds.playerId, false)
            if (state) {
              gameStore.syncAuthoritativeState(state, true)
            }
            if (!settled) {
              settled = true
              resolve(state ? 'game' : 'lobby')
            }
          },
          onRejected: (reason) => {
            profile.clearReconnect()
            this.errorMessage = reason
            if (!settled) {
              settled = true
              reject(new Error(reason))
            }
          },
          onLobbyUpdated: (lobby) => lobbyStore.updateOnlineLobby(lobby),
          onGameStarted: (state) => {
            gameStore.syncAuthoritativeState(state)
            navigateTo('/game')
          },
          onGameStateSync: (state) => gameStore.syncAuthoritativeState(state),
          onActionRejected: (reason) => {
            this.actionFeedback = reason
          },
          onLatencyUpdate: (ms) => {
            this.latencyMs = ms
          },
          onHostUnavailable: (reason) => {
            this.hostUnavailableReason = reason
          },
        })

        activeGuestManager.reconnectRoom(creds, settings.iceServers).catch((err) => {
          this.errorMessage = err instanceof Error ? err.message : 'Reconnection failed.'
          if (!settled) {
            settled = true
            reject(err)
          }
        })
      })
    },

    setGuestReady(ready: boolean) {
      activeGuestManager?.setReady(ready)
    },

    selectCharacter(characterId: CharacterId) {
      const lobbyStore = useLobbyStore()
      const profile = useProfileStore()
      profile.setCharacterId(characterId)
      if (lobbyStore.isHost) {
        activeHostManager?.updateHostCharacter(characterId)
      } else {
        activeGuestManager?.selectCharacter(characterId)
      }
    },

    selectToken(tokenId: TokenId) {
      const lobbyStore = useLobbyStore()
      const profile = useProfileStore()
      profile.setTokenId(tokenId)
      if (lobbyStore.isHost) {
        activeHostManager?.updateHostToken(tokenId)
      } else {
        activeGuestManager?.selectToken(tokenId)
      }
    },

    updateHostLobbySettings(patch: {
      maxPlayers?: number
      aiDifficulty?: AIDifficulty
      rules?: Partial<HouseRules>
    }) {
      if (!activeHostManager?.lobby) return
      const lobby = activeHostManager.lobby
      if (patch.maxPlayers) lobby.maxPlayers = patch.maxPlayers
      if (patch.aiDifficulty) lobby.aiDifficulty = patch.aiDifficulty
      if (patch.rules) lobby.rules = { ...lobby.rules, ...patch.rules }
      activeHostManager.broadcastLobby()
    },

    addAIToSeat(seatIndex: number) {
      if (!activeHostManager?.lobby) return
      if (addAISlotToLobby(activeHostManager.lobby, seatIndex, activeHostManager.lobby.aiDifficulty)) {
        activeHostManager.broadcastLobby()
      }
    },

    removeFromSeat(seatIndex: number) {
      if (!activeHostManager?.lobby) return
      const slot = activeHostManager.lobby.slots[seatIndex]
      if (!slot || slot.isHost) return
      if (!slot.playerId) {
        slot.reserved = !slot.reserved
        activeHostManager.broadcastLobby()
        return
      }
      if (slot.isAI) {
        slot.playerId = null
        slot.name = ''
        slot.characterId = null
        slot.tokenId = null
        slot.isAI = false
        slot.ready = false
        slot.connected = false
        slot.reserved = false
        activeHostManager.broadcastLobby()
      } else {
        activeHostManager.kickPlayer(slot.playerId)
      }
    },

    toggleSeatReserved(seatIndex: number) {
      if (!activeHostManager?.lobby) return
      const slot = activeHostManager.lobby.slots[seatIndex]
      if (!slot || slot.playerId !== null) return
      slot.reserved = !slot.reserved
      activeHostManager.broadcastLobby()
    },

    resolveLateJoin(requestId: string, decision: 'accept' | 'spectate' | 'decline') {
      this.lateJoinRequests = this.lateJoinRequests.filter((r) => r.requestId !== requestId)
      activeHostManager?.resolveLateJoinRequest(requestId, decision)
    },

    sendTradeChatMessage(toPlayerId: string, text: string) {
      const clean = text.trim().slice(0, 240)
      if (!clean) return
      const gameStore = useGameStore()
      const state = gameStore.state
      const localId = gameStore.localControlledPlayerId
      if (!state || !localId) return
      const sender = state.players.find((p) => p.id === localId)
      const partner = state.players.find((p) => p.id === toPlayerId)
      if (!sender) return
      const msg: TradeChatMessage = {
        id: generateSecureId('chat'),
        fromPlayerId: localId,
        toPlayerId,
        senderName: sender.name,
        text: clean,
        timestamp: Date.now(),
      }
      this.tradeMessages.push(msg)

      if (state.mode === 'online') {
        const lobbyStore = useLobbyStore()
        if (lobbyStore.isHost) {
          activeHostManager?.deliverTradeChat(msg)
        } else {
          activeGuestManager?.sendTradeChat(msg)
        }
      } else if (partner?.isAI) {
        const replies = [
          'Wakha, khallini nchouf l3ard dyalek!',
          'Zidni chwia dyal flouss o ntfa9o.',
          'Had l3a9ar ghali bzzaf a sa7bi!',
          'Sift l3ard o nchofoh daba.',
        ]
        const replyText = replies[Math.floor(Math.random() * replies.length)]!
        setTimeout(() => {
          this.tradeMessages.push({
            id: generateSecureId('chat'),
            fromPlayerId: partner.id,
            toPlayerId: localId,
            senderName: partner.name,
            text: replyText,
            timestamp: Date.now(),
          })
        }, 350)
      }
    },

    startOnlineGame(): { ok: boolean; reason?: string } {
      if (!activeHostManager?.lobby) return { ok: false, reason: 'Room not active.' }
      const check = canStartLobbyMatch(activeHostManager.lobby)
      if (!check.allowed) return { ok: false, reason: check.reason }

      const players = activeHostManager.lobby.slots
        .filter((s) => s.playerId !== null && s.characterId !== null)
        .map((s) => ({
          id: s.playerId!,
          name: s.name,
          characterId: s.characterId!,
          tokenId: s.tokenId ?? CHARACTERS[s.characterId!].defaultTokenId,
          isAI: s.isAI,
          aiDifficulty: s.isAI ? s.aiDifficulty : undefined,
          connected: s.connected,
        }))

      const initialState = createNewGame({
        mode: 'online',
        players,
        rules: activeHostManager.lobby.rules,
      })

      activeHostManager.startGame(initialState)
      return { ok: true }
    },

    replaceDisconnectedGuestWithAI(playerId: string) {
      activeHostManager?.replaceDisconnectedWithAI(playerId)
      this.disconnectedGuests = this.disconnectedGuests.filter((d) => d.playerId !== playerId)
      if (this.disconnectedGuests.length === 0) {
        this.gamePausedForDisconnect = false
      }
    },

    togglePauseForDisconnect(paused: boolean) {
      this.gamePausedForDisconnect = paused
    },

    dispatchOnlineAction(payload: GameAction['payload']): { accepted: boolean; reason?: string } {
      const lobbyStore = useLobbyStore()
      const gameStore = useGameStore()
      const state = gameStore.state
      const localPlayerId = lobbyStore.localPlayerId
      if (!state || !localPlayerId) return { accepted: false, reason: 'No active online game.' }

      const action: GameAction = {
        actionId: generateSecureId('act'),
        playerId: localPlayerId,
        gameId: state.gameId,
        expectedStateVersion: state.stateVersion,
        payload,
      }

      if (lobbyStore.isHost && activeHostManager) {
        return activeHostManager.processAuthoritativeAction(action)
      }

      if (activeGuestManager) {
        const sent = activeGuestManager.sendAction(action)
        return sent ? { accepted: true } : { accepted: false, reason: 'Connection to host is closed.' }
      }

      return { accepted: false, reason: 'Network client unavailable.' }
    },

    dispatchHostAIAction(action: GameAction): void {
      if (activeHostManager) {
        activeHostManager.processAuthoritativeAction(action)
      }
    },

    cleanupConnections() {
      const lobbyStore = useLobbyStore()
      if (activeHostManager) {
        activeHostManager.destroy()
        activeHostManager = null
      }
      if (activeGuestManager) {
        activeGuestManager.destroy()
        activeGuestManager = null
      }
      lobbyStore.clearOnlineLobby()
      this.status = 'idle'
      this.statusDetail = ''
      this.disconnectedGuests = []
      this.lateJoinRequests = []
      this.lateJoinPendingMessage = null
      this.isSpectator = false
      this.tradeMessages = []
      this.hostUnavailableReason = null
      this.gamePausedForDisconnect = false
    },
  },
})
