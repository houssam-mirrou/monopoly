import type { CharacterId, GameState, TokenId } from '~/types/game'
import type { IceServerConfig } from '~/networking/peerClient'
import type { ReconnectCredentials } from '~/types/networking'

const KEYS = {
  profile: 'empire_city_profile_v2',
  settings: 'empire_city_settings_v2',
  localSave: 'empire_city_local_save_v2',
  hostSnapshot: 'empire_city_host_snapshot_v2',
  reconnect: 'empire_city_reconnect_v1',
} as const

export interface SavedProfile {
  version: 2
  username: string
  characterId: CharacterId
  tokenId: TokenId
  hasSelectedName?: boolean
}

export interface SavedSettings {
  version: 2
  masterVolume: number
  musicVolume: number
  sfxVolume: number
  uiVolume: number
  musicEnabled: boolean
  sfxEnabled: boolean
  uiSfxEnabled: boolean
  muted: boolean
  graphicsQuality: 'low' | 'medium' | 'high'
  shadowsEnabled: boolean
  particlesEnabled: boolean
  board3DEnabled: boolean
  tokens3DEnabled: boolean
  ambientCityEnabled: boolean
  cameraMode: 'isometric' | 'topdown'
  fpsLimit: 30 | 60
  animationSpeedMultiplier: 0.5 | 1 | 1.5 | 2
  diceAnimations: boolean
  movementAnimations: boolean
  specialEventAnimations: boolean
  skipCinematics: boolean
  reducedMotion: boolean
  showHints: boolean
  guidedTutorial: boolean
  largeText: boolean
  highContrastProperties: boolean
  colorblindBadges: boolean
  turnServerUrl: string
  turnUsername: string
  turnCredential: string
}

export interface SavedGameSnapshot {
  version: 2
  savedAt: number
  state: GameState
}

function safeRead<T>(key: string): T | null {
  if (typeof window === 'undefined' || !window.localStorage) return null
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function safeWrite(key: string, value: unknown): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function safeRemove(key: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignore
  }
}

export const storageService = {
  loadProfile(): SavedProfile | null {
    const data = safeRead<SavedProfile>(KEYS.profile)
    return data?.version === 2 ? data : null
  },
  saveProfile(profile: SavedProfile): void {
    safeWrite(KEYS.profile, profile)
  },

  loadSettings(): SavedSettings | null {
    const data = safeRead<SavedSettings>(KEYS.settings)
    return data?.version === 2 ? data : null
  },
  saveSettings(settings: SavedSettings): void {
    safeWrite(KEYS.settings, settings)
  },

  loadLocalGame(): SavedGameSnapshot | null {
    const data = safeRead<SavedGameSnapshot>(KEYS.localSave)
    if (data?.version !== 2 || !data.state?.gameId) return null
    return data
  },
  saveLocalGame(state: GameState): void {
    safeWrite(KEYS.localSave, { version: 2, savedAt: Date.now(), state })
  },
  clearLocalGame(): void {
    safeRemove(KEYS.localSave)
  },

  loadHostSnapshot(): SavedGameSnapshot | null {
    const data = safeRead<SavedGameSnapshot>(KEYS.hostSnapshot)
    if (data?.version !== 2 || !data.state?.gameId) return null
    return data
  },
  saveHostSnapshot(state: GameState): void {
    safeWrite(KEYS.hostSnapshot, { version: 2, savedAt: Date.now(), state })
  },
  clearHostSnapshot(): void {
    safeRemove(KEYS.hostSnapshot)
  },

  loadReconnectCredentials(): ReconnectCredentials | null {
    const data = safeRead<ReconnectCredentials>(KEYS.reconnect)
    if (!data?.roomCode || !data?.playerId || !data?.reconnectToken) return null
    if (Date.now() - data.savedAt > 6 * 3600 * 1000) {
      safeRemove(KEYS.reconnect)
      return null
    }
    return data
  },
  saveReconnectCredentials(creds: ReconnectCredentials): void {
    safeWrite(KEYS.reconnect, creds)
  },
  clearReconnectCredentials(): void {
    safeRemove(KEYS.reconnect)
  },

  parseCustomIceServers(settings: Pick<SavedSettings, 'turnServerUrl' | 'turnUsername' | 'turnCredential'>): IceServerConfig[] | undefined {
    const url = settings.turnServerUrl.trim()
    if (!url) return undefined
    return [
      { urls: 'stun:stun.l.google.com:19302' },
      {
        urls: url,
        username: settings.turnUsername || undefined,
        credential: settings.turnCredential || undefined,
      },
    ]
  },
}
