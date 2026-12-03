<script setup lang="ts">
import { BOARD_SPACES, COLOR_GROUP_META } from '~/data/board'
import { calculateRent } from '~/engine/boardEngine'
import type { GameState, PlayerState, PropertyState } from '~/types/game'
import { Train, Zap, Droplets, Building2, CheckCircle2, Lock, Home } from 'lucide-vue-next'

const props = defineProps<{
  gameState: GameState
  propertyState: PropertyState
  owner: PlayerState
  selected: boolean
  disabled?: boolean
  disabledReason?: string
  readonly?: boolean
}>()

const emit = defineEmits<{
  toggle: [spaceId: number]
}>()

const space = computed(() => BOARD_SPACES[props.propertyState.spaceId]!)
const groupMeta = computed(() =>
  space.value.colorGroup ? COLOR_GROUP_META[space.value.colorGroup] : null,
)
const currentRent = computed(() => calculateRent(props.gameState, space.value.id, 7))
const estimatedAssetValue = computed(() =>
  props.propertyState.mortgaged
    ? (space.value.mortgageValue ?? Math.floor((space.value.price ?? 0) / 2))
    : (space.value.price ?? 0),
)

const headerClass = computed(() => {
  if (groupMeta.value) return `${groupMeta.value.bgClass} ${groupMeta.value.textClass}`
  if (space.value.type === 'railroad') return 'bg-[#1E293B] text-cream-white'
  if (space.value.id === 12) return 'bg-[#FACC15] text-deep-navy'
  return 'bg-[#0284C7] text-cream-white'
})

const groupTag = computed(() => {
  if (groupMeta.value) return groupMeta.value.label.replace(' District', '')
  if (space.value.type === 'railroad') return 'Transit Line'
  if (space.value.id === 12) return 'Electric Utility'
  return 'Water Utility'
})
</script>

<template>
  <button
    type="button"
    :data-testid="`trade-prop-card-${space.id}`"
    :disabled="disabled || readonly"
    :title="disabled ? disabledReason : `${space.name} — Value $${estimatedAssetValue}`"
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
    <!-- Actual Board Color Group Header (separate from owner dot!) -->
    <div :class="[headerClass, 'px-2.5 py-1.5 flex items-center justify-between gap-1.5 border-b border-black/15']">
      <div class="flex items-center gap-1.5 min-w-0">
        <Train v-if="space.type === 'railroad'" class="w-3.5 h-3.5 shrink-0" />
        <Zap v-else-if="space.id === 12" class="w-3.5 h-3.5 shrink-0" />
        <Droplets v-else-if="space.id === 28" class="w-3.5 h-3.5 shrink-0" />
        <Building2 v-else class="w-3.5 h-3.5 shrink-0" />
        <span class="font-headline text-title-md leading-none truncate">{{ space.shortName }}</span>
      </div>

      <!-- Selection Indicator + Owner Color Dot -->
      <div class="flex items-center gap-1 shrink-0">
        <span
          class="w-2.5 h-2.5 rounded-full border border-cream-white shadow-sm"
          :style="{ backgroundColor: owner.color }"
          :title="`Owned by ${owner.name}`"
        />
        <CheckCircle2 v-if="selected" class="w-4 h-4 text-emerald-green fill-cream-white" />
      </div>
    </div>

    <!-- Collectible Deed Card Body -->
    <div class="p-2 flex flex-col gap-1 text-[11px]">
      <div class="flex items-center justify-between gap-1">
        <span
          class="font-label text-[9px] uppercase tracking-wide truncate"
          :class="disabled ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'"
        >
          {{ groupTag }}
        </span>
        <span class="font-mono font-bold tabular-nums" :class="disabled ? 'text-dark-on-surface-variant' : 'text-deep-navy'">
          ${{ space.price }}
        </span>
      </div>

      <div class="flex items-center justify-between gap-1">
        <span :class="disabled ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'">
          Rent: <strong class="font-mono">${{ currentRent }}</strong>
        </span>

        <span
          v-if="propertyState.mortgaged"
          class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-vibrant-red text-white font-label text-[9px] uppercase"
        >
          <Lock class="w-2.5 h-2.5" /> MORT
        </span>
        <span
          v-else-if="propertyState.hasHotel"
          class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-vibrant-red text-golden-yellow font-label text-[9px]"
        >
          Hotel
        </span>
        <span
          v-else-if="propertyState.houses > 0"
          class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-green text-white font-label text-[9px]"
        >
          <Home class="w-2.5 h-2.5" /> {{ propertyState.houses }}H
        </span>
      </div>

      <p v-if="disabled && disabledReason" class="text-[9px] font-label text-vibrant-red leading-tight mt-0.5">
        {{ disabledReason }}
      </p>
    </div>
  </button>
</template>
