import { defineStore } from 'pinia'
import { animationManager, type AnimationPlaybackOptions } from '~/animations/animationManager'
import { animationPresentation } from '~/animations/animationState'
import type { GameAction, GameState } from '~/types/game'
import { decideNextAIAction } from '~/engine/aiEngine'
import { applyAction, createNewGame } from '~/engine/gameEngine'
import { getCurrentPlayer } from '~/engine/economyEngine'
import { shouldAcceptRemoteState } from '~/networking/synchronization'
import { audioService } from '~/services/audio.service'
import { storageService } from '~/services/storage.service'
import { useLobbyStore } from '~/stores/lobby.store'
import { useMultiplayerStore } from '~/stores/multiplayer.store'
import { useSettingsStore } from '~/stores/settings.store'
import { generateSecureId } from '~/utils/random'

function getAnimationOptions(): AnimationPlaybackOptions {
  const settings = useSettingsStore()
  return {
    durationScale: settings.speedMultiplier,
    diceAnimations: settings.diceAnimations,
    movementAnimations: settings.movementAnimations,
    specialEventAnimations: settings.specialEventAnimations,
    skipCinematics: settings.skipCinematics,
    reducedMotion: settings.reducedMotion ||
      (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches),
  }
}

let aiTimer: ReturnType<typeof setTimeout> | null = null

