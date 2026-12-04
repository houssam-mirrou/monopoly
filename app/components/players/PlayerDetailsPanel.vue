<script setup lang="ts">
import { BOARD_SPACES, COLOR_GROUP_META } from '~/data/board'
import { CHARACTERS } from '~/data/characters'
import PropertyDeed from '~/components/properties/PropertyDeed.vue'
import { DARIJA } from '~/data/i18n'
import {
  canBuildHouseOnSpace,
  canMortgageProperty,
  canSellHouseOnSpace,
  canUnmortgageProperty,
  playerOwnsColorGroup,
} from '~/engine/boardEngine'
import { calculatePlayerNetWorth, getPlayerProperties } from '~/engine/economyEngine'
import type { GameState, PlayerState, PropertyColor } from '~/types/game'
import { formatDH } from '~/utils/currency'
import CharacterTokenSvg from '~/components/characters/CharacterTokenSvg.vue'
import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  Lock,
  Unlock,
  Wifi,
  WifiOff,
  Bot,
  X,
} from 'lucide-vue-next'

const props = defineProps<{
  gameState: GameState
  player: PlayerState
  isLocalPlayer: boolean
  isActiveTurn: boolean
  canManage: boolean
  canTradeWithPlayer: boolean
  canGoBack: boolean
}>()

const emit = defineEmits<{
  back: []
  close: []
  selectSpace: [spaceId: number]
  tradeWith: [playerId: string]
  build: [spaceId: number]
  sell: [spaceId: number]
  mortgage: [spaceId: number]
  unmortgage: [spaceId: number]
}>()

const char = computed(() => CHARACTERS[props.player.characterId])
const ownedProps = computed(() => getPlayerProperties(props.gameState, props.player.id))
const netWorth = computed(() => calculatePlayerNetWorth(props.gameState, props.player.id))

const stats = computed(() => {
  let houses = 0
  let hotels = 0
  let mortgaged = 0
  for (const p of ownedProps.value) {
    houses += p.houses
    if (p.hasHotel) hotels += 1
    if (p.mortgaged) mortgaged += 1
  }
  return {
    properties: ownedProps.value.length,
    houses,
    hotels,
    mortgaged,
  }
})

