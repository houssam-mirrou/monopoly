<script setup lang="ts">
import { COLOR_GROUP_META } from '~/data/board'
import { useSettingsStore } from '~/stores/settings.store'
import type { BoardSpace, PlayerState, PropertyState } from '~/types/game'
import { formatDH } from '~/utils/currency'
import CharacterTokenSvg from '~/components/characters/CharacterTokenSvg.vue'
import { Train, Zap, Droplets, Car, ArrowLeft, Gavel, DollarSign } from 'lucide-vue-next'

const DISTRICT_BADGE_MAP: Record<string, string> = {
  brown: 'BR',
  sky: 'SK',
  pink: 'PK',
  orange: 'OR',
  red: 'RD',
  yellow: 'YL',
  green: 'GR',
  indigo: 'IN',
}

const props = defineProps<{
  space: BoardSpace
  propertyState?: PropertyState
  owner?: PlayerState | null
  playersOnSpace: PlayerState[]
  isSelected: boolean
  isActivePlayerHere: boolean
  isHighlighted?: boolean
  hide2DTokens?: boolean
  col: number
  row: number
  side: 'bottom' | 'left' | 'top' | 'right'
}>()

const settings = useSettingsStore()

const emit = defineEmits<{
  select: [number]
}>()

const isCorner = computed(() =>
  props.space.type === 'go' ||
  props.space.type === 'jail' ||
  props.space.type === 'parking' ||
  props.space.type === 'goto_jail',
)

const isHorizontalSide = computed(() => props.side === 'top' || props.side === 'bottom')

const colorBarClass = computed(() => {
  if (!props.space.colorGroup) return ''
  return COLOR_GROUP_META[props.space.colorGroup].bgClass
})

const barContainerClass = computed(() => {
  if (props.side === 'bottom') {
    return 'w-full h-2.5 sm:h-3 shrink-0 flex items-center justify-center gap-0.5 border-b border-light-on-surface/20'
  }
  if (props.side === 'top') {
    return 'order-last w-full h-2.5 sm:h-3 shrink-0 flex items-center justify-center gap-0.5 border-t border-light-on-surface/20'
  }
  if (props.side === 'left') {
    return 'order-last h-full w-2.5 sm:w-3 shrink-0 flex flex-col items-center justify-center gap-0.5 border-l border-light-on-surface/20'
  }
  return 'h-full w-2.5 sm:w-3 shrink-0 flex flex-col items-center justify-center gap-0.5 border-r border-light-on-surface/20'
})
</script>

