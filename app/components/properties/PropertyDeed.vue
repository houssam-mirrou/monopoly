<script setup lang="ts">
import { COLOR_GROUP_META } from '~/data/board'
import { DARIJA } from '~/data/i18n'
import { calculateRent } from '~/engine/boardEngine'
import type { BoardSpace, GameState } from '~/types/game'
import { formatDH } from '~/utils/currency'

const props = defineProps<{
  space: BoardSpace
  gameState: GameState
  compact?: boolean
}>()

const property = computed(() => props.gameState.properties[props.space.id])
const owner = computed(() => props.gameState.players.find((p) => p.id === property.value?.ownerId))
const group = computed(() => props.space.colorGroup ? COLOR_GROUP_META[props.space.colorGroup] : null)
const groupLabel = computed(() => group.value?.label ?? (props.space.type === 'railroad' ? 'Gares' : 'Charikat'))
const groupClass = computed(() => group.value
  ? [group.value.bgClass, group.value.textClass]
  : props.space.type === 'railroad' ? 'bg-deep-navy text-cream-white' : 'bg-royal-blue text-white')

const buildingStatus = computed(() => {
  if (property.value?.mortgaged) return DARIJA.gameplay.mortgagedTag
  if (props.space.type !== 'property') return 'Bla bina2'
  if (property.value?.hasHotel) return '1 Hotel'
  const houses = property.value?.houses ?? 0
  return houses ? DARIJA.gameplay.housesCount(houses) : 'Bla dyor'
})

const rent = computed(() => {
  if (property.value?.mortgaged) return formatDH(0)
  const dice = props.gameState.lastDice?.total
  if (props.space.type === 'utility') {
    if (!owner.value) return '4 × / 10 × Zher'
    const multiplier = calculateRent(props.gameState, props.space.id, 1)
    return dice
      ? `${formatDH(calculateRent(props.gameState, props.space.id, dice))} (${multiplier} × ${dice})`
      : `${multiplier} × Zher`
  }
  if (owner.value) return formatDH(calculateRent(props.gameState, props.space.id, dice ?? 7))
  return formatDH(props.space.rents?.[0] ?? 25)
})
</script>

<template>
  <div
    class="flex w-full min-w-0 flex-col bg-cream-white text-left text-light-on-surface"
    :data-property-deed="space.id"
  >
    <div
      class="flex items-start justify-between gap-1.5 border-b border-black/15"
      :class="[groupClass, compact ? 'px-2 py-1.5' : 'px-3 py-2.5']"
    >
      <div class="min-w-0">
        <div class="font-label text-[10px] leading-tight">{{ groupLabel }}</div>
        <h3 class="font-headline leading-tight" :class="compact ? 'text-title-md' : 'text-headline-md'">
          {{ space.name }}
        </h3>
      </div>
      <slot name="indicator" />
    </div>

    <div class="relative w-full overflow-hidden border-b border-golden-yellow/40 bg-deep-navy" :class="compact ? 'aspect-[2/1]' : 'aspect-[16/9]'">
      <img
        v-if="space.image"
        :src="space.image"
        :alt="space.name"
        class="h-full w-full object-contain"
        :loading="compact ? 'lazy' : 'eager'"
      />
    </div>

    <div class="grid grid-cols-2 gap-x-2 gap-y-1.5 font-label" :class="compact ? 'p-2 text-[10px]' : 'p-3 text-label-sm'">
      <div class="min-w-0">
        <div class="text-light-on-surface-variant">{{ DARIJA.deed.ownerLabel }}</div>
        <slot name="owner" :owner="owner">
          <div class="flex items-center gap-1 break-words font-bold">
            <span v-if="owner" aria-hidden="true" class="h-2 w-2 shrink-0 rounded-full" :style="{ backgroundColor: owner.color }" />
            <span class="min-w-0">{{ owner?.name ?? 'Bla mol' }}</span>
          </div>
        </slot>
      </div>
      <div>
        <div class="text-light-on-surface-variant">{{ DARIJA.gameplay.price }}</div>
        <div class="font-mono font-bold tabular-nums">{{ formatDH(space.price ?? 0) }}</div>
      </div>
      <div>
        <div class="text-light-on-surface-variant">{{ DARIJA.gameplay.rent }}</div>
        <div class="font-mono font-bold tabular-nums">{{ rent }}</div>
      </div>
      <div>
        <div class="text-light-on-surface-variant">L7ala</div>
        <div class="font-bold" :class="property?.mortgaged ? 'text-light-error' : ''">{{ buildingStatus }}</div>
      </div>
      <div v-if="space.houseCost">
        <div class="text-light-on-surface-variant">{{ DARIJA.deed.housePrice }}</div>
        <div class="font-mono tabular-nums">{{ formatDH(space.houseCost) }}</div>
      </div>
      <div v-if="space.houseCost">
        <div class="text-light-on-surface-variant">{{ DARIJA.deed.hotelPrice }}</div>
        <div class="font-mono tabular-nums">{{ formatDH(space.houseCost) }}</div>
      </div>
      <div v-if="!compact">
        <div class="text-light-on-surface-variant">{{ DARIJA.deed.mortgagePrice }}</div>
        <div class="font-mono tabular-nums">{{ formatDH(space.mortgageValue ?? 0) }}</div>
      </div>
    </div>
  </div>
</template>
