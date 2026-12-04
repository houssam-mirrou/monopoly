<script setup lang="ts">
import { BOARD_SPACES } from '~/data/board'
import PropertyDeed from '~/components/properties/PropertyDeed.vue'
import type { GameState, PropertyState } from '~/types/game'
import { formatDH } from '~/utils/currency'
import { CheckCircle2 } from 'lucide-vue-next'

const props = defineProps<{
  gameState: GameState
  propertyState: PropertyState
  selected: boolean
  disabled?: boolean
  disabledReason?: string
  readonly?: boolean
}>()

const emit = defineEmits<{
  toggle: [spaceId: number]
}>()

const space = computed(() => BOARD_SPACES[props.propertyState.spaceId]!)
const estimatedAssetValue = computed(() =>
  props.propertyState.mortgaged
    ? (space.value.mortgageValue ?? Math.floor((space.value.price ?? 0) / 2))
    : (space.value.price ?? 0),
)

</script>

<template>
  <button
    type="button"
    :data-testid="`trade-prop-card-${space.id}`"
    :disabled="disabled || readonly"
    :aria-pressed="selected"
    :title="disabled ? disabledReason : `${space.name} — ${formatDH(estimatedAssetValue)}`"
    class="group relative w-full text-left rounded-lg overflow-hidden transition-all duration-150 flex flex-col border-2 shadow-md"
    :class="[
      selected
        ? 'bg-[#FFFDF5] text-light-on-surface border-golden-yellow ring-2 ring-golden-yellow/70 -translate-y-0.5 shadow-xl'
        : disabled
          ? 'bg-dark-surface-container text-dark-on-surface-variant border-dark-outline-variant opacity-55 cursor-not-allowed'
          : 'bg-cream-white text-light-on-surface border-light-outline-variant hover:border-golden-yellow hover:-translate-y-0.5',
      propertyState.mortgaged && !disabled ? 'opacity-90 border-dashed border-vibrant-red/70' : '',
    ]"
    @click="!disabled && !readonly && emit('toggle', space.id)"
  >
    <PropertyDeed :space="space" :game-state="gameState" compact>
      <template #indicator>
        <CheckCircle2 v-if="selected" class="mt-0.5 h-4 w-4 shrink-0 fill-cream-white text-emerald-green" />
      </template>
    </PropertyDeed>
  </button>
</template>