<template>
  <button
    type="button"
    :style="{ gridColumn: col, gridRow: row }"
    :data-space-id="space.id"
    :aria-label="`${space.name}${space.price ? ` ${formatDH(space.price)}` : ''}`"
    class="relative bg-cream-white text-light-on-surface border border-light-outline-variant/60 flex items-center text-center cursor-pointer transition-transform duration-state-change hover:z-20 hover:scale-[1.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-golden-yellow overflow-hidden"
    :class="[
      isCorner ? 'flex-col justify-center' : isHorizontalSide ? 'flex-col justify-between' : 'flex-row justify-between',
      isSelected ? 'ring-2 ring-golden-yellow z-20' : '',
      isHighlighted ? 'ring-4 ring-golden-yellow bg-[#FEF08A] z-20 scale-[1.03]' : isActivePlayerHere ? 'ring-2 ring-emerald-green bg-[#FFFBEB]' : '',
      settings.highContrastProperties ? 'border-2 border-deep-navy' : '',
      propertyState?.mortgaged ? 'opacity-70 grayscale-[40%]' : '',
    ]"
    @click="emit('select', space.id)"
  >
    <!-- District Color Bar & Buildings -->
    <div v-if="space.colorGroup && !isCorner" :class="[colorBarClass, barContainerClass]">
      <span
        v-if="settings.colorblindBadges"
        class="font-mono text-[6px] font-bold px-0.5 rounded bg-deep-navy/80 text-white leading-none"
      >
        {{ DISTRICT_BADGE_MAP[space.colorGroup] ?? '' }}
      </span>
      <template v-if="propertyState?.hasHotel">
        <span
          class="w-3 h-2 bg-vibrant-red border border-golden-yellow rounded-[2px] shadow-sm"
          title="Hotel"
        />
      </template>
      <template v-else-if="propertyState?.houses">
        <span
          v-for="h in propertyState.houses"
          :key="h"
          class="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-emerald-green border border-cream-white rounded-[2px] shadow-sm"
          title="House"
        />
      </template>
    </div>

    <!-- Space Body -->
    <div class="flex-1 flex flex-col items-center justify-center p-0.5 min-w-0 w-full overflow-hidden">
      <img
        v-if="space.image && space.type !== 'property'"
        :src="space.image"
        :alt="space.shortName"
        :class="isCorner ? 'w-6 h-6 sm:w-8 sm:h-8 rounded-sm object-cover' : 'w-4 h-4 sm:w-5 sm:h-5 rounded-sm object-cover'"
      />
      <ArrowLeft v-else-if="space.type === 'go'" class="w-4 h-4 sm:w-6 sm:h-6 text-emerald-green stroke-[3]" />
      <Car v-else-if="space.type === 'parking'" class="w-4 h-4 sm:w-6 sm:h-6 text-royal-blue" />
      <Gavel v-else-if="space.type === 'goto_jail'" class="w-4 h-4 sm:w-6 sm:h-6 text-vibrant-red" />
      <Train v-else-if="space.type === 'railroad'" class="w-3.5 h-3.5 sm:w-4 sm:h-4 text-deep-navy" />
      <Zap v-else-if="space.id === 12" class="w-3.5 h-3.5 sm:w-4 sm:h-4 text-golden-yellow fill-golden-yellow" />
      <Droplets v-else-if="space.id === 28" class="w-3.5 h-3.5 sm:w-4 sm:h-4 text-royal-blue" />
      <DollarSign v-else-if="space.type === 'tax'" class="w-3.5 h-3.5 sm:w-4 sm:h-4 text-vibrant-red" />

      <span
        class="font-label font-bold leading-tight px-0.5 truncate w-full text-deep-navy"
        :class="isCorner ? 'text-[8px] sm:text-[10px]' : 'text-[7px] sm:text-[8px]'"
      >
        {{ space.shortName }}
      </span>

      <span
        v-if="space.price"
        class="font-mono text-[6px] sm:text-[7px] text-light-on-surface-variant font-bold tabular-nums"
      >
        {{ formatDH(space.price) }}
      </span>
      <span
        v-else-if="space.type === 'go'"
        class="font-mono text-[6px] sm:text-[7px] text-emerald-green font-bold"
      >
        +200 DH
      </span>
      <span
        v-else-if="space.taxAmount"
        class="font-mono text-[6px] sm:text-[7px] text-vibrant-red font-bold"
      >
        -{{ formatDH(space.taxAmount) }}
      </span>
    </div>

    <!-- Owner Dot Indicator -->
    <span
      v-if="owner"
      class="absolute top-0.5 left-0.5 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full border border-cream-white shadow-sm z-10"
      :style="{ backgroundColor: owner.color }"
      :title="`Mchri mn ${owner.name}`"
    />

    <!-- Mortgaged Tag -->
    <span
      v-if="propertyState?.mortgaged"
      class="absolute inset-x-0 bottom-0 bg-vibrant-red/90 text-white text-[6px] font-label font-bold uppercase tracking-wider leading-tight"
    >
      MRHOUN
    </span>

    <!-- Player Tokens occupying this space (up to 8 compact badges in 2D fallback / accessible occupancy markers) -->
    <div
      v-if="playersOnSpace.length > 0"
      class="absolute inset-0 pointer-events-none flex items-center justify-center flex-wrap gap-0.5 p-0.5 z-20"
      :class="hide2DTokens ? 'opacity-0' : ''"
    >
      <CharacterTokenSvg
        v-for="p in playersOnSpace"
        :key="p.id"
        :data-testid="`tile-token-${p.id}`"
        :character-id="p.characterId"
        :token-id="p.tokenId"
        :size="playersOnSpace.length > 4 ? 'sm' : 'sm'"
      />
    </div>
  </button>
</template>
