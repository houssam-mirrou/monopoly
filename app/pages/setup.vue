<script setup lang="ts">
import { CHARACTERS } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import { audioService } from '~/services/audio.service'
import { useGameStore } from '~/stores/game.store'
import { useLobbyStore } from '~/stores/lobby.store'
import { useProfileStore } from '~/stores/profile.store'
import { formatDH } from '~/utils/currency'
import CharacterSelector from '~/components/characters/CharacterSelector.vue'
import { ArrowLeft, ArrowRight, Bot, Users, SlidersHorizontal, MonitorSmartphone } from 'lucide-vue-next'

const route = useRoute()
const lobbyStore = useLobbyStore()
const gameStore = useGameStore()
const profileStore = useProfileStore()

const step = ref<1 | 2>(1)
const activeSlotIdx = ref(0)

function applyProfileToSeatZero() {
  const s0 = lobbyStore.localSlots[0]
  if (!s0) return
  if (profileStore.username) {
    s0.name = profileStore.username
  }
  // Only apply preferred character/token if another active seat isn't claiming them (or reassign duplicate away)
  for (let i = 1; i < lobbyStore.localSlots.length; i++) {
    const other = lobbyStore.localSlots[i]!
    if (other.characterId === profileStore.characterId) {
      other.characterId = s0.characterId
      other.tokenId = s0.tokenId
      break
    }
  }
  s0.characterId = profileStore.characterId
  s0.tokenId = profileStore.tokenId
}

onMounted(() => {
  profileStore.hydrate()
  const modeParam = route.query.mode
  if (modeParam === 'solo' || modeParam === 'local') {
    lobbyStore.setSetupMode(modeParam)
  } else {
    lobbyStore.syncLocalSlotDefaults()
  }
  applyProfileToSeatZero()
})

watch(
  () => profileStore.username,
  () => applyProfileToSeatZero(),
)

const currentSlot = computed(() => lobbyStore.localSlots[activeSlotIdx.value]!)
const takenByOthers = computed(() =>
  lobbyStore.localSlots
    .slice(0, lobbyStore.playerCount)
    .filter((_, idx) => idx !== activeSlotIdx.value)
    .map((s) => s.characterId),
)
const takenTokensByOthers = computed(() =>
  lobbyStore.localSlots
    .slice(0, lobbyStore.playerCount)
    .filter((_, idx) => idx !== activeSlotIdx.value)
    .map((s) => s.tokenId),
)

function startMatch() {
  audioService.playSfx('buy')
  gameStore.startSoloOrLocalFromSetup()
  navigateTo('/game')
}
</script>

