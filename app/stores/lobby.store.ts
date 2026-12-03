import { defineStore } from 'pinia'
import { CHARACTERS, CHARACTER_LIST } from '~/data/characters'
import { MAX_PLAYERS } from '~/networking/roomManager'
import type { AIDifficulty, CharacterId, GamePace, HouseRules, TokenId } from '~/types/game'
import type { LobbyState } from '~/types/networking'

export interface LocalSetupSlot {
  seatIndex: number
  name: string
  characterId: CharacterId
  tokenId: TokenId
  isAI: boolean
}

const DEFAULT_CHARACTER_ORDER: CharacterId[] = [
  'businessman',
  'engineer',
  'hacker',
  'investor',
  'explorer',
  'architect',
  'racer',
  'royal',
]

export const useLobbyStore = defineStore('lobby', {
  state: () => ({
    // Online room lobby state
    room: null as LobbyState | null,
    localPlayerId: null as string | null,
    isHost: false,

    // Offline / Solo / Local setup configuration (up to 8 players)
    setupMode: 'solo' as 'solo' | 'local',
    playerCount: 4 as number,
    aiDifficulty: 'normal' as AIDifficulty,
    startingCash: 1500 as 1000 | 1500 | 2000,
    pace: 'classic' as GamePace,
    freeParkingJackpot: false,
    doubleGoBonus: false,
    auctionOnDecline: true,
    localSlots: DEFAULT_CHARACTER_ORDER.map((characterId, seatIndex) => {
      const charDef = CHARACTERS[characterId]
      const cleanName = seatIndex === 0 ? 'Player 1' : charDef.name.replace('The ', '')
      return {
        seatIndex,
        name: cleanName,
        characterId,
        tokenId: charDef.defaultTokenId,
        isAI: seatIndex > 0,
      }
    }) as LocalSetupSlot[],
  }),
  getters: {
    activeRules(state): HouseRules {
      return {
        startingCash: state.startingCash,
        pace: state.pace,
        freeParkingJackpot: state.freeParkingJackpot,
        doubleGoBonus: state.doubleGoBonus,
        auctionOnDecline: state.auctionOnDecline,
      }
    },
    localSlot(state) {
      if (!state.room || !state.localPlayerId) return null
      return state.room.slots.find((s) => s.playerId === state.localPlayerId) ?? null
    },
  },
  actions: {
    setSetupMode(mode: 'solo' | 'local') {
      this.setupMode = mode
      this.syncLocalSlotDefaults()
    },
    setPlayerCount(count: number) {
      this.playerCount = Math.max(2, Math.min(MAX_PLAYERS, count))
    },
    syncLocalSlotDefaults() {
      for (let i = 0; i < MAX_PLAYERS; i++) {
        const slot = this.localSlots[i]
        if (!slot) continue
        if (this.setupMode === 'solo') {
          slot.isAI = i > 0
          if (i > 0 && slot.name.startsWith('Player ')) {
            slot.name =
              CHARACTER_LIST.find((c) => c.id === slot.characterId)?.name.replace('The ', '') ??
              `AI ${i}`
          }
        } else {
          slot.isAI = false
          if (slot.name === '') {
            slot.name = `Player ${i + 1}`
          }
        }
        if (!slot.characterId) slot.characterId = DEFAULT_CHARACTER_ORDER[i]!
        if (!slot.tokenId) slot.tokenId = CHARACTERS[slot.characterId].defaultTokenId
      }
    },
    setOnlineLobby(lobby: LobbyState, localPlayerId: string, isHost: boolean) {
      this.room = lobby
      this.localPlayerId = localPlayerId
      this.isHost = isHost
    },
    updateOnlineLobby(lobby: LobbyState) {
      this.room = lobby
    },
    clearOnlineLobby() {
      this.room = null
      this.localPlayerId = null
      this.isHost = false
    },
  },
})
