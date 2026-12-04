import { Howl, Howler } from 'howler'

export type MusicTrackName = 'menu' | 'lobby' | 'game' | 'victory'

export type SoundEffectName =
  | 'click'
  | 'dice'
  | 'dice_bounce'
  | 'move'
  | 'car'
  | 'buy'
  | 'coin'
  | 'rent'
  | 'auction'
  | 'card'
  | 'siren'
  | 'jail_door'
  | 'build'
  | 'hotel'
  | 'turn'
  | 'victory'
  | 'bankrupt'
  | 'ui_hover'
  | 'ui_click'
  | 'ui_select'
  | 'ui_notify'

const UI_SFX_NAMES = new Set<SoundEffectName>([
  'click',
  'ui_hover',
  'ui_click',
  'ui_select',
  'ui_notify',
])

const ALL_SFX: SoundEffectName[] = [
  'click',
  'dice',
  'dice_bounce',
  'move',
  'car',
  'buy',
  'coin',
  'rent',
  'auction',
  'card',
  'siren',
  'jail_door',
  'build',
  'hotel',
  'turn',
  'victory',
  'bankrupt',
  'ui_hover',
  'ui_click',
  'ui_select',
  'ui_notify',
]

export interface AudioSettingsInput {
  masterVolume: number
  musicVolume: number
  sfxVolume: number
  uiVolume?: number
  musicEnabled?: boolean
  sfxEnabled?: boolean
  uiSfxEnabled?: boolean
  muted: boolean
}

class AudioService {
  private initialized = false
  private bgmTracks = new Map<MusicTrackName, Howl>()
  private desiredTrack: MusicTrackName | null = 'menu'
  private sfx = new Map<SoundEffectName, Howl>()
  private masterVolume = 0.85
  private musicVolume = 0.45
  private sfxVolume = 0.85
  private uiVolume = 0.75
  private musicEnabled = true
  private sfxEnabled = true
  private uiSfxEnabled = true
  private muted = false

  private ensureInit(): void {
    if (this.initialized || typeof window === 'undefined') return
    this.initialized = true

    const tracks: MusicTrackName[] = ['menu', 'lobby', 'game', 'victory']
    for (const track of tracks) {
      this.bgmTracks.set(
        track,
        new Howl({
          src: [`/sounds/bgm_${track}.wav`, '/sounds/bgm.wav'],
          loop: true,
          volume: this.effectiveMusicVolume(),
        }),
      )
    }

    for (const name of ALL_SFX) {
      this.sfx.set(
        name,
        new Howl({
          src: [`/sounds/${name}.wav`],
          volume: this.effectiveSfxVolume(name),
        }),
      )
    }

    Howler.mute(this.muted)
  }

  private effectiveMusicVolume(): number {
    if (this.muted || !this.musicEnabled) return 0
    return Math.max(0, Math.min(1, this.musicVolume * this.masterVolume))
  }

  private effectiveSfxVolume(name: SoundEffectName): number {
    if (this.muted) return 0
    const isUi = UI_SFX_NAMES.has(name)
    if (isUi && !this.uiSfxEnabled) return 0
    if (!isUi && !this.sfxEnabled) return 0
    const channelVol = isUi ? this.uiVolume : this.sfxVolume
    return Math.max(0, Math.min(1, channelVol * this.masterVolume))
  }

  public applySettings(params: AudioSettingsInput): void {
    this.masterVolume = params.masterVolume
    this.musicVolume = params.musicVolume
    this.sfxVolume = params.sfxVolume
    this.uiVolume = params.uiVolume ?? this.uiVolume
    this.musicEnabled = params.musicEnabled ?? this.musicEnabled
    this.sfxEnabled = params.sfxEnabled ?? this.sfxEnabled
    this.uiSfxEnabled = params.uiSfxEnabled ?? this.uiSfxEnabled
    this.muted = params.muted

    if (typeof window === 'undefined') return
    Howler.mute(this.muted)

    const musicVol = this.effectiveMusicVolume()
    for (const track of this.bgmTracks.values()) {
      track.volume(musicVol)
      if ((this.muted || !this.musicEnabled || musicVol <= 0) && track.playing()) {
        track.pause()
      }
    }

    for (const [name, howl] of this.sfx.entries()) {
      const vol = this.effectiveSfxVolume(name)
      howl.volume(vol)
      if (vol <= 0 && howl.playing()) {
        howl.stop()
      }
    }
  }

  public playSfx(name: SoundEffectName): (() => void) | undefined {
    if (typeof window === 'undefined') return
    const vol = this.effectiveSfxVolume(name)
    if (vol <= 0) return

    try {
      this.ensureInit()
      const sound = this.sfx.get(name)
      if (sound) {
        sound.volume(vol)
        const playback = sound.play()
        return () => { sound.stop(playback) }
      }
    } catch {
      // Ignore browser autoplay or audio decode restrictions gracefully
    }
  }

  public setMusicTrack(track: MusicTrackName | null): void {
    this.desiredTrack = track
    if (typeof window === 'undefined') return
    if (!track || this.effectiveMusicVolume() <= 0) {
      this.stopMusic()
      return
    }
    this.startMusic()
  }

  public startMusic(): void {
    if (typeof window === 'undefined') return
    const vol = this.effectiveMusicVolume()
    if (vol <= 0 || !this.desiredTrack) return

    try {
      this.ensureInit()
      for (const [key, track] of this.bgmTracks.entries()) {
        if (key !== this.desiredTrack && track.playing()) {
          track.stop()
        }
      }
      const active = this.bgmTracks.get(this.desiredTrack)
      if (active) {
        active.volume(vol)
        if (!active.playing()) {
          active.play()
        }
      }
    } catch {
      // Ignore autoplay blocks until user interaction
    }
  }

  public stopMusic(): void {
    for (const track of this.bgmTracks.values()) {
      if (track.playing()) {
        track.pause()
      }
    }
  }

  public isMusicPlaying(): boolean {
    for (const track of this.bgmTracks.values()) {
      if (track.playing()) return true
    }
    return false
  }

  public getStateSnapshot() {
    return {
      masterVolume: this.masterVolume,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      uiVolume: this.uiVolume,
      musicEnabled: this.musicEnabled,
      sfxEnabled: this.sfxEnabled,
      uiSfxEnabled: this.uiSfxEnabled,
      muted: this.muted,
      desiredTrack: this.desiredTrack,
      playing: this.isMusicPlaying(),
      effectiveMusicVolume: this.effectiveMusicVolume(),
      effectiveGameplaySfxVolume: this.effectiveSfxVolume('dice'),
      effectiveUiSfxVolume: this.effectiveSfxVolume('ui_click'),
    }
  }
}

export const audioService = new AudioService()