const groupedProperties = computed(() => {
  const groups: Array<{
    key: string
    label: string
    hex: string
    isMonopoly: boolean
    items: typeof ownedProps.value
  }> = []

  const colors = Object.keys(COLOR_GROUP_META) as PropertyColor[]
  for (const color of colors) {
    const items = ownedProps.value.filter((p) => BOARD_SPACES[p.spaceId]?.colorGroup === color)
    if (items.length > 0) {
      const meta = COLOR_GROUP_META[color]
      groups.push({
        key: color,
        label: `${meta.label} (${items.length}/${meta.spaceIds.length})`,
        hex: meta.hex,
        isMonopoly: playerOwnsColorGroup(props.gameState, props.player.id, color),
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

const connectionLabel = computed(() => {
  if (props.player.bankrupt) return DARIJA.gameplay.bankrupt
  if (props.player.isAI) return `Bot · ${props.player.aiDifficulty ?? 'normal'}`
  return props.player.connected ? 'Mconnecti' : 'T9te3'
})
</script>

<template>
  <section
    :data-testid="`player-details-panel-${player.id}`"
    class="flex flex-col gap-2.5"
  >
    <!-- Panel Nav Header -->
    <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-dark-outline-variant/60">
      <div class="flex items-center gap-1.5 min-w-0">
        <button
          v-if="canGoBack"
          type="button"
          data-testid="panel-back-btn"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-dark-surface-container-high hover:bg-dark-surface-bright text-cream-white font-label text-[11px] transition-colors"
          @click="emit('back')"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          <span>{{ DARIJA.nav.back }}</span>
        </button>
        <span class="font-label text-label-sm text-dark-on-surface-variant truncate">
          {{ isLocalPlayer ? DARIJA.gameplay.myProperties : 'Ma3loumat l3ab' }}
        </span>
      </div>
      <button
        type="button"
        data-testid="panel-close-btn"
        :aria-label="DARIJA.nav.close"
        class="w-6 h-6 rounded-full bg-dark-surface-container-high hover:bg-dark-surface-bright text-dark-on-surface-variant hover:text-cream-white inline-flex items-center justify-center transition-colors shrink-0"
        @click="emit('close')"
      >
        <X class="w-3.5 h-3.5" />
      </button>
    </div>

    <!-- Identity Hero -->
    <header class="rounded-xl bg-dark-surface-container-low/95 border border-dark-outline-variant/80 p-2.5 flex items-center gap-2.5">
      <div class="relative shrink-0">
        <img
          :src="char.image"
          :alt="player.name"
          class="w-12 h-12 rounded-full object-cover object-top border-2 shadow-md"
          :style="{ borderColor: player.color }"
        />
        <CharacterTokenSvg
          :character-id="player.characterId"
          :token-id="player.tokenId"
          size="sm"
          class="absolute -bottom-1 -right-1"
        />
      </div>

      <div class="min-w-0 flex-1 flex flex-col gap-1">
        <div class="flex items-center gap-1.5 min-w-0">
          <h3
            class="font-headline text-title-lg leading-none truncate"
            :style="{ color: player.color }"
          >
            {{ player.name }}{{ isLocalPlayer && !player.isAI ? ' (Nta)' : '' }}
          </h3>
          <span
            v-if="isActiveTurn && !player.bankrupt"
            class="px-1.5 py-0.5 rounded-full bg-golden-yellow/20 border border-golden-yellow text-golden-yellow font-label text-[9px] shrink-0"
          >
            {{ isLocalPlayer ? DARIJA.gameplay.yourTurn : 'Nobto' }}
          </span>
        </div>

        <div class="flex items-center gap-1.5 flex-wrap">
          <span
            class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-label text-[10px]"
            :class="
              player.bankrupt
                ? 'bg-light-error/25 text-dark-error'
                : player.connected || player.isAI
                  ? 'bg-emerald-green/20 text-dark-primary'
                  : 'bg-vibrant-red/25 text-dark-error'
            "
          >
            <Bot v-if="player.isAI" class="w-2.5 h-2.5" />
            <Wifi v-else-if="player.connected" class="w-2.5 h-2.5" />
            <WifiOff v-else class="w-2.5 h-2.5" />
            {{ connectionLabel }}
          </span>

          <span
            class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-label text-[10px]"
            :class="
              player.inJail
                ? 'bg-vibrant-red/25 text-dark-error border border-vibrant-red/40'
                : 'bg-dark-surface-container-high text-dark-on-surface-variant'
            "
          >
            <Lock v-if="player.inJail" class="w-2.5 h-2.5" />
            <Unlock v-else class="w-2.5 h-2.5" />
            {{ player.inJail ? `${DARIJA.gameplay.jail} (${player.jailTurns}/3)` : 'Bara mn l7ebs' }}
          </span>
        </div>
      </div>
    </header>

    <!-- Financial & Asset Stats -->
    <div class="grid grid-cols-2 gap-1.5">
      <div class="rounded-lg bg-dark-surface-container-low/90 border border-dark-outline-variant/60 px-2.5 py-1.5">
        <span class="font-label text-[10px] text-dark-on-surface-variant block">{{ DARIJA.gameplay.balance }}</span>
        <span class="font-mono text-mono-md text-golden-yellow tabular-nums" data-testid="player-details-cash">
          {{ formatDH(player.cash) }}
        </span>
      </div>
      <div class="rounded-lg bg-dark-surface-container-low/90 border border-dark-outline-variant/60 px-2.5 py-1.5">
        <span class="font-label text-[10px] text-dark-on-surface-variant block">{{ DARIJA.gameplay.netWorth }}</span>
        <span class="font-mono text-mono-md text-cream-white tabular-nums" data-testid="player-details-networth">
          {{ formatDH(netWorth) }}
        </span>
      </div>
      <div class="col-span-2 grid grid-cols-3 gap-1.5">
        <div class="rounded-lg bg-dark-surface-container-low/80 border border-dark-outline-variant/50 px-2 py-1 text-center">
          <span class="font-mono text-mono-md text-cream-white tabular-nums block">{{ stats.properties }}</span>
          <span class="font-label text-[9px] text-dark-on-surface-variant">{{ DARIJA.gameplay.properties }}</span>
        </div>
        <div class="rounded-lg bg-dark-surface-container-low/80 border border-dark-outline-variant/50 px-2 py-1 text-center">
          <span class="font-mono text-mono-md text-dark-primary tabular-nums block">{{ stats.houses }}D · {{ stats.hotels }}H</span>
          <span class="font-label text-[9px] text-dark-on-surface-variant">Dyor & Hotels</span>
        </div>
        <div class="rounded-lg bg-dark-surface-container-low/80 border border-dark-outline-variant/50 px-2 py-1 text-center">
          <span class="font-mono text-mono-md tabular-nums block" :class="stats.mortgaged > 0 ? 'text-dark-error' : 'text-cream-white'">
            {{ stats.mortgaged }}
          </span>
          <span class="font-label text-[9px] text-dark-on-surface-variant">{{ DARIJA.gameplay.mortgagedTag }}</span>
        </div>
      </div>
    </div>

    <!-- Trade CTA when inspecting a rival -->
    <button
      v-if="!isLocalPlayer && !player.bankrupt"
      type="button"
      data-testid="btn-trade-with-player"
      :disabled="!canTradeWithPlayer"
      class="w-full h-9 px-3 rounded-lg bg-golden-yellow text-dark-on-secondary border-b-[3px] border-light-secondary shadow-md hover:brightness-105 active:translate-y-0.5 disabled:opacity-40 disabled:pointer-events-none font-label text-label-sm inline-flex items-center justify-center gap-1.5 transition-all"
      @click="emit('tradeWith', player.id)"
    >
      <ArrowLeftRight class="w-4 h-4" />
      <span>Tbdal m3ah</span>
    </button>

    <!-- Bank Supply Pill when viewing own portfolio -->
    <div
      v-if="isLocalPlayer"
      class="flex items-center justify-between px-2.5 py-1 rounded-lg bg-dark-surface-container-low/80 border border-dark-outline-variant/50 text-[11px]"
    >
      <span class="font-label text-dark-on-surface-variant">{{ DARIJA.gameplay.bankSupply }}</span>
      <span class="font-mono text-dark-primary tabular-nums">
        {{ gameState.bankHouses }} Dyor · {{ gameState.bankHotels }} Hotels
      </span>
    </div>

    <!-- Owned Collectible Property Cards Grouped by Color -->
    <div v-if="groupedProperties.length === 0" class="rounded-lg bg-dark-surface-container-low/70 border border-dark-outline-variant/50 p-4 text-center flex flex-col items-center gap-1">
      <Building2 class="w-6 h-6 text-dark-on-surface-variant" />
      <p class="font-label text-label-sm text-cream-white">{{ DARIJA.gameplay.noPropertiesOwned }}</p>
    </div>

    <div v-else class="flex flex-col gap-2">
      <div
        v-for="group in groupedProperties"
        :key="group.key"
        class="rounded-lg bg-dark-surface-container-low/85 p-2 flex flex-col gap-1.5"
        :class="group.isMonopoly ? 'border border-golden-yellow/80' : 'border border-dark-outline-variant/60'"
      >
        <div class="flex items-center justify-between gap-1.5">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="w-2.5 h-2.5 rounded-full shrink-0 border border-cream-white/70" :style="{ backgroundColor: group.hex }" />
            <span class="font-label text-[11px] text-cream-white truncate">{{ group.label }}</span>
          </div>
          <span
            v-if="group.isMonopoly"
            class="px-1.5 py-0.5 rounded-full bg-light-primary text-light-on-primary font-label text-[9px] shrink-0"
          >
            KRA x2
          </span>
        </div>

        <div class="grid grid-cols-1 gap-1.5">
          <div
            v-for="prop in group.items"
            :key="prop.spaceId"
            :data-testid="`player-prop-card-${prop.spaceId}`"
            class="rounded-md overflow-hidden transition-all"
            :class="
              prop.mortgaged
                ? 'bg-dark-surface-container-high/90 border border-dashed border-dark-error/70 text-cream-white'
                : 'bg-cream-white text-light-on-surface border border-light-outline-variant/70 shadow-sm'
            "
          >
            <button
              type="button"
              class="w-full text-left hover:brightness-95 transition-all"
              @click="emit('selectSpace', prop.spaceId)"
            >
              <PropertyDeed :space="BOARD_SPACES[prop.spaceId]!" :game-state="gameState" compact />
            </button>

            <!-- Inline Management Actions when inspecting OWN avatar -->
            <div
              v-if="isLocalPlayer && canManage"
              class="px-2 pb-1.5 pt-1 border-t border-black/10 flex items-center gap-1 flex-wrap bg-black/5"
            >
              <template v-if="prop.mortgaged">
                <button
                  type="button"
                  :disabled="!canUnmortgageProperty(gameState, player.id, prop.spaceId).allowed"
                  class="flex-1 h-7 px-2 rounded bg-golden-yellow text-dark-on-secondary font-label text-[10px] disabled:opacity-40"
                  @click.stop="emit('unmortgage', prop.spaceId)"
                >
                  {{ DARIJA.gameplay.unmortgage }}
                </button>
              </template>
              <template v-else>
                <button
                  v-if="BOARD_SPACES[prop.spaceId]?.type === 'property' && !prop.hasHotel"
                  type="button"
                  :disabled="!canBuildHouseOnSpace(gameState, player.id, prop.spaceId).allowed"
                  class="flex-1 h-7 px-2 rounded bg-light-primary text-light-on-primary font-label text-[10px] disabled:opacity-35"
                  @click.stop="emit('build', prop.spaceId)"
                >
                  {{ prop.houses === 4 ? DARIJA.gameplay.buyHotel : DARIJA.gameplay.buyHouse }}
                </button>
                <button
                  v-if="prop.houses > 0 || prop.hasHotel"
                  type="button"
                  :disabled="!canSellHouseOnSpace(gameState, player.id, prop.spaceId).allowed"
                  class="flex-1 h-7 px-2 rounded bg-dark-surface-container-high text-cream-white font-label text-[10px] disabled:opacity-35"
                  @click.stop="emit('sell', prop.spaceId)"
                >
                  {{ prop.hasHotel ? DARIJA.gameplay.sellHotel : DARIJA.gameplay.sellHouse }}
                </button>
                <button
                  v-else
                  type="button"
                  :disabled="!canMortgageProperty(gameState, player.id, prop.spaceId).allowed"
                  class="flex-1 h-7 px-2 rounded bg-dark-surface-container-high text-cream-white font-label text-[10px] disabled:opacity-35"
                  @click.stop="emit('mortgage', prop.spaceId)"
                >
                  {{ DARIJA.gameplay.mortgage }}
                </button>
              </template>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
