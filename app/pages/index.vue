<script setup lang="ts">
import { CHARACTERS, CHARACTER_LIST } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import { audioService } from '~/services/audio.service'
import { storageService } from '~/services/storage.service'
import { useGameStore } from '~/stores/game.store'
import { useMultiplayerStore } from '~/stores/multiplayer.store'
import { useProfileStore } from '~/stores/profile.store'
import { useSettingsStore } from '~/stores/settings.store'
import { formatDH } from '~/utils/currency'
import HowToPlayModal from '~/components/modals/HowToPlayModal.vue'
import SettingsModal from '~/components/modals/SettingsModal.vue'
import {
  Trophy,
  Music,
  Volume2,
  VolumeX,
  Settings,
  Globe,
  Bot,
  Users,
  Play,
  BookOpen,
  SlidersHorizontal,
  Coins,
  Building2,
  Wifi,
} from 'lucide-vue-next'

const profileStore = useProfileStore()
const settingsStore = useSettingsStore()
const gameStore = useGameStore()
const mpStore = useMultiplayerStore()

const showHowToPlay = ref(false)
const showSettings = ref(false)
const settingsTab = ref<'profile' | 'audio'>('audio')
const savedLocalSummary = ref<{ turn: number; cash: number; mode: string } | null>(null)
const reconnecting = ref(false)
const reconnectError = ref('')

onMounted(() => {
  profileStore.hydrate()
  settingsStore.hydrate()
  audioService.setMusicTrack('menu')
  const snap = storageService.loadLocalGame()
  if (snap && snap.state.phase !== 'GAME_OVER') {
    const cur = snap.state.players[snap.state.currentPlayerIndex]
    savedLocalSummary.value = {
      turn: snap.state.round,
      cash: cur?.cash ?? snap.state.rules.startingCash,
      mode: snap.state.mode === 'solo' ? DARIJA.nav.playAgainstAI : DARIJA.nav.playWithFriends,
    }
  }
})

function continueLocalGame() {
  audioService.playSfx('click')
  if (gameStore.resumeSavedLocalGame()) {
    navigateTo('/game')
  }
}

async function reconnectOnlineRoom() {
  audioService.playSfx('click')
  reconnecting.value = true
  reconnectError.value = ''
  try {
    const dest = await mpStore.reconnectSavedSession()
    navigateTo(dest === 'game' ? '/game' : '/lobby')
  } catch (err) {
    reconnectError.value = err instanceof Error ? err.message : 'Ma t9derch t3awed tconnecta.'
  } finally {
    reconnecting.value = false
  }
}

function openSettings(tab: 'profile' | 'audio' = 'audio') {
  audioService.playSfx('click')
  settingsTab.value = tab
  showSettings.value = true
}

function goSetup(mode: 'solo' | 'local') {
  audioService.playSfx('click')
  navigateTo(`/setup?mode=${mode}`)
}
</script>

