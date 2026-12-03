<script setup lang="ts">
import { BOARD_SPACES, COLOR_GROUP_META } from '~/data/board'
import { DARIJA } from '~/data/i18n'
import {
  calculateRent,
  canBuildHouseOnSpace,
  canMortgageProperty,
  canSellHouseOnSpace,
  canUnmortgageProperty,
  playerOwnsColorGroup,
} from '~/engine/boardEngine'
import { calculatePlayerNetWorth, getPlayerProperties } from '~/engine/economyEngine'
import type { GameState, PropertyColor } from '~/types/game'
import { formatDH } from '~/utils/currency'
import { X, Home, Building2 } from 'lucide-vue-next'

const props = defineProps<{
  gameState: GameState
  playerId: string
  canManage: boolean
}>()

const emit = defineEmits<{
  close: []
  build: [spaceId: number]
  sell: [spaceId: number]
  mortgage: [spaceId: number]
  unmortgage: [spaceId: number]
}>()

const player = computed(() => props.gameState.players.find((p) => p.id === props.playerId)!)
const ownedProps = computed(() => getPlayerProperties(props.gameState, props.playerId))

const groupedProperties = computed(() => {
  const groups: Array<{
    key: string
    label: string
    hex: string
    isMonopoly: boolean
    houseCost?: number
    items: typeof ownedProps.value
  }> = []

  const colors = Object.keys(COLOR_GROUP_META) as PropertyColor[]
  for (const color of colors) {
    const items = ownedProps.value.filter((p) => BOARD_SPACES[p.spaceId]?.colorGroup === color)
    if (items.length > 0) {
      const meta = COLOR_GROUP_META[color]
      const sampleSpace = BOARD_SPACES[items[0]!.spaceId]!
      groups.push({
        key: color,
        label: `${meta.label} (${items.length}/${meta.spaceIds.length})`,
        hex: meta.hex,
        isMonopoly: playerOwnsColorGroup(props.gameState, props.playerId, color),
        houseCost: sampleSpace.houseCost,
        items,
      })
    }
  }

  const transit = ownedProps.value.filter((p) => {
    const t = BOARD_SPACES[p.spaceId]?.type
    return t === 'railroad' || t === 'utility'
  })
  if (transit.length > 0) {
    groups.push({
      key: 'transit',
      label: `Gares & Charikat (${transit.length})`,
      hex: '#3B82F6',
      isMonopoly: false,
      items: transit,
    })
  }

  return groups
})

