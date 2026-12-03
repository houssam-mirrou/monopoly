import { defineStore } from 'pinia'
import { CHARACTERS } from '~/data/characters'
import type { CharacterId, TokenId } from '~/types/game'
import type { ReconnectCredentials } from '~/types/networking'
import { validatePlayerName } from '~/networking/validation'
import { storageService } from '~/services/storage.service'

export const useProfileStore = defineStore('profile', {
  state: () => ({
    username: '',
    hasSelectedName: false,
    characterId: 'businessman' as CharacterId,
    tokenId: 'top_hat' as TokenId,
    reconnectCredentials: null as ReconnectCredentials | null,
    hydrated: false,
  }),
  actions: {
    hydrate() {
      if (this.hydrated) return
      const saved = storageService.loadProfile()
      if (saved && saved.username) {
        const check = validatePlayerName(saved.username)
        if (check.valid) {
          this.username = check.sanitized
          this.hasSelectedName = saved.hasSelectedName !== false
        }
        this.characterId = saved.characterId ?? 'businessman'
        this.tokenId = saved.tokenId ?? CHARACTERS[this.characterId]?.defaultTokenId ?? 'top_hat'
      }
      this.reconnectCredentials = storageService.loadReconnectCredentials()
      this.hydrated = true
    },
    saveCurrentProfile() {
      if (!this.username) return
      storageService.saveProfile({
        version: 2,
        username: this.username,
        hasSelectedName: this.hasSelectedName,
        characterId: this.characterId,
        tokenId: this.tokenId,
      })
    },
    completeOnboarding(name: string): { valid: boolean; reason?: string } {
      const check = validatePlayerName(name)
      if (!check.valid) {
        return { valid: false, reason: check.reason }
      }
      this.username = check.sanitized
      this.hasSelectedName = true
      this.saveCurrentProfile()
      return { valid: true }
    },
    setUsername(name: string): { valid: boolean; reason?: string } {
      const check = validatePlayerName(name)
      if (!check.valid) {
        return { valid: false, reason: check.reason }
      }
      this.username = check.sanitized
      this.hasSelectedName = true
      this.saveCurrentProfile()
      return { valid: true }
    },
    setCharacterId(id: CharacterId, syncDefaultToken = false) {
      const prevDefault = CHARACTERS[this.characterId]?.defaultTokenId
      this.characterId = id
      if (syncDefaultToken || this.tokenId === prevDefault) {
        this.tokenId = CHARACTERS[id].defaultTokenId
      }
      this.saveCurrentProfile()
    },
    setTokenId(id: TokenId) {
      this.tokenId = id
      this.saveCurrentProfile()
    },
    saveReconnect(creds: ReconnectCredentials) {
      this.reconnectCredentials = creds
      storageService.saveReconnectCredentials(creds)
    },
    clearReconnect() {
      this.reconnectCredentials = null
      storageService.clearReconnectCredentials()
    },
  },
})
