<script setup lang="ts">
import { CHARACTERS } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import { validatePlayerName } from '~/networking/validation'
import { useProfileStore } from '~/stores/profile.store'
import { useSettingsStore } from '~/stores/settings.store'
import HintIcon from '~/components/ui/HintIcon.vue'
import {
  X,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Monitor,
  Sparkles,
  Accessibility,
  Globe,
  RotateCcw,
  UserCheck,
  Maximize2,
  Minimize2,
} from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    inGame?: boolean
    initialTab?: 'profile' | 'audio' | 'graphics' | 'animations' | 'accessibility' | 'network'
  }>(),
  { inGame: false, initialTab: 'audio' },
)

const emit = defineEmits<{
  close: []
  saveExit: []
  restart: []
  mainMenu: []
}>()

const settings = useSettingsStore()
const profile = useProfileStore()
const activeTab = ref<'profile' | 'audio' | 'graphics' | 'animations' | 'accessibility' | 'network'>(props.initialTab)
const profileNameInput = ref(profile.username)
const profileNameError = ref('')
const profileSavedFlash = ref(false)
const isFullscreen = ref(false)

onMounted(() => {
  if (typeof document !== 'undefined') {
    isFullscreen.value = Boolean(document.fullscreenElement)
  }
})

async function toggleFullscreen() {
  if (typeof document === 'undefined') return
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen()
      isFullscreen.value = true
    } else {
      await document.exitFullscreen()
      isFullscreen.value = false
    }
  } catch {
    // Browser blocked fullscreen without gesture
  }
}

function toggle3DMode(enable: boolean) {
  settings.board3DEnabled = enable
  settings.tokens3DEnabled = enable
  settings.persist()
}

function saveProfileName() {
  if (props.inGame) return
  profileNameError.value = ''
  const res = profile.setUsername(profileNameInput.value)
  if (!res.valid) {
    profileNameError.value = res.reason ?? DARIJA.validation.invalidChars
    return
  }
  profileNameInput.value = profile.username
  profileSavedFlash.value = true
  setTimeout(() => {
    profileSavedFlash.value = false
  }, 1800)
}

