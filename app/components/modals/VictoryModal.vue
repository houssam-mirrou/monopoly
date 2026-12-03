<script setup lang="ts">
import gsap from 'gsap'
import { CHARACTERS } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import { TOKENS } from '~/data/tokens'
import { calculatePlayerNetWorth, getPlayerProperties } from '~/engine/economyEngine'
import { useSettingsStore } from '~/stores/settings.store'
import type { GameState } from '~/types/game'
import { formatDH } from '~/utils/currency'
import TokenPreview3D from '~/components/characters/TokenPreview3D.vue'
import CharacterTokenSvg from '~/components/characters/CharacterTokenSvg.vue'
import { Trophy, Home, RotateCcw } from 'lucide-vue-next'

const props = defineProps<{
  gameState: GameState
}>()

const emit = defineEmits<{
  playAgain: []
  mainMenu: []
}>()

const settings = useSettingsStore()
const confettiRef = ref<HTMLElement | null>(null)

const rankings = computed(() =>
  [...props.gameState.players]
    .map((player) => {
      const propsList = getPlayerProperties(props.gameState, player.id)
      const houses = propsList.reduce((acc, p) => acc + p.houses, 0)
      const hotels = propsList.reduce((acc, p) => acc + (p.hasHotel ? 1 : 0), 0)
      return {
        player,
        netWorth: calculatePlayerNetWorth(props.gameState, player.id),
        propCount: propsList.length,
        houses,
        hotels,
      }
    })
    .sort((a, b) => {
      if (a.player.id === props.gameState.winnerId) return -1
      if (b.player.id === props.gameState.winnerId) return 1
      if (a.player.bankrupt !== b.player.bankrupt) return a.player.bankrupt ? 1 : -1
      return b.netWorth - a.netWorth
    }),
)