<template>
  <div class="relative min-h-screen w-full overflow-hidden flex flex-col justify-between bg-gradient-to-b from-dark-surface-container-lowest via-deep-navy to-dark-surface-container-low">
    <!-- Ambient Background City -->
    <div class="pointer-events-none absolute inset-0 flex items-center justify-center opacity-30">
      <img
        src="/images/city_isometric_center.jpg"
        alt="Empire City Skyline"
        class="w-full max-w-4xl aspect-square object-cover rounded-full blur-[1px] scale-110"
      />
      <div class="absolute inset-0 bg-gradient-to-t from-deep-navy via-deep-navy/60 to-deep-navy/85" />
    </div>

    <!-- Top Bar -->
    <header class="relative z-20 flex items-center justify-between px-4 sm:px-gutter-xl pt-gutter-lg gap-3 flex-wrap">
      <div class="flex items-center gap-2.5 flex-wrap">
        <div class="flex items-center gap-2 px-4 py-2 rounded-full bg-dark-surface-container/90 backdrop-blur-md border border-dark-outline-variant shadow-lg">
          <Trophy class="w-4 h-4 text-golden-yellow" />
          <span class="font-label text-label-sm text-cream-white">{{ DARIJA.brand.editionBadge }}</span>
        </div>

        <!-- Personalized Player Profile Pill -->
        <div
          v-if="profileStore.hasSelectedName"
          data-testid="main-menu-profile"
          class="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full bg-dark-surface-container/90 backdrop-blur-md border shadow-lg"
          :style="{ borderColor: CHARACTERS[profileStore.characterId].colorHex }"
        >
          <img
            :src="CHARACTERS[profileStore.characterId].image"
            :alt="profileStore.username"
            class="w-7 h-7 rounded-full object-cover object-top border"
            :style="{ borderColor: CHARACTERS[profileStore.characterId].colorHex }"
          />
          <span class="font-label text-label-sm text-cream-white">
            {{ DARIJA.nav.welcome }},
            <strong :style="{ color: CHARACTERS[profileStore.characterId].colorHex }">{{ profileStore.username }}</strong>!
          </span>
          <button
            type="button"
            data-testid="btn-edit-profile"
            class="px-2 py-0.5 rounded-full bg-dark-surface-container-high border border-dark-outline-variant text-[11px] font-label text-golden-yellow hover:border-golden-yellow"
            @click="openSettings('profile')"
          >
            {{ DARIJA.settings.editName }}
          </button>
        </div>
      </div>

      <nav class="flex items-center gap-2" aria-label="Parametres dyal sout">
        <button
          type="button"
          :aria-label="DARIJA.settings.music"
          class="inline-flex items-center justify-center w-11 h-11 rounded-full border border-dark-outline-variant shadow-md transition-colors duration-state-change"
          :class="settingsStore.musicEnabled ? 'bg-golden-yellow text-dark-on-secondary' : 'bg-dark-surface-container-high text-cream-white hover:text-golden-yellow'"
          @click="settingsStore.toggleMusic()"
        >
          <Music class="w-5 h-5" />
        </button>

        <button
          type="button"
          :aria-label="settingsStore.muted ? DARIJA.settings.unmuteAudio : DARIJA.settings.muteAudio"
          class="inline-flex items-center justify-center w-11 h-11 rounded-full bg-dark-surface-container-high border border-dark-outline-variant shadow-md transition-colors duration-state-change hover:text-golden-yellow"
          :class="settingsStore.muted ? 'text-vibrant-red' : 'text-cream-white'"
          @click="settingsStore.toggleMute()"
        >
          <VolumeX v-if="settingsStore.muted" class="w-5 h-5" />
          <Volume2 v-else class="w-5 h-5" />
        </button>

        <button
          type="button"
          :aria-label="DARIJA.nav.settings"
          class="inline-flex items-center justify-center w-11 h-11 rounded-full bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md transition-colors duration-state-change hover:bg-dark-surface-bright hover:text-golden-yellow"
          @click="openSettings('audio')"
        >
          <Settings class="w-5 h-5" />
        </button>
      </nav>
    </header>

    <!-- Center Stage -->
    <main class="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 items-center gap-8 px-4 sm:px-gutter-xl py-6 max-w-7xl w-full mx-auto">
      <!-- Left Column: Title & Actions -->
      <section class="lg:col-span-5 flex flex-col gap-6">
        <div class="flex flex-col gap-2">
          <div class="inline-flex items-center gap-2 self-start px-3.5 py-1 rounded-full bg-light-error text-light-on-error shadow-md">
            <span class="font-label text-label-sm tracking-wider uppercase">{{ DARIJA.brand.tagline }}</span>
          </div>

          <h1 class="font-headline text-display-xl-mobile sm:text-display-xl text-golden-yellow drop-shadow-lg tracking-wide leading-none">
            MONOPOLY:<br />
            <span class="text-cream-white">EMPIRE CITY</span>
          </h1>

          <p class="font-body text-body-lg text-dark-on-surface-variant max-w-prose">
            {{ DARIJA.brand.heroSubtitle }}
          </p>
        </div>

        <div class="flex flex-col gap-3 max-w-sm w-full">
          <!-- Play Online -->
          <NuxtLink
            to="/online"
            class="w-full inline-flex items-center justify-between px-6 py-3.5 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-xl transition-transform duration-state-change hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-0"
            @click="audioService.playSfx('click')"
          >
            <span class="flex items-center gap-3">
              <Globe class="w-6 h-6" />
              <span class="font-headline text-headline-md">{{ DARIJA.nav.playOnline }}</span>
            </span>
            <span class="font-label text-label-sm px-2.5 py-1 rounded-full bg-dark-on-primary/50 text-cream-white">
              {{ DARIJA.brand.p2pBadge }}
            </span>
          </NuxtLink>

          <!-- Play Against AI & Play with Friends -->
          <div class="grid grid-cols-2 gap-3">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-md bg-royal-blue text-white border-b-4 border-light-tertiary shadow-lg transition-transform duration-state-change hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-0 font-label text-label-lg"
              @click="goSetup('solo')"
            >
              <Bot class="w-4 h-4 shrink-0" />
              <span>{{ DARIJA.nav.playAgainstAI }}</span>
            </button>

            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-md bg-empire-purple text-white border-b-4 border-[#5B21B6] shadow-lg transition-transform duration-state-change hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-0 font-label text-label-lg"
              @click="goSetup('local')"
            >
              <Users class="w-4 h-4 shrink-0" />
              <span>{{ DARIJA.nav.playWithFriends }}</span>
            </button>
          </div>

          <!-- Continue Local Save -->
          <button
            v-if="savedLocalSummary"
            type="button"
            class="w-full inline-flex items-center justify-between px-5 py-3 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary shadow-lg transition-transform duration-state-change hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-0"
            @click="continueLocalGame"
          >
            <span class="flex items-center gap-2.5">
              <Play class="w-5 h-5 fill-current" />
              <span class="font-title text-title-md">{{ DARIJA.nav.continueGame }}</span>
            </span>
            <span class="font-mono text-mono-md tabular-nums">
              D{{ savedLocalSummary.turn }} · {{ formatDH(savedLocalSummary.cash) }}
            </span>
          </button>

          <!-- Reconnect Online Session -->
          <button
            v-if="profileStore.reconnectCredentials"
            type="button"
            :disabled="reconnecting"
            class="w-full inline-flex items-center justify-between px-5 py-2.5 rounded-md bg-dark-surface-container-high text-golden-yellow border-2 border-golden-yellow/70 shadow-md hover:bg-dark-surface-bright"
            @click="reconnectOnlineRoom"
          >
            <span class="flex items-center gap-2 font-label text-label-lg">
              <Wifi class="w-4 h-4" />
              <span>{{ reconnecting ? DARIJA.multiplayer.reconnecting : DARIJA.gameplay.retryReconnect }}</span>
            </span>
            <span class="font-mono text-mono-md">{{ profileStore.reconnectCredentials.roomCode }}</span>
          </button>

          <p v-if="reconnectError" class="text-body-md text-vibrant-red">
            {{ reconnectError }}
          </p>

          <!-- How to Play & Settings -->
          <div class="grid grid-cols-2 gap-3">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md transition-colors hover:bg-dark-surface-bright"
              @click="showHowToPlay = true"
            >
              <BookOpen class="w-4 h-4 text-dark-tertiary" />
              <span class="font-label text-label-lg">{{ DARIJA.nav.howToPlay }}</span>
            </button>

            <button
              type="button"
              class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md transition-colors hover:bg-dark-surface-bright"
              @click="openSettings('audio')"
            >
              <SlidersHorizontal class="w-4 h-4 text-golden-yellow" />
              <span class="font-label text-label-lg">{{ DARIJA.nav.settings }}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- Right Column: Isometric City Showcase & Characters -->
      <section class="lg:col-span-7 relative flex items-center justify-center">
        <div class="animate-coin hidden sm:flex absolute -top-4 left-8 z-20 items-center gap-2 px-3.5 py-2 rounded-full bg-dark-surface-container/95 backdrop-blur-md border border-golden-yellow shadow-lg">
          <Coins class="w-4 h-4 text-golden-yellow" />
          <span class="font-mono text-mono-md text-golden-yellow tabular-nums">+200 DH Départ</span>
        </div>

        <div class="animate-coin hidden sm:flex absolute top-8 right-4 z-20 items-center gap-2 px-3.5 py-2 rounded-full bg-dark-surface-container/95 backdrop-blur-md border border-dark-primary shadow-lg" style="animation-delay: 0.8s;">
          <Building2 class="w-4 h-4 text-dark-primary" />
          <span class="font-label text-label-sm text-cream-white">40 Blassa f l-Maghrib</span>
        </div>

        <div class="animate-float-slow relative w-full max-w-xl aspect-square rounded-xl overflow-hidden border-2 border-golden-yellow/60 shadow-2xl bg-dark-surface-container-low">
          <img
            src="/images/city_isometric_center.jpg"
            alt="Empire City Maghrib"
            class="w-full h-full object-cover"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-deep-navy/90 via-transparent to-transparent" />

          <div class="absolute bottom-3 sm:bottom-4 inset-x-3 sm:inset-x-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div
              v-for="char in CHARACTER_LIST.slice(0, 4)"
              :key="char.id"
              class="rounded-lg bg-dark-surface-container/95 backdrop-blur-md border p-2 flex items-center gap-2 shadow-lg"
              :style="{ borderColor: char.colorHex }"
            >
              <img
                :src="char.image"
                :alt="char.name"
                class="w-10 h-10 rounded-md object-cover object-top shrink-0"
              />
              <div class="min-w-0">
                <p class="font-label text-label-sm text-cream-white truncate">{{ char.name }}</p>
                <p class="font-label text-label-sm truncate" :style="{ color: char.colorHex }">{{ char.title }}</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- Bottom Mode Strip -->
    <footer class="relative z-20 flex items-center justify-between flex-wrap gap-3 px-4 sm:px-gutter-xl pb-gutter-lg text-dark-on-surface-variant">
      <div class="flex items-center gap-4 flex-wrap">
        <span class="flex items-center gap-1.5 font-body text-body-md">
          <Globe class="w-4 h-4 text-dark-primary" />
          {{ DARIJA.nav.playOnline }} (WebRTC)
        </span>
        <span class="flex items-center gap-1.5 font-body text-body-md">
          <Bot class="w-4 h-4 text-dark-tertiary" />
          {{ DARIJA.nav.playAgainstAI }} (Khfif / Mtewst / S3ib)
        </span>
        <span class="flex items-center gap-1.5 font-body text-body-md">
          <Users class="w-4 h-4 text-golden-yellow" />
          {{ DARIJA.nav.playWithFriends }} (Nefs L-PC)
        </span>
      </div>
      <span class="font-label text-label-sm text-dark-on-surface-variant">
        {{ DARIJA.brand.localGuarantee }}
      </span>
    </footer>

    <HowToPlayModal v-if="showHowToPlay" @close="showHowToPlay = false" />
    <SettingsModal v-if="showSettings" :initial-tab="settingsTab" @close="showSettings = false" />
  </div>
</template>