export const useGameStore = defineStore('game', {
  state: () => ({
    state: null as GameState | null,
    selectedSpaceId: 39 as number,
    activeModal: null as 'portfolio' | 'trade' | 'settings' | null,
    diceRolling: false,
    aiThinking: false,
    lastError: null as string | null,
  }),
  getters: {
    currentPlayer(state) {
      if (!state.state) return null
      return state.state.players[state.state.currentPlayerIndex] ?? null
    },
    localControlledPlayerId(state): string | null {
      if (!state.state) return null
      if (state.state.mode === 'online') {
        return useLobbyStore().localPlayerId
      }
      if (state.state.mode === 'local') {
        // In local pass-and-play, if an auction or trade is targeted to a specific human, allow active control
        if (state.state.activeTrade && state.state.activeTrade.status === 'pending') {
          const target = state.state.players.find((p) => p.id === state.state!.activeTrade!.toPlayerId)
          if (target && !target.isAI) return target.id
        }
        return state.state.players[state.state.currentPlayerIndex]?.id ?? null
      }
      // Solo mode: single human player at index 0
      const human = state.state.players.find((p) => !p.isAI)
      return human?.id ?? null
    },
    isLocalPlayersTurn(): boolean {
      if (!this.state) return false
      const cur = this.currentPlayer
      if (!cur) return false
      if (this.state.mode === 'online') {
        return cur.id === useLobbyStore().localPlayerId
      }
      return !cur.isAI
    },
  },
  actions: {
    startSoloOrLocalFromSetup() {
      const lobbyStore = useLobbyStore()
      const activeSlots = lobbyStore.localSlots.slice(0, lobbyStore.playerCount)
      const game = createNewGame({
        mode: lobbyStore.setupMode,
        players: activeSlots.map((s) => ({
          name: s.name,
          characterId: s.characterId,
          tokenId: s.tokenId,
          isAI: lobbyStore.setupMode === 'solo' ? s.seatIndex > 0 : s.isAI,
          aiDifficulty: lobbyStore.aiDifficulty,
        })),
        rules: lobbyStore.activeRules,
      })
      animationManager.reset()
      this.state = game
      this.selectedSpaceId = 0
      this.activeModal = null
      animationManager.seedInitialState(game)
      storageService.saveLocalGame(game)
      this.scheduleAIIfNeeded()
    },

    resumeSavedLocalGame(): boolean {
      const snap = storageService.loadLocalGame()
      if (!snap) return false
      animationManager.reset()
      this.state = snap.state
      this.selectedSpaceId = snap.state.players[snap.state.currentPlayerIndex]?.position ?? 0
      animationManager.seedInitialState(snap.state)
      this.scheduleAIIfNeeded()
      return true
    },

    syncAuthoritativeState(incoming: GameState, reconnect = false) {
      if (!shouldAcceptRemoteState(this.state, incoming)) return
      const isInitialSync = this.state?.gameId !== incoming.gameId
      const prevPhase = this.state?.phase
      const prevPlayerIdx = this.state?.currentPlayerIndex
      this.state = incoming

      if (isInitialSync || reconnect) {
        animationManager.reset()
        animationManager.seedInitialState(incoming)
      } else {
        animationManager.syncAndEnqueue(incoming, getAnimationOptions())
      }

      if (incoming.lastDice && prevPhase !== incoming.phase) {
        this.selectedSpaceId = incoming.players[incoming.currentPlayerIndex]?.position ?? this.selectedSpaceId
      }
      if (!isInitialSync && prevPlayerIdx !== incoming.currentPlayerIndex) {
        audioService.playSfx('turn')
      }
      if (incoming.phase === 'GAME_OVER') {
        audioService.playSfx('victory')
      }

      if (incoming.mode === 'online' && useLobbyStore().isHost) {
        this.scheduleAIIfNeeded()
      }
    },

    dispatchAction(
      payload: GameAction['payload'],
      explicitPlayerId?: string,
    ): { accepted: boolean; reason?: string } {
      if (!this.state) return { accepted: false, reason: 'Ma kayna ta chi l3ba m7loula.' }
      const mpStore = useMultiplayerStore()

      if (this.state.mode === 'online') {
        if (mpStore.gamePausedForDisconnect) {
          return { accepted: false, reason: 'L3ba wa9fa chwiya 7ta yrje3 sa7bek.' }
        }
        return mpStore.dispatchOnlineAction(payload)
      }

      const actorId = explicitPlayerId ?? this.localControlledPlayerId ?? getCurrentPlayer(this.state).id
      const action: GameAction = {
        actionId: generateSecureId('act'),
        playerId: actorId,
        gameId: this.state.gameId,
        expectedStateVersion: this.state.stateVersion,
        payload,
      }

      const res = applyAction(this.state, action)
      if (!res.accepted) {
        this.lastError = res.reason ?? '7araka ma m9boulach'
        setTimeout(() => {
          if (this.lastError === res.reason) this.lastError = null
        }, 3000)
        return { accepted: false, reason: res.reason }
      }

      this.playFeedbackSfx(payload.type, this.state, res.state)
      this.state = res.state
      animationManager.syncAndEnqueue(res.state, getAnimationOptions())
      this.selectedSpaceId = res.state.players[res.state.currentPlayerIndex]?.position ?? this.selectedSpaceId
      storageService.saveLocalGame(res.state)
      this.scheduleAIIfNeeded()
      return { accepted: true }
    },

    playFeedbackSfx(type: GameAction['payload']['type'], prev: GameState, next: GameState) {
      if (type === 'BUY_PROPERTY' || type === 'BUILD_HOUSE') audioService.playSfx('buy')
      else if (type === 'MORTGAGE_PROPERTY' || type === 'PAY_DEBT') audioService.playSfx('coin')
      else if (type === 'ACKNOWLEDGE_CARD') audioService.playSfx('card')
      else if (type === 'END_TURN' && next.currentPlayerIndex !== prev.currentPlayerIndex) {
        audioService.playSfx('turn')
      }
      if (next.phase === 'GAME_OVER') audioService.playSfx('victory')
    },

    scheduleAIIfNeeded() {
      if (aiTimer) {
        clearTimeout(aiTimer)
        aiTimer = null
      }
      if (!this.state || this.state.phase === 'GAME_OVER') {
        this.aiThinking = false
        return
      }
      const lobbyStore = useLobbyStore()
      const mpStore = useMultiplayerStore()
      if (this.state.mode === 'online' && (!lobbyStore.isHost || mpStore.gamePausedForDisconnect)) {
        this.aiThinking = false
        return
      }

      const nextAIAction = decideNextAIAction(this.state)
      if (!nextAIAction) {
        this.aiThinking = false
        return
      }

      this.aiThinking = true
      const settings = useSettingsStore()
      const delayMs = Math.max(120, Math.round(650 * settings.speedMultiplier))

      const executeAI = () => {
        if (!this.state) return
        if (animationPresentation.isAnimating) {
          animationManager.setOnQueueDrained(() => {
            animationManager.setOnQueueDrained(undefined)
            this.scheduleAIIfNeeded()
          })
          return
        }
        this.aiThinking = false
        const freshAction = decideNextAIAction(this.state)
        if (!freshAction) return

        if (this.state.mode === 'online') {
          mpStore.dispatchHostAIAction(freshAction)
        } else {
          const prev = this.state
          const res = applyAction(this.state, freshAction)
          if (res.accepted) {
            this.playFeedbackSfx(freshAction.payload.type, prev, res.state)
            this.state = res.state
            animationManager.syncAndEnqueue(res.state, getAnimationOptions())
            this.selectedSpaceId =
              res.state.players[res.state.currentPlayerIndex]?.position ?? this.selectedSpaceId
            storageService.saveLocalGame(res.state)
            this.scheduleAIIfNeeded()
          }
        }
      }

      aiTimer = setTimeout(executeAI, delayMs)
    },

    clearGame() {
      if (aiTimer) {
        clearTimeout(aiTimer)
        aiTimer = null
      }
      animationManager.reset()
      this.state = null
      this.activeModal = null
      this.aiThinking = false
    },
  },
})