const winnerEntry = computed(() => rankings.value[0]!)
const durationText = computed(() => {
  const end = props.gameState.endedAt ?? Date.now()
  const sec = Math.max(1, Math.floor((end - props.gameState.startedAt) / 1000))
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}m ${s}s`
})

onMounted(() => {
  if (settings.reducedMotion || !confettiRef.value) return
  const particles = confettiRef.value.querySelectorAll('.confetti-piece')
  particles.forEach((el, idx) => {
    gsap.fromTo(
      el,
      { y: -40, x: (idx % 2 === 0 ? -1 : 1) * (20 + (idx * 17) % 140), opacity: 1, rotation: 0 },
      {
        y: 420,
        rotation: (idx % 2 === 0 ? 1 : -1) * 360,
        opacity: 0,
        duration: 2.2 + (idx % 5) * 0.35,
        delay: (idx % 8) * 0.08,
        ease: 'power1.out',
      },
    )
  })
})

onUnmounted(() => {
  if (confettiRef.value) {
    gsap.killTweensOf(confettiRef.value.querySelectorAll('.confetti-piece'))
  }
})
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-deep-navy/95 backdrop-blur-md overflow-y-auto">
    <!-- Lightweight GSAP Confetti Layer -->
    <div ref="confettiRef" class="pointer-events-none fixed inset-0 overflow-hidden flex justify-center">
      <span
        v-for="n in 24"
        :key="n"
        class="confetti-piece w-2.5 h-4 rounded-sm"
        :class="['bg-golden-yellow', 'bg-emerald-green', 'bg-royal-blue', 'bg-vibrant-red'][n % 4]"
      />
    </div>

    <div class="relative z-10 w-full max-w-5xl flex flex-col gap-6 my-auto">
      <header class="text-center flex flex-col items-center gap-2">
        <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-golden-yellow text-dark-on-secondary shadow-lg">
          <Trophy class="w-4 h-4" />
          <span class="font-label text-label-sm uppercase">{{ DARIJA.gameplay.gameOver }} · {{ DARIJA.gameplay.youWon }}</span>
        </div>
        <h1 class="font-headline text-display-xl-mobile sm:text-display-xl text-golden-yellow leading-none">
          <span :style="{ color: winnerEntry.player.color }">{{ winnerEntry.player.name }}</span> howa mol lmdina!
        </h1>
        <p class="font-body text-body-md text-dark-on-surface-variant">
          Lwa9t: {{ durationText }} · {{ gameState.round }} dawrat
        </p>
      </header>

      <main class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <!-- Winner Podium -->
        <section class="lg:col-span-5 rounded-xl bg-dark-surface-container/95 border-2 border-golden-yellow p-6 shadow-2xl flex flex-col items-center text-center gap-4">
          <div class="flex items-center justify-center gap-4 flex-wrap">
            <div class="relative">
              <img
                :src="CHARACTERS[winnerEntry.player.characterId].image"
                :alt="winnerEntry.player.name"
                class="w-32 h-32 sm:w-40 sm:h-40 rounded-xl object-cover object-top border-4 border-golden-yellow shadow-2xl"
              />
              <span class="absolute -top-3 -right-3 w-11 h-11 rounded-full bg-golden-yellow text-dark-on-secondary border-2 border-cream-white flex items-center justify-center font-headline text-headline-md shadow-xl">
                #1
              </span>
            </div>

            <TokenPreview3D :token-id="winnerEntry.player.tokenId" size="sm" />
          </div>

          <div>
            <h2 class="font-headline text-headline-lg text-cream-white">
              <span :style="{ color: winnerEntry.player.color }">{{ winnerEntry.player.name }}</span> ({{ CHARACTERS[winnerEntry.player.characterId].name }})
            </h2>
            <p class="font-label text-label-sm text-dark-primary mb-1">
              {{ TOKENS[winnerEntry.player.tokenId]?.name }}
            </p>
            <span class="font-mono text-display-lg-mobile sm:text-display-lg text-golden-yellow tabular-nums">
              {{ formatDH(winnerEntry.netWorth) }}
            </span>
          </div>

          <div class="w-full grid grid-cols-3 gap-2 pt-2 border-t border-dark-outline-variant">
            <div class="rounded-lg bg-dark-surface-container-low p-2.5">
              <span class="font-label text-label-sm text-dark-on-surface-variant block">Flouss</span>
              <span class="font-mono text-mono-md text-dark-primary tabular-nums">{{ formatDH(winnerEntry.player.cash) }}</span>
            </div>
            <div class="rounded-lg bg-dark-surface-container-low p-2.5">
              <span class="font-label text-label-sm text-dark-on-surface-variant block">{{ DARIJA.gameplay.properties }}</span>
              <span class="font-mono text-mono-md text-cream-white tabular-nums">{{ winnerEntry.propCount }}</span>
            </div>
            <div class="rounded-lg bg-dark-surface-container-low p-2.5">
              <span class="font-label text-label-sm text-dark-on-surface-variant block">Dyor / Hotels</span>
              <span class="font-mono text-mono-md text-golden-yellow tabular-nums">{{ winnerEntry.houses }}D / {{ winnerEntry.hotels }}H</span>
            </div>
          </div>
        </section>

        <!-- Standings -->
        <section class="lg:col-span-7 flex flex-col gap-3">
          <h2 class="font-headline text-headline-md text-cream-white">Tartib niha2i dyal L3aba</h2>
          <div class="flex flex-col gap-2.5">
            <article
              v-for="(entry, idx) in rankings.slice(1)"
              :key="entry.player.id"
              class="rounded-lg bg-dark-surface-container border border-dark-outline-variant p-4 flex items-center justify-between gap-3"
            >
              <div class="flex items-center gap-3 min-w-0">
                <span class="w-9 h-9 rounded-full bg-dark-surface-container-high text-cream-white font-mono text-mono-md flex items-center justify-center shrink-0">
                  #{{ idx + 2 }}
                </span>
                <div class="relative shrink-0">
                  <img
                    :src="CHARACTERS[entry.player.characterId].image"
                    :alt="entry.player.name"
                    class="w-12 h-12 rounded-md object-cover object-top border-2"
                    :style="{ borderColor: entry.player.color }"
                  />
                  <CharacterTokenSvg
                    :character-id="entry.player.characterId"
                    :token-id="entry.player.tokenId"
                    size="sm"
                    class="absolute -bottom-1 -right-1"
                  />
                </div>
                <div class="min-w-0">
                  <h3 class="font-title text-title-md truncate" :style="{ color: entry.player.color }">
                    {{ entry.player.name }}
                  </h3>
                  <span class="font-label text-label-sm text-dark-on-surface-variant block">
                    <template v-if="entry.player.bankrupt">
                      Fless f dawra {{ entry.player.bankruptRound ?? '?' }}
                    </template>
                    <template v-else>
                      {{ entry.propCount }} {{ DARIJA.gameplay.properties }} · {{ entry.houses }} dyor
                    </template>
                  </span>
                </div>
              </div>
              <span
                class="font-mono text-mono-lg tabular-nums shrink-0"
                :class="entry.player.bankrupt ? 'text-dark-error' : 'text-cream-white'"
              >
                {{ formatDH(entry.netWorth) }}
              </span>
            </article>
          </div>
        </section>
      </main>

      <footer class="flex items-center justify-center gap-4 flex-wrap">
        <button
          type="button"
          class="inline-flex items-center gap-2 h-11 px-6 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md hover:bg-dark-surface-bright font-label text-label-lg"
          @click="emit('mainMenu')"
        >
          <Home class="w-4 h-4" /> {{ DARIJA.nav.returnToMenu }}
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 h-11 px-8 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-xl hover:brightness-110 font-label text-label-lg"
          @click="emit('playAgain')"
        >
          <RotateCcw class="w-4 h-4" /> {{ DARIJA.gameplay.playAgain }}
        </button>
      </footer>
    </div>
  </div>
</template>