const netWorth = computed(() => calculatePlayerNetWorth(props.gameState, props.playerId))
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/75 backdrop-blur-sm">
    <div class="w-full max-w-5xl rounded-t-xl sm:rounded-xl bg-dark-surface-container/95 backdrop-blur-md border-2 border-dark-outline-variant p-5 sm:p-6 shadow-2xl flex flex-col gap-5 max-h-[92vh] overflow-y-auto">
      <!-- Header & Summary -->
      <header class="flex items-center justify-between gap-4 flex-wrap pb-3 border-b border-dark-outline-variant">
        <div class="flex items-center gap-3">
          <button
            type="button"
            :aria-label="DARIJA.nav.close"
            class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high text-cream-white border border-dark-outline-variant hover:text-golden-yellow"
            @click="emit('close')"
          >
            <X class="w-5 h-5" />
          </button>
          <div>
            <h2 class="font-headline text-display-lg text-golden-yellow leading-none">
              {{ DARIJA.gameplay.myProperties }} · <span :style="{ color: player.color }">{{ player.name }}</span>
            </h2>
            <p class="font-body text-body-md text-dark-on-surface-variant">
              Bni dyor b ttasawi, bi3 l-bina2, wla rhen l3a9arat dyalek
            </p>
          </div>
        </div>

        <div class="flex items-center gap-3 flex-wrap">
          <div class="px-3.5 py-2 rounded-lg bg-dark-surface-container-low border border-dark-outline-variant">
            <span class="font-label text-label-sm text-dark-on-surface-variant block">{{ DARIJA.gameplay.netWorth }}</span>
            <span class="font-mono text-mono-lg text-golden-yellow tabular-nums">{{ formatDH(netWorth) }}</span>
          </div>
          <div class="px-3.5 py-2 rounded-lg bg-dark-surface-container-low border border-dark-outline-variant">
            <span class="font-label text-label-sm text-dark-on-surface-variant block">{{ DARIJA.gameplay.availableCash }}</span>
            <span class="font-mono text-mono-lg text-cream-white tabular-nums">{{ formatDH(player.cash) }}</span>
          </div>
          <div class="px-3.5 py-2 rounded-lg bg-dark-surface-container-low border border-dark-outline-variant">
            <span class="font-label text-label-sm text-dark-on-surface-variant block">{{ DARIJA.gameplay.bankSupply }}</span>
            <span class="font-mono text-mono-md text-dark-primary tabular-nums">
              {{ gameState.bankHouses }}D · {{ gameState.bankHotels }}H
            </span>
          </div>
        </div>
      </header>

      <!-- Empty State -->
      <div
        v-if="groupedProperties.length === 0"
        class="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-10 text-center flex flex-col items-center gap-2"
      >
        <Building2 class="w-10 h-10 text-dark-on-surface-variant" />
        <p class="font-title text-title-md text-cream-white">{{ DARIJA.gameplay.noPropertiesOwned }}</p>
        <p class="font-body text-body-md text-dark-on-surface-variant">
          {{ DARIJA.gameplay.noPropertiesHint }}
        </p>
      </div>

      <!-- Groups -->
      <div v-else class="flex flex-col gap-4">
        <section
          v-for="group in groupedProperties"
          :key="group.key"
          class="rounded-xl bg-dark-surface-container-low p-4 shadow-xl flex flex-col gap-3"
          :class="group.isMonopoly ? 'border-2 border-golden-yellow' : 'border border-dark-outline-variant'"
        >
          <header class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2.5">
              <span class="w-4 h-4 rounded-full border border-cream-white" :style="{ backgroundColor: group.hex }" />
              <h3 class="font-headline text-headline-md text-cream-white">{{ group.label }}</h3>
              <span
                v-if="group.isMonopoly"
                class="px-2.5 py-0.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm"
              >
                {{ DARIJA.gameplay.monopolyBadge }}
              </span>
            </div>
            <span v-if="group.houseCost" class="font-label text-label-sm text-golden-yellow">
              {{ DARIJA.deed.housePrice }}: {{ formatDH(group.houseCost) }}
            </span>
          </header>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <article
              v-for="prop in group.items"
              :key="prop.spaceId"
              class="rounded-lg p-3.5 shadow-lg flex flex-col gap-2.5"
              :class="
                prop.mortgaged
                  ? 'bg-dark-surface-container-high text-cream-white border-2 border-dashed border-dark-error/70'
                  : 'bg-cream-white text-light-on-surface border border-light-outline-variant'
              "
            >
              <div
                class="rounded-md px-3 py-1.5 flex items-center justify-between"
                :class="
                  prop.mortgaged
                    ? 'bg-dark-surface-container-lowest text-cream-white'
                    : BOARD_SPACES[prop.spaceId]?.colorGroup
                      ? `${COLOR_GROUP_META[BOARD_SPACES[prop.spaceId]!.colorGroup!].bgClass} ${COLOR_GROUP_META[BOARD_SPACES[prop.spaceId]!.colorGroup!].textClass}`
                      : 'bg-deep-navy text-cream-white'
                "
              >
                <h4 class="font-headline text-title-lg truncate">
                  {{ BOARD_SPACES[prop.spaceId]?.name }}
                </h4>
                <span
                  v-if="prop.mortgaged"
                  class="px-2 py-0.5 rounded-full bg-light-error text-light-on-error font-label text-label-sm"
                >
                  {{ DARIJA.gameplay.mortgagedTag }}
                </span>
                <span v-else class="font-mono text-mono-md tabular-nums">
                  {{ formatDH(BOARD_SPACES[prop.spaceId]?.price ?? 0) }}
                </span>
              </div>

              <div class="flex items-center justify-between text-body-md">
                <span :class="prop.mortgaged ? 'text-dark-on-surface-variant' : 'text-light-on-surface-variant'">
                  <template v-if="prop.mortgaged">Ma kaynch kra daba</template>
                  <template v-else>
                    {{ DARIJA.gameplay.rent }}: <strong class="font-mono text-light-on-surface">{{ formatDH(calculateRent(gameState, prop.spaceId, 7)) }}</strong>
                  </template>
                </span>
                <span v-if="!prop.mortgaged && BOARD_SPACES[prop.spaceId]?.type === 'property'" class="font-label text-label-sm text-light-primary">
                  {{ prop.hasHotel ? '1 Hotel' : DARIJA.gameplay.housesCount(prop.houses) }}
                </span>
              </div>

              <div v-if="canManage" class="flex flex-col gap-1.5 pt-1">
                <div class="grid grid-cols-2 gap-2">
                  <template v-if="prop.mortgaged">
                    <button
                      type="button"
                      :disabled="!canUnmortgageProperty(gameState, playerId, prop.spaceId).allowed"
                      class="col-span-2 h-10 px-3 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary font-label text-label-sm disabled:opacity-45"
                      @click="emit('unmortgage', prop.spaceId)"
                    >
                      {{ DARIJA.gameplay.unmortgage }} ({{ formatDH(-(canUnmortgageProperty(gameState, playerId, prop.spaceId).cost ?? Math.ceil((BOARD_SPACES[prop.spaceId]?.mortgageValue ?? 0) * 1.1)), { signed: true }) }})
                    </button>
                  </template>
                  <template v-else>
                    <button
                      v-if="BOARD_SPACES[prop.spaceId]?.type === 'property'"
                      type="button"
                      :disabled="!canBuildHouseOnSpace(gameState, playerId, prop.spaceId).allowed"
                      class="h-10 px-2 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary font-label text-label-sm flex items-center justify-center gap-1 disabled:opacity-40"
                      @click="emit('build', prop.spaceId)"
                    >
                      <Home class="w-3.5 h-3.5" />
                      <span>{{ prop.houses === 4 ? DARIJA.gameplay.buyHotel : DARIJA.gameplay.buyHouse }} ({{ formatDH(BOARD_SPACES[prop.spaceId]?.houseCost ?? 0) }})</span>
                    </button>

                    <button
                      v-if="prop.houses > 0 || prop.hasHotel"
                      type="button"
                      :disabled="!canSellHouseOnSpace(gameState, playerId, prop.spaceId).allowed"
                      class="h-10 px-2 rounded-md bg-light-surface-container text-light-on-surface border border-light-outline-variant font-label text-label-sm disabled:opacity-40"
                      @click="emit('sell', prop.spaceId)"
                    >
                      {{ prop.hasHotel ? DARIJA.gameplay.sellHotel : DARIJA.gameplay.sellHouse }} {{ formatDH(Math.floor((BOARD_SPACES[prop.spaceId]?.houseCost ?? 0) / 2), { signed: true }) }}
                    </button>

                    <button
                      v-else
                      type="button"
                      :disabled="!canMortgageProperty(gameState, playerId, prop.spaceId).allowed"
                      :class="BOARD_SPACES[prop.spaceId]?.type !== 'property' ? 'col-span-2' : ''"
                      class="h-10 px-2 rounded-md bg-light-surface-container text-light-on-surface border border-light-outline-variant font-label text-label-sm disabled:opacity-40"
                      @click="emit('mortgage', prop.spaceId)"
                    >
                      {{ DARIJA.gameplay.mortgage }} {{ formatDH(BOARD_SPACES[prop.spaceId]?.mortgageValue ?? 0, { signed: true }) }}
                    </button>
                  </template>
                </div>
                <p
                  v-if="!prop.mortgaged && BOARD_SPACES[prop.spaceId]?.type === 'property' && !prop.hasHotel && !canBuildHouseOnSpace(gameState, playerId, prop.spaceId).allowed"
                  class="font-body text-[11px] text-light-error leading-snug"
                >
                  {{ canBuildHouseOnSpace(gameState, playerId, prop.spaceId).reason }}
                </p>
                <p
                  v-else-if="!prop.mortgaged && BOARD_SPACES[prop.spaceId]?.type === 'property' && !prop.hasHotel && prop.houses < 4"
                  class="font-body text-[10px] text-light-on-surface-variant leading-snug"
                >
                  {{ DARIJA.constructionErrors.needFourHousesForHotel }}
                </p>
              </div>
            </article>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
