<script setup lang="ts">
import gsap from 'gsap'
import { ArrowRight } from 'lucide-vue-next'
import { DECK_ILLUSTRATIONS } from '~/data/board'
import { DARIJA } from '~/data/i18n'
import type { GameCard, PlayerState } from '~/types/game'
import { useSettingsStore } from '~/stores/settings.store'

const props = defineProps<{
  card: GameCard
  player: PlayerState
  canAct: boolean
}>()

const emit = defineEmits<{ acknowledge: [] }>()

const settings = useSettingsStore()
const cardRef = ref<HTMLElement | null>(null)
const continueRef = ref<HTMLButtonElement | null>(null)
const isChance = computed(() => props.card.deck === 'chance')
const deckName = computed(() => isChance.value ? DARIJA.gameplay.chance : DARIJA.gameplay.communityChest)
const illustration = computed(() => DECK_ILLUSTRATIONS[isChance.value ? 'chance' : 'chest'])

let reveal: gsap.core.Timeline | undefined

onMounted(() => {
  continueRef.value?.focus({ preventScroll: true })
  const card = cardRef.value
  if (!card || settings.reducedMotion || settings.skipCinematics || !settings.specialEventAnimations ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  reveal = gsap.timeline({ defaults: { ease: 'power3.out' } })
    .fromTo(card, { y: 24, rotateX: -24, rotateY: isChance.value ? -22 : 22, opacity: 0 }, {
      y: 0, rotateX: 0, rotateY: 0, opacity: 1, duration: 0.46, clearProps: 'transform,opacity',
    })
    .fromTo(card.querySelector('.reveal-art img'), { scale: 1.12 }, {
      scale: 1, duration: 0.65, clearProps: 'transform',
    }, 0)
  reveal.timeScale(1 / settings.speedMultiplier)
})

onBeforeUnmount(() => reveal?.kill())
</script>

<template>
  <div
    class="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#080c1c]/85 p-4 backdrop-blur-sm [perspective:900px]"
  >
    <article
      ref="cardRef"
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-reveal-title"
      :data-deck="card.deck"
      :class="isChance ? 'deck-chance' : 'deck-chest'"
      class="deck-surface reveal-card my-auto w-full max-w-[28rem] overflow-hidden rounded-xl border-2"
    >
      <header class="reveal-crest flex min-h-12 items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
        <span class="font-headline text-title-lg leading-none tracking-wide">{{ deckName }}</span>
        <span class="truncate text-right font-label text-label-sm text-cream-white/90">{{ player.name }}</span>
      </header>

      <div class="reveal-art relative overflow-hidden border-y border-golden-yellow/60">
        <img :src="illustration" alt="" class="h-full w-full object-cover" />
      </div>

      <div class="reveal-copy relative px-5 pb-5 pt-6 sm:px-7 sm:pb-6">
        <h2
          id="card-reveal-title"
          class="font-headline text-headline-lg leading-tight"
          :class="card.tone === 'penalty' ? 'text-light-error' : 'text-[color:var(--deck-ink)]'"
        >
          {{ card.title }}
        </h2>
        <p class="mt-2 font-body text-body-lg text-[#42392d]">{{ card.description }}</p>
        <button
          v-if="canAct"
          ref="continueRef"
          type="button"
          class="deck-surface mt-5 flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-[color:var(--deck-brass)] px-4 py-2 font-label text-label-lg text-cream-white shadow-sm transition hover:brightness-125 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--deck-ink)] active:translate-y-0.5"
          @click="emit('acknowledge')"
        >
          {{ DARIJA.nav.continue }}
          <ArrowRight class="h-4 w-4" aria-hidden="true" />
        </button>
        <p v-else class="mt-5 font-label text-label-sm text-[#625747]">Kantsenaw {{ player.name }}...</p>
      </div>
    </article>
  </div>
</template>

<style scoped>
.reveal-card {
  border-color: var(--deck-brass);
  box-shadow: 0 9px 0 var(--deck-ink), 0 10px 0 var(--deck-brass), 0 22px 54px #050814c4;
}

.reveal-crest {
  color: var(--deck-brass);
}

.reveal-art {
  height: clamp(8rem, 25dvh, 14rem);
}

.reveal-copy {
  background: linear-gradient(155deg, #fff6df, #eddbb8);
}

.reveal-copy::before {
  position: absolute;
  top: -0.34rem;
  left: 50%;
  width: 0.75rem;
  height: 0.75rem;
  transform: translateX(-50%) rotate(45deg);
  border: 1px solid #795826;
  background: var(--deck-brass);
  content: '';
}
</style>
