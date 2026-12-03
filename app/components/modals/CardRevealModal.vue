<script setup lang="ts">
import gsap from 'gsap'
import { DARIJA } from '~/data/i18n'
import type { GameCard, PlayerState } from '~/types/game'
import { useSettingsStore } from '~/stores/settings.store'
import HintIcon from '~/components/ui/HintIcon.vue'
import { Sparkles, AlertTriangle } from 'lucide-vue-next'

const props = defineProps<{
  card: GameCard
  player: PlayerState
  canAct: boolean
}>()

const emit = defineEmits<{
  acknowledge: []
}>()

const settings = useSettingsStore()
const cardRef = ref<HTMLElement | null>(null)

onMounted(() => {
  if (!settings.reducedMotion && cardRef.value) {
    gsap.fromTo(
      cardRef.value,
      { rotateY: 90, scale: 0.85, opacity: 0 },
      {
        rotateY: 0,
        scale: 1,
        opacity: 1,
        duration: Math.max(0.1, 0.35 * settings.speedMultiplier),
        ease: 'back.out(1.6)',
      },
    )
  }
})

onUnmounted(() => {
  if (cardRef.value) gsap.killTweensOf(cardRef.value)
})

const isPenalty = computed(() => props.card.tone === 'penalty')
const imgSrc = computed(() =>
  props.card.deck === 'chance' ? '/images/icon_chance.jpg' : '/images/icon_chest.jpg',
)
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
    <article
      ref="cardRef"
      class="w-full max-w-md rounded-xl bg-cream-white text-light-on-surface border-4 p-6 shadow-2xl flex flex-col justify-between gap-5"
      :class="isPenalty ? 'border-light-error' : 'border-golden-yellow'"
    >
      <header
        class="rounded-lg p-4 flex items-center justify-between"
        :class="isPenalty ? 'bg-light-error text-light-on-error' : 'bg-light-primary text-light-on-primary'"
      >
        <div class="flex items-center gap-1.5">
          <div>
            <span class="font-label text-label-sm uppercase block">
              {{ card.deck === 'chance' ? DARIJA.gameplay.chance : DARIJA.gameplay.communityChest }} · {{ player.name }}
            </span>
            <h2 class="font-headline text-headline-lg leading-none">{{ card.title }}</h2>
          </div>
          <HintIcon
            :title="DARIJA.gameplay.chance"
            text="Wra9 dyal Zher o Sando9 lmfaja2at kaytba9o f l7al mli kat-clicki 3la Kemmel."
            position="bottom"
          />
        </div>
        <AlertTriangle v-if="isPenalty" class="w-8 h-8 text-golden-yellow shrink-0" />
        <Sparkles v-else class="w-8 h-8 text-golden-yellow shrink-0" />
      </header>

      <div class="flex flex-col items-center text-center gap-3 py-2">
        <img
          :src="imgSrc"
          :alt="card.deck"
          class="w-24 h-24 rounded-xl object-cover border-2 shadow-lg"
          :class="isPenalty ? 'border-light-error' : 'border-golden-yellow'"
        />
        <p class="font-body text-body-lg text-light-on-surface">
          {{ card.description }}
        </p>
      </div>

      <button
        v-if="canAct"
        type="button"
        class="w-full h-11 rounded-md font-label text-label-lg shadow-lg transition-transform duration-state-change active:translate-y-0.5"
        :class="
          isPenalty
            ? 'bg-light-error text-light-on-error border border-dark-error/40'
            : 'bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary'
        "
        @click="emit('acknowledge')"
      >
        {{ DARIJA.nav.continue }}
      </button>
      <div v-else class="text-center font-label text-label-sm text-light-on-surface-variant">
        Kantsenaw {{ player.name }}...
      </div>
    </article>
  </div>
</template>