<template>
  <div class="min-h-screen w-full flex flex-col justify-between bg-gradient-to-br from-dark-surface-container-lowest via-deep-navy to-dark-surface-container-low px-4 sm:px-gutter-xl py-gutter-lg gap-6">
    <!-- Header -->
    <header class="flex items-center justify-between gap-4 flex-wrap max-w-7xl w-full mx-auto">
      <div class="flex items-center gap-3">
        <button
          type="button"
          :aria-label="DARIJA.nav.back"
          class="inline-flex items-center justify-center w-11 h-11 rounded-full bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md hover:text-golden-yellow"
          @click="step === 2 ? (step = 1) : navigateTo('/')"
        >
          <ArrowLeft class="w-5 h-5" />
        </button>
        <div>
          <h1 class="font-headline text-display-lg-mobile sm:text-display-lg text-golden-yellow leading-none">
            {{ step === 1 ? 'Khtar tar9at l3ba' : 'Khtar Chakhsiya o Pion 3D' }}
          </h1>
          <p class="font-body text-body-md text-dark-on-surface-variant">
            {{
              step === 1
                ? 'L3eb m3a botat wla m3a s7abek f nefs l-pc o gad l9awanin'
                : 'Khtar chakhsiya o pion 3D mokhtalf l kol l3ab'
            }}
          </p>
        </div>
      </div>

      <span class="px-4 py-2 rounded-full bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-cream-white">
        MAR7ALA {{ step }} MN 2
      </span>
    </header>

    <!-- STEP 1: Game Mode & Rules -->
    <main
      v-if="step === 1"
      class="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center max-w-7xl w-full mx-auto"
    >
      <section class="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
        <!-- Solo Adventure -->
        <button
          type="button"
          class="text-left rounded-xl bg-dark-surface-container-high p-5 shadow-2xl flex flex-col justify-between gap-4 transition-transform duration-state-change hover:-translate-y-1"
          :class="lobbyStore.setupMode === 'solo' ? 'border-2 border-golden-yellow' : 'border border-dark-outline-variant'"
          @click="lobbyStore.setSetupMode('solo')"
        >
          <div class="relative rounded-lg overflow-hidden aspect-[4/3] bg-dark-surface-container-lowest w-full">
            <img src="/images/char_businessman.jpg" alt="L3eb m3a botat" class="w-full h-full object-cover object-top" />
            <span
              v-if="lobbyStore.setupMode === 'solo'"
              class="absolute top-3 left-3 px-3 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm"
            >
              MOKHTAR
            </span>
          </div>
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between">
              <h2 class="font-headline text-headline-lg text-cream-white">{{ DARIJA.nav.playAgainstAI }}</h2>
              <Bot class="w-6 h-6 text-golden-yellow" />
            </div>
            <p class="font-body text-body-md text-dark-on-surface-variant">
              T7adda botat b mostawa khfif, mtewst, wla s3ib f dlala, tbdal, o lbina2.
            </p>
          </div>
          <div class="flex items-center gap-2 pt-2 border-t border-dark-outline-variant text-golden-yellow">
            <span class="font-label text-label-sm">Nta dedd 1–7 botat · 7ta l 8 l3aba</span>
          </div>
        </button>

        <!-- Local Multiplayer -->
        <button
          type="button"
          class="text-left rounded-xl bg-dark-surface-container-high p-5 shadow-xl flex flex-col justify-between gap-4 transition-transform duration-state-change hover:-translate-y-1"
          :class="lobbyStore.setupMode === 'local' ? 'border-2 border-golden-yellow' : 'border border-dark-outline-variant'"
          @click="lobbyStore.setSetupMode('local')"
        >
          <div class="relative rounded-lg overflow-hidden aspect-[4/3] bg-dark-surface-container-lowest w-full">
            <img src="/images/city_isometric_center.jpg" alt="L3eb m3a s7abek" class="w-full h-full object-cover" />
            <span
              v-if="lobbyStore.setupMode === 'local'"
              class="absolute top-3 left-3 px-3 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm"
            >
              MOKHTAR
            </span>
            <span
              v-else
              class="absolute top-3 left-3 px-3 py-1 rounded-full bg-light-tertiary text-light-on-tertiary font-label text-label-sm"
            >
              NEFS L-PC
            </span>
          </div>
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between">
              <h2 class="font-headline text-headline-lg text-cream-white">{{ DARIJA.nav.playWithFriends }}</h2>
              <Users class="w-6 h-6 text-dark-tertiary" />
            </div>
            <p class="font-body text-body-md text-dark-on-surface-variant">
              L3eb m3a 2–8 s7abek f nefs l-pc wla tlifoun m3a imkaniya tzid botat.
            </p>
          </div>
          <div class="flex items-center gap-2 pt-2 border-t border-dark-outline-variant text-dark-tertiary">
            <MonitorSmartphone class="w-4 h-4" />
            <span class="font-label text-label-sm">2–8 l3aba · Nefs Jihaz</span>
          </div>
        </button>
      </section>

      <!-- Match Rules -->
      <section class="lg:col-span-5 rounded-xl bg-dark-surface-container/95 border border-dark-outline-variant p-6 shadow-2xl flex flex-col gap-4">
        <header class="pb-2 border-b border-dark-outline-variant flex items-center justify-between">
          <h2 class="font-headline text-headline-md text-golden-yellow">9awanin dyal l3ba</h2>
          <SlidersHorizontal class="w-5 h-5 text-golden-yellow" />
        </header>

        <div class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between">
            <span class="font-label text-label-sm text-dark-on-surface-variant">3adad l3aba (2–8)</span>
            <span class="font-mono text-mono-md text-golden-yellow">{{ lobbyStore.playerCount }} Blayess</span>
          </div>
          <div class="grid grid-cols-7 gap-1.5">
            <button
              v-for="n in ([2, 3, 4, 5, 6, 7, 8] as const)"
              :key="n"
              type="button"
              :data-testid="`player-count-${n}`"
              class="h-10 rounded-md font-mono text-mono-md"
              :class="
                lobbyStore.playerCount === n
                  ? 'bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary'
                  : 'bg-dark-surface-container-high border border-dark-outline-variant text-cream-white'
              "
              @click="lobbyStore.setPlayerCount(n)"
            >
              {{ n }}
            </button>
          </div>
        </div>

        <div class="flex flex-col gap-1.5">
          <span class="font-label text-label-sm text-dark-on-surface-variant">Mostawa dyal Botat</span>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="d in ([
                { id: 'easy', label: 'Khfif' },
                { id: 'normal', label: 'Mtewst' },
                { id: 'hard', label: 'S3ib' },
              ] as const)"
              :key="d.id"
              type="button"
              class="h-11 rounded-md font-label text-label-lg"
              :class="
                lobbyStore.aiDifficulty === d.id
                  ? 'bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary'
                  : 'bg-dark-surface-container-high border border-dark-outline-variant text-cream-white'
              "
              @click="lobbyStore.aiDifficulty = d.id"
            >
              {{ d.label }}
            </button>
          </div>
        </div>

        <div class="flex flex-col gap-1.5">
          <span class="font-label text-label-sm text-dark-on-surface-variant">Flouss dyal lbdaya</span>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="c in ([1000, 1500, 2000] as const)"
              :key="c"
              type="button"
              class="h-11 rounded-md font-mono text-mono-md"
              :class="
                lobbyStore.startingCash === c
                  ? 'bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary'
                  : 'bg-dark-surface-container-high border border-dark-outline-variant text-cream-white'
              "
              @click="lobbyStore.startingCash = c"
            >
              {{ formatDH(c) }}
            </button>
          </div>
        </div>

        <div class="flex flex-col gap-1.5">
          <span class="font-label text-label-sm text-dark-on-surface-variant">Sor3a dyal l3ba</span>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              class="h-11 rounded-md font-label text-label-lg"
              :class="
                lobbyStore.pace === 'classic'
                  ? 'bg-light-tertiary text-light-on-tertiary border-b-4 border-dark-on-tertiary'
                  : 'bg-dark-surface-container-high border border-dark-outline-variant text-cream-white'
              "
              @click="lobbyStore.pace = 'classic'"
            >
              Classique
            </button>
            <button
              type="button"
              class="h-11 rounded-md font-label text-label-lg"
              :class="
                lobbyStore.pace === 'quick'
                  ? 'bg-light-tertiary text-light-on-tertiary border-b-4 border-dark-on-tertiary'
                  : 'bg-dark-surface-container-high border border-dark-outline-variant text-cream-white'
              "
              @click="lobbyStore.pace = 'quick'"
            >
              Zerbana (25 Dawra)
            </button>
          </div>
        </div>

        <!-- Optional House Rules -->
        <div class="flex flex-col gap-2 pt-2 border-t border-dark-outline-variant text-body-md">
          <label class="flex items-center justify-between cursor-pointer">
            <span class="text-cream-white">Jackpot f Parking fabor</span>
            <input v-model="lobbyStore.freeParkingJackpot" type="checkbox" class="rounded w-4 h-4 accent-emerald-green" />
          </label>
          <label class="flex items-center justify-between cursor-pointer">
            <span class="text-cream-white">400 DH ila w9efti nichan f Départ</span>
            <input v-model="lobbyStore.doubleGoBonus" type="checkbox" class="rounded w-4 h-4 accent-emerald-green" />
          </label>
        </div>
      </section>
    </main>

    <!-- STEP 2: Character Selection -->
    <main v-else class="flex-1 flex flex-col gap-5 max-w-7xl w-full mx-auto">
      <!-- Seat Selector Bar -->
      <div class="flex items-center justify-between gap-4 flex-wrap bg-dark-surface-container/90 border border-dark-outline-variant rounded-xl p-3">
        <div class="flex items-center gap-2 flex-wrap">
          <button
            v-for="(slot, idx) in lobbyStore.localSlots.slice(0, lobbyStore.playerCount)"
            :key="slot.seatIndex"
            type="button"
            class="inline-flex items-center gap-2 px-3.5 py-2 rounded-full font-label text-label-sm transition-colors"
            :class="
              activeSlotIdx === idx
                ? 'bg-light-primary text-light-on-primary shadow-md'
                : 'bg-dark-surface-container-high text-cream-white border border-dark-outline-variant'
            "
            @click="activeSlotIdx = idx"
          >
            <img :src="CHARACTERS[slot.characterId].image" :alt="slot.name" class="w-5 h-5 rounded-full object-cover" />
            <span>L{{ idx + 1 }} · {{ slot.name || `L3ab ${idx + 1}` }}</span>
            <span class="opacity-80">({{ lobbyStore.setupMode === 'solo' && idx > 0 ? 'Bot' : slot.isAI ? 'Bot' : 'Inssan' }})</span>
          </button>
        </div>

        <!-- Seat Name & AI Toggle -->
        <div class="flex items-center gap-3 flex-wrap">
          <input
            v-model="currentSlot.name"
            type="text"
            maxlength="20"
            placeholder="Smiyet l3ab"
            class="rounded-md bg-dark-surface-container-high border border-dark-outline-variant px-3 py-1.5 text-body-md text-cream-white"
          />
          <label
            v-if="lobbyStore.setupMode === 'local' && activeSlotIdx > 0"
            class="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-dark-surface-container-high border border-dark-outline-variant cursor-pointer font-label text-label-sm"
          >
            <input v-model="currentSlot.isAI" type="checkbox" class="rounded accent-golden-yellow" />
            <span>Bot yl3eb f blasto</span>
          </label>
        </div>
      </div>

      <CharacterSelector
        v-model="currentSlot.characterId"
        v-model:token-id="currentSlot.tokenId"
        :taken-characters="takenByOthers"
        :taken-tokens="takenTokensByOthers"
        :badge-text="`MOKHTAR L L3AB ${activeSlotIdx + 1}`"
      />
    </main>

    <!-- Footer CTA -->
    <footer class="flex items-center justify-between gap-4 max-w-7xl w-full mx-auto pt-2 border-t border-dark-outline-variant/50">
      <span class="font-label text-label-sm text-dark-on-surface-variant">
        {{ lobbyStore.setupMode === 'solo' ? DARIJA.nav.playAgainstAI : DARIJA.nav.playWithFriends }} · {{ formatDH(lobbyStore.startingCash) }} f lbdaya
      </span>

      <button
        v-if="step === 1"
        type="button"
        class="inline-flex items-center gap-2 h-11 px-8 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-xl hover:brightness-110 font-headline text-headline-md"
        @click="step = 2"
      >
        <span>Khtar Chakhsiya</span>
        <ArrowRight class="w-5 h-5" />
      </button>

      <button
        v-else
        type="button"
        class="inline-flex items-center gap-2 h-11 px-8 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-xl hover:brightness-110 font-headline text-headline-md"
        @click="startMatch"
      >
        <span>{{ DARIJA.nav.startGame }}</span>
        <ArrowRight class="w-5 h-5" />
      </button>
    </footer>
  </div>
</template>
