import { defineStore } from 'pinia'
import { audioService } from '~/services/audio.service'
import { storageService, type SavedSettings } from '~/services/storage.service'

function defaultSettingsState(): Omit<SavedSettings, 'version'> {
  return {
    masterVolume: 0.85,
    musicVolume: 0.45,
    sfxVolume: 0.85,
    uiVolume: 0.75,
    musicEnabled: true,
    sfxEnabled: true,
    uiSfxEnabled: true,
    muted: false,
    graphicsQuality: 'high',
    shadowsEnabled: true,
    particlesEnabled: true,
    board3DEnabled: true,
    tokens3DEnabled: true,
    ambientCityEnabled: true,
    cameraMode: 'isometric',
    fpsLimit: 60,
    animationSpeedMultiplier: 1,
    diceAnimations: true,
    movementAnimations: true,
    specialEventAnimations: true,
    skipCinematics: false,
    reducedMotion: false,
    showHints: true,
    guidedTutorial: false,
    largeText: false,
    highContrastProperties: false,
    colorblindBadges: false,
    turnServerUrl: '',
    turnUsername: '',
    turnCredential: '',
  }
}

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    ...defaultSettingsState(),
    hydrated: false,
  }),
  getters: {
    speedMultiplier(state): number {
      if (state.reducedMotion) return 0.15
      return 1 / state.animationSpeedMultiplier
    },
    savedSnapshot(state): SavedSettings {
      return {
        version: 2,
        masterVolume: state.masterVolume,
        musicVolume: state.musicVolume,
        sfxVolume: state.sfxVolume,
        uiVolume: state.uiVolume,
        musicEnabled: state.musicEnabled,
        sfxEnabled: state.sfxEnabled,
        uiSfxEnabled: state.uiSfxEnabled,
        muted: state.muted,
        graphicsQuality: state.graphicsQuality,
        shadowsEnabled: state.shadowsEnabled,
        particlesEnabled: state.particlesEnabled,
        board3DEnabled: state.board3DEnabled,
        tokens3DEnabled: state.tokens3DEnabled,
        ambientCityEnabled: state.ambientCityEnabled,
        cameraMode: state.cameraMode,
        fpsLimit: state.fpsLimit,
        animationSpeedMultiplier: state.animationSpeedMultiplier,
        diceAnimations: state.diceAnimations,
        movementAnimations: state.movementAnimations,
        specialEventAnimations: state.specialEventAnimations,
        skipCinematics: state.skipCinematics,
        reducedMotion: state.reducedMotion,
        showHints: state.showHints,
        guidedTutorial: state.guidedTutorial,
        largeText: state.largeText,
        highContrastProperties: state.highContrastProperties,
        colorblindBadges: state.colorblindBadges,
        turnServerUrl: state.turnServerUrl,
        turnUsername: state.turnUsername,
        turnCredential: state.turnCredential,
      }
    },
    iceServers(): ReturnType<typeof storageService.parseCustomIceServers> {
      return storageService.parseCustomIceServers(this.savedSnapshot)
    },
  },
  actions: {
    hydrate() {
      if (this.hydrated) return
      const saved = storageService.loadSettings()
      if (saved) {
        this.masterVolume = saved.masterVolume
        this.musicVolume = saved.musicVolume
        this.sfxVolume = saved.sfxVolume
        this.uiVolume = saved.uiVolume
        this.musicEnabled = saved.musicEnabled
        this.sfxEnabled = saved.sfxEnabled
        this.uiSfxEnabled = saved.uiSfxEnabled
        this.muted = saved.muted
        this.graphicsQuality = saved.graphicsQuality
        this.shadowsEnabled = saved.shadowsEnabled
        this.particlesEnabled = saved.particlesEnabled
        this.board3DEnabled = saved.board3DEnabled
        this.tokens3DEnabled = saved.tokens3DEnabled
        this.ambientCityEnabled = saved.ambientCityEnabled
        this.cameraMode = saved.cameraMode
        this.fpsLimit = saved.fpsLimit
        this.animationSpeedMultiplier = saved.animationSpeedMultiplier
        this.diceAnimations = saved.diceAnimations
        this.movementAnimations = saved.movementAnimations
        this.specialEventAnimations = saved.specialEventAnimations
        this.skipCinematics = saved.skipCinematics
        this.reducedMotion = saved.reducedMotion
        this.showHints = saved.showHints
        this.guidedTutorial = saved.guidedTutorial
        this.largeText = saved.largeText
        this.highContrastProperties = saved.highContrastProperties
        this.colorblindBadges = saved.colorblindBadges
        this.turnServerUrl = saved.turnServerUrl
        this.turnUsername = saved.turnUsername
        this.turnCredential = saved.turnCredential
      }
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches &&
        !saved
      ) {
        this.reducedMotion = true
      }
      this.syncAudio()
      this.hydrated = true
    },
    persist() {
      storageService.saveSettings(this.savedSnapshot)
      this.syncAudio()
    },
    syncAudio() {
      audioService.applySettings({
        masterVolume: this.masterVolume,
        musicVolume: this.musicVolume,
        sfxVolume: this.sfxVolume,
        uiVolume: this.uiVolume,
        musicEnabled: this.musicEnabled,
        sfxEnabled: this.sfxEnabled,
        uiSfxEnabled: this.uiSfxEnabled,
        muted: this.muted,
      })
    },
    applyGraphicsPreset(quality: 'low' | 'medium' | 'high') {
      this.graphicsQuality = quality
      if (quality === 'low') {
        this.shadowsEnabled = false
        this.particlesEnabled = false
        this.ambientCityEnabled = false
        this.fpsLimit = 30
      } else if (quality === 'medium') {
        this.shadowsEnabled = false
        this.particlesEnabled = true
        this.ambientCityEnabled = true
        this.fpsLimit = 60
      } else {
        this.shadowsEnabled = true
        this.particlesEnabled = true
        this.ambientCityEnabled = true
        this.fpsLimit = 60
      }
      this.persist()
    },
    resetDefaults() {
      Object.assign(this.$state, { ...defaultSettingsState(), hydrated: true })
      this.persist()
    },
    toggleMute() {
      this.muted = !this.muted
      this.persist()
    },
    toggleMusic() {
      this.musicEnabled = !this.musicEnabled
      if (this.musicEnabled) {
        if (this.muted) this.muted = false
        this.persist()
        audioService.startMusic()
      } else {
        audioService.stopMusic()
        this.persist()
      }
    },
  },
})
