<script setup lang="ts">
import { COLOR_GROUP_META } from '~/data/board'
import { useSettingsStore } from '~/stores/settings.store'
import type { BoardSpace, PlayerState, PropertyState } from '~/types/game'
import { formatDH } from '~/utils/currency'
import CharacterTokenSvg from '~/components/characters/CharacterTokenSvg.vue'
import { Train, Zap, Droplets, Car, ArrowLeft, Gavel, DollarSign, Flag } from 'lucide-vue-next'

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
  hide2DBuildings?: boolean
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

const propertyThumbnail = computed(() => {
  if (!props.space.price || !props.space.image) return undefined
  const filename = props.space.image.split('/').pop()?.replace(/\.[^.]+$/, '.webp')
  return `/images/properties/thumbnails/${filename}`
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
    :style="{
      gridColumn: col,
      gridRow: row,
      boxShadow: owner && !isSelected && !isHighlighted ? `inset 0 0 0 2px ${owner.color}` : undefined,
    }"
    :data-space-id="space.id"
    :data-owned-by="owner?.id ?? ''"
    :aria-label="`${space.name}${space.price ? ` ${formatDH(space.price)}` : ''}`"
    :data-selected="isSelected ? 'true' : 'false'"
    class="relative bg-cream-white text-light-on-surface border border-light-outline-variant/60 flex items-center text-center cursor-pointer transition-all duration-state-change hover:z-[6] hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-golden-yellow overflow-hidden"
    :class="[
      isCorner ? 'flex-col justify-center' : isHorizontalSide ? 'flex-col justify-between' : 'flex-row justify-between',
      isHighlighted
        ? 'ring-4 ring-inset ring-golden-yellow bg-[#FEF08A] z-[8] scale-[1.02]'
        : isSelected
          ? 'ring-[3px] ring-inset ring-golden-yellow bg-[#FEF3C7] shadow-[0_0_18px_rgba(245,196,81,0.7)] z-[7]'
          : isActivePlayerHere
            ? 'ring-2 ring-inset ring-emerald-green bg-[#ECFDF5] z-[5]'
            : 'z-0',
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
          :data-testid="`tile-hotel-${space.id}`"
          class="inline-flex items-center justify-center w-3.5 h-2.5 bg-vibrant-red border border-golden-yellow rounded-[2px] shadow-sm transition-opacity"
          :class="hide2DBuildings ? 'opacity-0 pointer-events-none' : ''"
          title="Hotel"
        >
          <span class="w-1.5 h-1 rounded-t-full bg-golden-yellow" />
        </span>
      </template>
      <template v-else-if="propertyState?.houses">
        <span
          v-for="h in propertyState.houses"
          :key="h"
          :data-testid="`tile-house-${space.id}-${h}`"
          class="w-2 h-2 bg-emerald-green border border-cream-white rounded-t-[3px] rounded-b-[1px] shadow-sm transition-opacity"
          :class="hide2DBuildings ? 'opacity-0 pointer-events-none' : ''"
          title="Dar"
        />
      </template>
    </div>

    <!-- Space Body -->
    <div class="flex-1 flex flex-col items-center justify-center p-0.5 min-w-0 w-full h-full overflow-hidden gap-[1px]">
      <!-- Unique Property / Landmark Illustration -->
      <div
        v-if="space.image && space.price"
        class="w-[84%] rounded-[3px] overflow-hidden border border-deep-navy/20 bg-deep-navy/10 shrink-0 shadow-xs"
        :class="isHorizontalSide ? 'h-[42%] max-h-[38px]' : 'h-[38%] max-h-[24px]'"
      >
        <img
          :src="space.image"
          :srcset="propertyThumbnail"
          :alt="space.shortName"
          class="w-full h-full object-contain bg-deep-navy"
          loading="lazy"
        />
      </div>
      <img
        v-else-if="space.image && space.type !== 'property'"
        :src="space.image"
        :alt="space.shortName"
        class="aspect-square max-w-[82%] rounded-sm object-cover ring-1 ring-inset"
        :class="[
          isCorner ? 'h-[54%] max-h-16' : 'h-[48%] max-h-9',
          space.type === 'chance' ? 'ring-royal-blue/60' :
            space.type === 'chest' ? 'ring-emerald-green/70' : 'ring-light-outline-variant/70',
        ]"
      />
      <ArrowLeft v-else-if="space.type === 'go'" class="w-4 h-4 sm:w-6 sm:h-6 lg:w-7 lg:h-7 text-emerald-green stroke-[3]" />
      <Car v-else-if="space.type === 'parking'" class="w-4 h-4 sm:w-6 sm:h-6 lg:w-7 lg:h-7 text-royal-blue" />
      <Gavel v-else-if="space.type === 'goto_jail'" class="w-4 h-4 sm:w-6 sm:h-6 lg:w-7 lg:h-7 text-vibrant-red" />
      <Train v-else-if="space.type === 'railroad'" class="w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 text-deep-navy" />
      <Zap v-else-if="space.id === 12" class="w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 text-golden-yellow fill-golden-yellow" />
      <Droplets v-else-if="space.id === 28" class="w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 text-royal-blue" />
      <DollarSign v-else-if="space.type === 'tax'" class="w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 text-vibrant-red" />

      <span
        class="font-label font-bold leading-tight px-0.5 truncate w-full text-deep-navy"
        :class="isCorner ? 'text-[clamp(8px,1.15vh,14px)]' : 'text-[clamp(7px,0.95vh,12px)]'"
      >
        {{ space.shortName }}
      </span>

      <span
        v-if="space.price"
        class="font-mono text-[clamp(6px,0.85vh,11px)] text-light-on-surface-variant font-bold tabular-nums"
      >
        {{ formatDH(space.price) }}
      </span>
      <span
        v-else-if="space.type === 'go'"
        class="font-mono text-[clamp(6px,0.85vh,11px)] text-emerald-green font-bold"
      >
        +200 DH
      </span>
      <span
        v-else-if="space.taxAmount"
        class="font-mono text-[clamp(6px,0.85vh,11px)] text-vibrant-red font-bold"
      >
        -{{ formatDH(space.taxAmount) }}
      </span>
    </div>

    <!-- Owner Flag Indicator (distinct from property group color bar) -->
    <span
      v-if="owner"
      :data-testid="`tile-owner-flag-${space.id}`"
      class="absolute z-10 inline-flex items-center justify-center w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-deep-navy/90 border border-cream-white shadow-md"
      :class="side === 'top' ? 'top-0.5 left-0.5' : side === 'left' ? 'bottom-0.5 left-0.5' : 'bottom-0.5 right-0.5'"
      :title="`Mchri mn ${owner.name}`"
    >
      <Flag class="w-2.5 h-2.5" :style="{ color: owner.color, fill: owner.color }" />
    </span>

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