function setSpeed(speed: 0.5 | 1 | 1.5 | 2) {
  settings.animationSpeedMultiplier = speed
  settings.persist()
}
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/75 backdrop-blur-sm">
    <main class="w-full max-w-3xl rounded-t-xl sm:rounded-xl bg-dark-surface-container/95 border-2 border-dark-outline-variant p-5 sm:p-6 shadow-2xl flex flex-col gap-4 max-h-[92vh] overflow-y-auto">
      <header class="flex items-center justify-between pb-3 border-b border-dark-outline-variant">
        <div class="flex items-center gap-3">
          <SlidersHorizontal class="w-7 h-7 text-golden-yellow" />
          <h2 class="font-headline text-display-lg text-golden-yellow leading-none">{{ DARIJA.settings.title }}</h2>
          <HintIcon
            :title="DARIJA.settings.title"
            text="I3dadat dyal sout, qualite graphique, animation, o l-profile kaytsajjlo f l7al f navigateur dyalek."
            position="bottom"
          />
        </div>
        <button
          type="button"
          :aria-label="DARIJA.nav.close"
          class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high text-cream-white border border-dark-outline-variant hover:text-golden-yellow"
          @click="emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </header>

      <!-- Category Tabs -->
      <nav class="flex items-center gap-1.5 flex-wrap border-b border-dark-outline-variant/60 pb-3" aria-label="Parametres">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-label text-label-sm transition-colors"
          :class="activeTab === 'profile' ? 'bg-golden-yellow text-dark-on-secondary' : 'bg-dark-surface-container-high text-cream-white hover:border-golden-yellow'"
          @click="activeTab = 'profile'"
        >
          <UserCheck class="w-4 h-4" /> {{ DARIJA.settings.tabProfile }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-label text-label-sm transition-colors"
          :class="activeTab === 'audio' ? 'bg-golden-yellow text-dark-on-secondary' : 'bg-dark-surface-container-high text-cream-white hover:border-golden-yellow'"
          @click="activeTab = 'audio'"
        >
          <Volume2 class="w-4 h-4" /> {{ DARIJA.settings.tabAudio }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-label text-label-sm transition-colors"
          :class="activeTab === 'graphics' ? 'bg-golden-yellow text-dark-on-secondary' : 'bg-dark-surface-container-high text-cream-white hover:border-golden-yellow'"
          @click="activeTab = 'graphics'"
        >
          <Monitor class="w-4 h-4" /> {{ DARIJA.settings.tabGraphics }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-label text-label-sm transition-colors"
          :class="activeTab === 'animations' ? 'bg-golden-yellow text-dark-on-secondary' : 'bg-dark-surface-container-high text-cream-white hover:border-golden-yellow'"
          @click="activeTab = 'animations'"
        >
          <Sparkles class="w-4 h-4" /> {{ DARIJA.settings.tabAnimations }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-label text-label-sm transition-colors"
          :class="activeTab === 'accessibility' ? 'bg-golden-yellow text-dark-on-secondary' : 'bg-dark-surface-container-high text-cream-white hover:border-golden-yellow'"
          @click="activeTab = 'accessibility'"
        >
          <Accessibility class="w-4 h-4" /> {{ DARIJA.settings.tabAccessibility }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-label text-label-sm transition-colors"
          :class="activeTab === 'network' ? 'bg-golden-yellow text-dark-on-secondary' : 'bg-dark-surface-container-high text-cream-white hover:border-golden-yellow'"
          @click="activeTab = 'network'"
        >
          <Globe class="w-4 h-4" /> {{ DARIJA.settings.tabNetwork }}
        </button>
      </nav>

      <!-- PROFILE TAB -->
      <section v-if="activeTab === 'profile'" class="flex flex-col gap-3">
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant flex flex-col gap-4">
          <div class="flex items-center gap-3">
            <img
              :src="CHARACTERS[profile.characterId].image"
              :alt="profile.username"
              class="w-14 h-14 rounded-lg object-cover object-top border-2"
              :style="{ borderColor: CHARACTERS[profile.characterId].colorHex }"
            />
            <div>
              <span class="font-label text-label-sm text-dark-on-surface-variant block">Profile dyalek</span>
              <h3
                class="font-headline text-headline-md"
                :style="{ color: CHARACTERS[profile.characterId].colorHex }"
              >
                {{ profile.username }}
              </h3>
            </div>
          </div>

          <form class="flex flex-col gap-2" @submit.prevent="saveProfileName">
            <label for="settings-profile-name" class="font-label text-label-sm text-cream-white">
              {{ DARIJA.settings.editName }} (2–20 7arf)
            </label>
            <div class="flex items-center gap-2 flex-wrap">
              <input
                id="settings-profile-name"
                v-model="profileNameInput"
                data-testid="settings-profile-name-input"
                type="text"
                maxlength="20"
                :disabled="inGame"
                class="flex-1 min-w-[200px] rounded-md bg-dark-surface-container-high border border-dark-outline-variant px-3.5 py-2 text-body-md text-cream-white focus:border-golden-yellow focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                data-testid="settings-save-name-btn"
                :disabled="inGame || !validatePlayerName(profileNameInput).valid"
                class="h-10 px-5 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary font-label text-label-sm disabled:opacity-40"
              >
                {{ profileSavedFlash ? 'Tsajjlat!' : DARIJA.settings.editName }}
              </button>
            </div>
            <p v-if="inGame" class="font-label text-label-sm text-golden-yellow">
              Ma ymkench tbeddel smiytek west l3ba. Khrej l menu bach tbeddelha.
            </p>
            <p v-else-if="profileNameError" class="font-label text-label-sm text-vibrant-red">
              {{ profileNameError }}
            </p>
          </form>
        </div>
      </section>

      <!-- AUDIO TAB -->
      <section v-if="activeTab === 'audio'" class="flex flex-col gap-3">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <span class="font-title text-title-md text-cream-white">{{ DARIJA.settings.sound }}</span>
          <button
            type="button"
            data-testid="settings-mute-all"
            class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border font-label text-label-sm transition-colors"
            :class="settings.muted ? 'bg-light-error text-white border-light-error' : 'bg-dark-surface-container-high text-dark-primary border-dark-outline-variant'"
            @click="settings.toggleMute()"
          >
            <VolumeX v-if="settings.muted" class="w-4 h-4" />
            <Volume2 v-else class="w-4 h-4" />
            <span>{{ settings.muted ? DARIJA.settings.unmuteAudio : DARIJA.settings.muteAudio }}</span>
          </button>
        </div>

        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant flex flex-col gap-4">
          <div class="flex flex-col gap-1">
            <div class="flex items-center justify-between">
              <span class="font-label text-label-lg text-cream-white">{{ DARIJA.settings.masterVolume }}</span>
              <span class="font-mono text-mono-md text-cream-white tabular-nums" data-testid="master-vol-pct">
                {{ Math.round(settings.masterVolume * 100) }}%
              </span>
            </div>
            <input
              v-model.number="settings.masterVolume"
              data-testid="slider-master-volume"
              type="range"
              min="0"
              max="1"
              step="0.05"
              class="w-full accent-golden-yellow"
              @input="settings.persist()"
            />
          </div>

          <div class="flex flex-col gap-1">
            <div class="flex items-center justify-between">
              <span class="font-label text-label-lg text-cream-white">{{ DARIJA.settings.music }}</span>
              <span class="font-mono text-mono-md text-golden-yellow tabular-nums">
                {{ Math.round(settings.musicVolume * 100) }}%
              </span>
            </div>
            <input
              v-model.number="settings.musicVolume"
              data-testid="slider-music-volume"
              type="range"
              min="0"
              max="1"
              step="0.05"
              class="w-full accent-golden-yellow"
              @input="settings.persist()"
            />
          </div>

          <div class="flex flex-col gap-1">
            <div class="flex items-center justify-between">
              <span class="font-label text-label-lg text-cream-white">{{ DARIJA.settings.soundEffects }}</span>
              <span class="font-mono text-mono-md text-dark-primary tabular-nums">
                {{ Math.round(settings.sfxVolume * 100) }}%
              </span>
            </div>
            <input
              v-model.number="settings.sfxVolume"
              data-testid="slider-sfx-volume"
              type="range"
              min="0"
              max="1"
              step="0.05"
              class="w-full accent-emerald-green"
              @input="settings.persist()"
            />
          </div>

          <div class="flex flex-col gap-1">
            <div class="flex items-center justify-between">
              <span class="font-label text-label-lg text-cream-white">{{ DARIJA.settings.uiSounds }}</span>
              <span class="font-mono text-mono-md text-royal-blue tabular-nums">
                {{ Math.round(settings.uiVolume * 100) }}%
              </span>
            </div>
            <input
              v-model.number="settings.uiVolume"
              data-testid="slider-ui-volume"
              type="range"
              min="0"
              max="1"
              step="0.05"
              class="w-full accent-royal-blue"
              @input="settings.persist()"
            />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-dark-outline-variant">
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.music }}</span>
              <input v-model="settings.musicEnabled" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.soundEffects }}</span>
              <input v-model="settings.sfxEnabled" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.uiSounds }}</span>
              <input v-model="settings.uiSfxEnabled" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
          </div>
        </div>
      </section>

      <!-- GRAPHICS TAB -->
      <section v-if="activeTab === 'graphics'" class="flex flex-col gap-3">
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant flex flex-col gap-4">
          <div class="flex items-center justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-1.5">
              <span class="font-label text-label-lg text-cream-white">{{ DARIJA.settings.graphicsQuality }}</span>
              <HintIcon text="Kay9add dlal, particules 3D, o sor3at l-affichage 3la 7ssab PC wla tlifoun dyalek." />
            </div>
            <div class="flex items-center gap-2">
              <button
                v-for="q in ([
                  { id: 'low', label: DARIJA.settings.qualityLow },
                  { id: 'medium', label: DARIJA.settings.qualityMedium },
                  { id: 'high', label: DARIJA.settings.qualityHigh },
                ] as const)"
                :key="q.id"
                type="button"
                :data-testid="`graphics-preset-${q.id}`"
                class="h-9 px-4 rounded-md font-label text-label-sm"
                :class="
                  settings.graphicsQuality === q.id
                    ? 'bg-golden-yellow text-dark-on-secondary'
                    : 'bg-dark-surface-container-high text-cream-white border border-dark-outline-variant'
                "
                @click="settings.applyGraphicsPreset(q.id)"
              >
                {{ q.label }}
              </button>
            </div>
          </div>

          <div class="flex items-center justify-between gap-3 flex-wrap">
            <span class="font-label text-label-lg text-cream-white">3D Mode &amp; {{ DARIJA.settings.fullscreen }}</span>
            <div class="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                class="h-9 px-3.5 rounded-md font-label text-label-sm"
                :class="settings.board3DEnabled ? 'bg-light-primary text-light-on-primary' : 'bg-dark-surface-container-high text-cream-white border border-dark-outline-variant'"
                @click="toggle3DMode(true)"
              >
                {{ DARIJA.settings.enable3D }}
              </button>
              <button
                type="button"
                class="h-9 px-3.5 rounded-md font-label text-label-sm"
                :class="!settings.board3DEnabled ? 'bg-light-error text-light-on-error' : 'bg-dark-surface-container-high text-cream-white border border-dark-outline-variant'"
                @click="toggle3DMode(false)"
              >
                {{ DARIJA.settings.disable3D }}
              </button>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant hover:border-golden-yellow font-label text-label-sm"
                @click="toggleFullscreen"
              >
                <Minimize2 v-if="isFullscreen" class="w-3.5 h-3.5 text-golden-yellow" />
                <Maximize2 v-else class="w-3.5 h-3.5 text-golden-yellow" />
                <span>{{ isFullscreen ? DARIJA.settings.exitFullscreen : DARIJA.settings.fullscreen }}</span>
              </button>
            </div>
          </div>

          <div class="flex items-center justify-between gap-3 flex-wrap">
            <span class="font-label text-label-lg text-cream-white">{{ DARIJA.settings.cameraMode }}</span>
            <div class="flex items-center gap-2">
              <button
                v-for="cam in (['isometric', 'topdown'] as const)"
                :key="cam"
                type="button"
                class="h-9 px-4 rounded-md font-label text-label-sm"
                :class="
                  settings.cameraMode === cam
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-dark-surface-container-high text-cream-white border border-dark-outline-variant'
                "
                @click="settings.cameraMode = cam; settings.persist()"
              >
                {{ cam === 'topdown' ? DARIJA.settings.cameraTopdown : DARIJA.settings.cameraIsometric }}
              </button>
            </div>
          </div>

          <div class="flex items-center justify-between gap-3 flex-wrap">
            <span class="font-label text-label-lg text-cream-white">FPS</span>
            <div class="flex items-center gap-2">
              <button
                v-for="fps in ([30, 60] as const)"
                :key="fps"
                type="button"
                class="h-9 px-4 rounded-md font-mono text-mono-md"
                :class="
                  settings.fpsLimit === fps
                    ? 'bg-light-tertiary text-white'
                    : 'bg-dark-surface-container-high text-cream-white border border-dark-outline-variant'
                "
                @click="settings.fpsLimit = fps; settings.persist()"
              >
                {{ fps }} FPS
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-dark-outline-variant">
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.shadowsLabel }}</span>
              <input v-model="settings.shadowsEnabled" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.particlesLabel }}</span>
              <input v-model="settings.particlesEnabled" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.board3DLabel }}</span>
              <input v-model="settings.board3DEnabled" data-testid="toggle-board-3d" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.tokens3DLabel }}</span>
              <input v-model="settings.tokens3DEnabled" data-testid="toggle-tokens-3d" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md sm:col-span-2">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.ambientCityLabel }}</span>
              <input v-model="settings.ambientCityEnabled" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
          </div>
        </div>
      </section>

      <!-- ANIMATIONS TAB -->
      <section v-if="activeTab === 'animations'" class="flex flex-col gap-3">
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant flex flex-col gap-4">
          <div class="flex items-center justify-between gap-3 flex-wrap">
            <span class="font-label text-label-lg text-cream-white">{{ DARIJA.settings.animationSpeed }}</span>
            <div class="flex items-center gap-2">
              <button
                v-for="sp in ([0.5, 1, 1.5, 2] as const)"
                :key="sp"
                type="button"
                class="h-9 px-3.5 rounded-md font-mono text-mono-md"
                :class="
                  settings.animationSpeedMultiplier === sp
                    ? 'bg-golden-yellow text-dark-on-secondary'
                    : 'bg-dark-surface-container-high text-cream-white border border-dark-outline-variant'
                "
                @click="setSpeed(sp)"
              >
                {{ sp }}x
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-dark-outline-variant">
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.diceAnimations }}</span>
              <input v-model="settings.diceAnimations" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.movementAnimations }}</span>
              <input v-model="settings.movementAnimations" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.specialAnimations }}</span>
              <input v-model="settings.specialEventAnimations" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.skipAnimations }}</span>
              <input v-model="settings.skipCinematics" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
            </label>
            <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2 rounded-md sm:col-span-2">
              <span class="font-label text-label-sm text-golden-yellow">{{ DARIJA.settings.reducedMotion }}</span>
              <input v-model="settings.reducedMotion" data-testid="toggle-reduced-motion" type="checkbox" class="w-4 h-4 accent-golden-yellow" @change="settings.persist()" />
            </label>
          </div>
        </div>
      </section>

      <!-- ACCESSIBILITY TAB -->
      <section v-if="activeTab === 'accessibility'" class="flex flex-col gap-3">
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2.5 rounded-md">
            <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.showHelp }} (?)</span>
            <input v-model="settings.showHints" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
          </label>
          <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2.5 rounded-md">
            <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.guidedTutorial }}</span>
            <input v-model="settings.guidedTutorial" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
          </label>
          <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2.5 rounded-md">
            <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.largeText }}</span>
            <input v-model="settings.largeText" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
          </label>
          <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2.5 rounded-md">
            <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.highContrast }}</span>
            <input v-model="settings.highContrastProperties" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
          </label>
          <label class="flex items-center justify-between cursor-pointer bg-dark-surface-container-high px-3 py-2.5 rounded-md sm:col-span-2">
            <span class="font-label text-label-sm text-cream-white">{{ DARIJA.settings.colorblindBadges }}</span>
            <input v-model="settings.colorblindBadges" type="checkbox" class="w-4 h-4 accent-emerald-green" @change="settings.persist()" />
          </label>
        </div>
      </section>

      <!-- NETWORK & GAME TAB -->
      <section v-if="activeTab === 'network'" class="flex flex-col gap-3">
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="sm:col-span-2 flex items-center justify-between">
            <span class="font-title text-title-md text-cream-white">Serveur TURN ikhtiyari (WebRTC)</span>
            <HintIcon text="Ila kan réseau mbloki f l-khedma wla université, t9der tzid TURN server hna." />
          </div>
          <input
            v-model="settings.turnServerUrl"
            type="text"
            placeholder="turn:relay.example.com:3478"
            class="sm:col-span-2 rounded-md bg-dark-surface-container-high border border-dark-outline-variant px-3 py-2 text-body-md text-cream-white placeholder:text-dark-outline"
            @change="settings.persist()"
          />
          <input
            v-model="settings.turnUsername"
            type="text"
            placeholder="Smiya dyal TURN (ikhtiyari)"
            class="rounded-md bg-dark-surface-container-high border border-dark-outline-variant px-3 py-2 text-body-md text-cream-white placeholder:text-dark-outline"
            @change="settings.persist()"
          />
          <input
            v-model="settings.turnCredential"
            type="password"
            placeholder="Mot de passe TURN (ikhtiyari)"
            class="rounded-md bg-dark-surface-container-high border border-dark-outline-variant px-3 py-2 text-body-md text-cream-white placeholder:text-dark-outline"
            @change="settings.persist()"
          />
        </div>

        <div v-if="inGame" class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <button
            type="button"
            class="h-11 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary font-label text-label-lg"
            @click="emit('saveExit')"
          >
            {{ DARIJA.settings.saveAndExit }}
          </button>
          <button
            type="button"
            class="h-11 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary font-label text-label-lg"
            @click="emit('restart')"
          >
            {{ DARIJA.settings.restartMatch }}
          </button>
          <button
            type="button"
            class="h-11 rounded-md bg-light-error text-light-on-error border border-dark-error/40 font-label text-label-lg"
            @click="emit('mainMenu')"
          >
            {{ DARIJA.settings.mainMenu }}
          </button>
        </div>
      </section>

      <footer class="flex items-center justify-between gap-3 pt-3 border-t border-dark-outline-variant/60 flex-wrap">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-dark-surface-container-high border border-dark-outline-variant text-label-sm font-label text-dark-on-surface-variant hover:text-cream-white"
          @click="settings.resetDefaults()"
        >
          <RotateCcw class="w-4 h-4" /> Rejje3 l2asl
        </button>

        <button
          type="button"
          class="h-10 px-6 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary font-label text-label-lg"
          @click="emit('close')"
        >
          {{ inGame ? DARIJA.settings.resumeGame : DARIJA.nav.close }}
        </button>
      </footer>
    </main>
  </div>
</template>
