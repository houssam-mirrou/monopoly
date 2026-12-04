<script setup lang="ts">
import { BOARD_SPACES, COLOR_GROUP_META, DECK_ILLUSTRATIONS, RAILROAD_IDS, UTILITY_IDS } from '~/data/board'
import PropertyDeed from '~/components/properties/PropertyDeed.vue'
import { DARIJA } from '~/data/i18n'
import {
  canBuildHouseOnSpace,
  canMortgageProperty,
  canSellHouseOnSpace,
  canUnmortgageProperty,
  playerOwnsColorGroup,
} from '~/engine/boardEngine'
import type { GameState } from '~/types/game'
import { formatDH } from '~/utils/currency'
import {
  ArrowLeft,
  ArrowLeftRight,
  Building,
  Car,
  Coins,
  Droplets,
  Gavel,
  Home,
  Hotel,
  Lock,
  Train,
  X,
  Zap,
} from 'lucide-vue-next'

const props = defineProps<{
  gameState: GameState
  spaceId: number
  localPlayerId: string | null
  canManage: boolean
  canBuyHere: boolean
  canDeclineHere: boolean
  canTradeWithOwner: boolean
  canGoBack: boolean
}>()

const emit = defineEmits<{
  back: []
  close: []
  selectSpace: [spaceId: number]
  selectPlayer: [playerId: string]
  tradeWith: [playerId: string]
  build: [spaceId: number]
  sell: [spaceId: number]
  mortgage: [spaceId: number]
  unmortgage: [spaceId: number]
  buyHere: [spaceId: number]
  declineHere: [spaceId: number]
}>()

const space = computed(() => BOARD_SPACES[props.spaceId] ?? BOARD_SPACES[0]!)
const deckIllustration = computed(() => {
  const type = space.value.type
  return type === 'chance' || type === 'chest' ? DECK_ILLUSTRATIONS[type] : undefined
})
const propState = computed(() => props.gameState.properties[space.value.id])
const owner = computed(() => {
  const oid = propState.value?.ownerId
  if (!oid) return null
  return props.gameState.players.find((p) => p.id === oid) ?? null
})
const isOwnedByLocal = computed(() => Boolean(owner.value && owner.value.id === props.localPlayerId))
const ownerHasMonopoly = computed(() => {
  if (!owner.value || !space.value.colorGroup) return false
  return playerOwnsColorGroup(props.gameState, owner.value.id, space.value.colorGroup)
})

const activeRentTier = computed(() => {
  if (!owner.value || !propState.value || propState.value.mortgaged) return -1
  if (propState.value.hasHotel) return 5
  return propState.value.houses
})

const groupSiblings = computed(() => {
  if (space.value.colorGroup) {
    return COLOR_GROUP_META[space.value.colorGroup].spaceIds.map((id) => BOARD_SPACES[id]!)
  }
  if (space.value.type === 'railroad') {
    return RAILROAD_IDS.map((id) => BOARD_SPACES[id]!)
  }
  if (space.value.type === 'utility') {
    return UTILITY_IDS.map((id) => BOARD_SPACES[id]!)
  }
  return []
})

const ownerRailroadCount = computed(() => {
  if (!owner.value) return 0
  return RAILROAD_IDS.filter((id) => props.gameState.properties[id]?.ownerId === owner.value!.id).length
})

const ownerUtilityCount = computed(() => {
  if (!owner.value) return 0
  return UTILITY_IDS.filter((id) => props.gameState.properties[id]?.ownerId === owner.value!.id).length
})

const playersHere = computed(() =>
  props.gameState.players.filter((p) => !p.bankrupt && p.position === space.value.id),
)

const buildCheck = computed(() =>
  props.localPlayerId ? canBuildHouseOnSpace(props.gameState, props.localPlayerId, space.value.id) : { allowed: false },
)
const sellCheck = computed(() =>
  props.localPlayerId ? canSellHouseOnSpace(props.gameState, props.localPlayerId, space.value.id) : { allowed: false },
)
const mortgageCheck = computed(() =>
  props.localPlayerId ? canMortgageProperty(props.gameState, props.localPlayerId, space.value.id) : { allowed: false },
)
const unmortgageCheck = computed(() =>
  props.localPlayerId ? canUnmortgageProperty(props.gameState, props.localPlayerId, space.value.id) : { allowed: false },
)

const canBuyHouse = computed(
  () =>
    props.canManage &&
    isOwnedByLocal.value &&
    space.value.type === 'property' &&
    !propState.value?.hasHotel &&
    (propState.value?.houses ?? 0) < 4 &&
    buildCheck.value.allowed,
)
const canBuyHotel = computed(
  () =>
    props.canManage &&
    isOwnedByLocal.value &&
    space.value.type === 'property' &&
    !propState.value?.hasHotel &&
    (propState.value?.houses ?? 0) === 4 &&
    buildCheck.value.allowed,
)
const canSellHouse = computed(
  () =>
    props.canManage &&
    isOwnedByLocal.value &&
    space.value.type === 'property' &&
    !propState.value?.hasHotel &&
    (propState.value?.houses ?? 0) > 0 &&
    sellCheck.value.allowed,
)
const canSellHotel = computed(
  () =>
    props.canManage &&
    isOwnedByLocal.value &&
    space.value.type === 'property' &&
    Boolean(propState.value?.hasHotel) &&
    sellCheck.value.allowed,
)
const canMortgage = computed(
  () =>
    props.canManage &&
    isOwnedByLocal.value &&
    !propState.value?.mortgaged &&
    mortgageCheck.value.allowed,
)
const canUnmortgage = computed(
  () =>
    props.canManage &&
    isOwnedByLocal.value &&
    Boolean(propState.value?.mortgaged) &&
    unmortgageCheck.value.allowed,
)

const rentRows = computed(() => {
  if (!space.value.rents) return []
  return [
    { tier: 0, label: DARIJA.deed.rentBase, value: space.value.rents[0] },
    { tier: 1, label: DARIJA.deed.rent1House, value: space.value.rents[1] },
    { tier: 2, label: DARIJA.deed.rent2Houses, value: space.value.rents[2] },
    { tier: 3, label: DARIJA.deed.rent3Houses, value: space.value.rents[3] },
    { tier: 4, label: DARIJA.deed.rent4Houses, value: space.value.rents[4] },
    { tier: 5, label: DARIJA.deed.rentHotel, value: space.value.rents[5] },
  ]
})

function tileOwnerColor(id: number): string | undefined {
  const oid = props.gameState.properties[id]?.ownerId
  if (!oid) return undefined
  return props.gameState.players.find((p) => p.id === oid)?.color
}
</script>

<template>
  <section
    :data-testid="`property-info-panel-${space.id}`"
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
          {{ space.price ? DARIJA.deed.titleDeed : space.name }}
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

    <!-- Collectible Cream-White Deed Card (Streets / Railroads / Utilities) -->
    <article
      v-if="space.price"
      class="rounded-xl bg-cream-white text-light-on-surface border-2 border-golden-yellow shadow-2xl overflow-hidden flex flex-col"
    >
      <PropertyDeed :space="space" :game-state="gameState">
        <template #owner="{ owner: deedOwner }">
          <button
            v-if="deedOwner"
            type="button"
            class="max-w-full break-words text-left font-bold text-light-primary hover:underline"
            @click="emit('selectPlayer', deedOwner.id)"
          >
            {{ deedOwner.name }}
          </button>
          <div v-else class="font-bold">Bla mol</div>
        </template>
      </PropertyDeed>

      <!-- Card Body -->
      <div class="p-2.5 flex flex-col gap-2">
        <ul v-if="space.type === 'property' && rentRows.length" class="flex flex-col divide-y divide-light-outline-variant/40 text-[12px] rounded-lg bg-light-surface-container-low/80 border border-light-outline-variant/60 px-2.5 py-1">
          <li
            v-for="row in rentRows"
            :key="row.tier"
            class="py-1 flex items-center justify-between"
            :class="activeRentTier === row.tier ? 'text-light-primary font-bold' : 'text-light-on-surface'"
          >
            <span class="font-body text-[11.5px] flex items-center gap-1">
              <span>{{ row.label }}</span>
              <span v-if="row.tier === 0 && ownerHasMonopoly && activeRentTier === 0" class="text-[9px] px-1 rounded bg-light-primary text-white">x2</span>
            </span>
            <span class="font-mono text-[12px] tabular-nums">
              {{
                row.tier === 0 && ownerHasMonopoly
                  ? `${formatDH(row.value)} (${formatDH(row.value * 2)})`
                  : formatDH(row.value)
              }}
            </span>
          </li>
        </ul>

        <!-- Railroad Rent Schedule (no irrelevant house/hotel prices!) -->
        <div v-else-if="space.type === 'railroad'" class="rounded-lg bg-light-surface-container-low/80 border border-light-outline-variant/60 p-2 flex flex-col gap-1">
          <div class="flex items-center gap-1.5 text-deep-navy font-label text-[11px] pb-1 border-b border-light-outline-variant/50">
            <Train class="w-3.5 h-3.5" />
            <span>Lkra 7sab ch7al mn Gare 3ndek</span>
          </div>
          <div
            v-for="count in [1, 2, 3, 4]"
            :key="count"
            class="flex items-center justify-between text-[11.5px] py-0.5"
            :class="owner && ownerRailroadCount === count && !propState?.mortgaged ? 'text-light-primary font-bold' : 'text-light-on-surface'"
          >
            <span>{{ count }} {{ count === 1 ? 'Gare' : 'Gares' }}</span>
            <span class="font-mono tabular-nums">{{ formatDH(25 * Math.pow(2, count - 1)) }}</span>
          </div>
        </div>

        <!-- Utility Rent Schedule (no irrelevant house/hotel prices!) -->
        <div v-else-if="space.type === 'utility'" class="rounded-lg bg-light-surface-container-low/80 border border-light-outline-variant/60 p-2 flex flex-col gap-1">
          <div class="flex items-center gap-1.5 text-deep-navy font-label text-[11px] pb-1 border-b border-light-outline-variant/50">
            <Zap v-if="space.id === 12" class="w-3.5 h-3.5 text-golden-yellow" />
            <Droplets v-else class="w-3.5 h-3.5 text-royal-blue" />
            <span>Lkra 7sab zher li rmiti</span>
          </div>
          <div
            class="flex items-center justify-between text-[11.5px] py-0.5"
            :class="owner && ownerUtilityCount === 1 && !propState?.mortgaged ? 'text-light-primary font-bold' : ''"
          >
            <span>1 Charika</span>
            <span class="font-mono">4 × Zher</span>
          </div>
          <div
            class="flex items-center justify-between text-[11.5px] py-0.5"
            :class="owner && ownerUtilityCount === 2 && !propState?.mortgaged ? 'text-light-primary font-bold' : ''"
          >
            <span>2 Charikat</span>
            <span class="font-mono">10 × Zher</span>
          </div>
        </div>

        <!-- Same Color Group / Sibling Spaces -->
        <div v-if="groupSiblings.length > 1" class="pt-1 border-t border-light-outline-variant/50 flex flex-col gap-1">
          <span class="font-label text-[10px] text-light-on-surface-variant">
            Nefs l-majmou3a ({{ groupSiblings.length }})
          </span>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="sib in groupSiblings"
              :key="sib.id"
              type="button"
              :data-testid="`group-sibling-${sib.id}`"
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-label border transition-all"
              :class="
                sib.id === space.id
                  ? 'bg-deep-navy text-golden-yellow border-deep-navy font-bold'
                  : 'bg-light-surface-container text-light-on-surface border-light-outline-variant hover:border-deep-navy'
              "
              @click="emit('selectSpace', sib.id)"
            >
              <span
                class="w-2 h-2 rounded-full shrink-0"
                :style="{ backgroundColor: tileOwnerColor(sib.id) ?? '#9ca3af' }"
              />
              <span class="truncate max-w-[110px]">{{ sib.shortName }}</span>
            </button>
          </div>
        </div>
      </div>
    </article>

    <!-- Special Space Card (GO, Jail, Free Parking, Go To Jail, Chance, Chest, Tax) -->
    <article
      v-else
      class="rounded-xl bg-dark-surface-container-low/95 border border-golden-yellow/70 overflow-hidden shadow-xl flex flex-col"
    >
      <header class="px-3 py-2 bg-deep-navy border-b border-golden-yellow/30 flex items-center justify-between gap-2"
        :class="space.type === 'chance' ? 'deck-chance deck-surface' :
          space.type === 'chest' ? 'deck-chest deck-surface' : ''">
        <div class="flex items-center gap-2 min-w-0">
          <Car v-if="space.type === 'parking'" class="w-5 h-5 text-royal-blue shrink-0" />
          <Gavel v-else-if="space.type === 'goto_jail'" class="w-5 h-5 text-vibrant-red shrink-0" />
          <Lock v-else-if="space.type === 'jail'" class="w-5 h-5 text-golden-yellow shrink-0" />
          <Coins v-else-if="space.type === 'tax'" class="w-5 h-5 text-vibrant-red shrink-0" />
          <div class="min-w-0">
            <h3 class="font-headline text-headline-md text-cream-white leading-tight truncate">{{ space.name }}</h3>
          </div>
        </div>
        <span
          v-if="space.type === 'go'"
          class="font-mono text-mono-md text-dark-primary tabular-nums shrink-0"
        >
          +200 DH
        </span>
        <span
          v-else-if="space.taxAmount"
          class="font-mono text-mono-md text-dark-error tabular-nums shrink-0"
        >
          -{{ formatDH(space.taxAmount) }}
        </span>
      </header>

      <div v-if="space.image" class="relative h-36 w-full overflow-hidden border-b border-golden-yellow/25 bg-deep-navy">
        <img v-if="!deckIllustration" :src="space.image" alt="" class="absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-md" aria-hidden="true" />
        <img
          :src="deckIllustration ?? space.image"
          :alt="space.name"
          class="relative h-full w-full"
          :class="deckIllustration ? 'object-cover' : 'object-contain'"
        />
      </div>

      <div class="p-3 flex flex-col gap-2">
        <p class="font-body text-body-md text-cream-white/90 leading-snug">
          {{ space.description }}
        </p>

        <div
          v-if="space.type === 'parking' && gameState.rules.freeParkingJackpot"
          class="rounded-lg bg-emerald-green/15 border border-emerald-green/50 px-2.5 py-1.5 flex items-center justify-between"
        >
          <span class="font-label text-[11px] text-dark-primary">Jackpot li majmou3</span>
          <span class="font-mono text-mono-md text-cream-white tabular-nums">{{ formatDH(gameState.freeParkingPot) }}</span>
        </div>

        <div v-if="playersHere.length > 0" class="flex flex-col gap-1 pt-1 border-t border-dark-outline-variant/50">
          <span class="font-label text-[10px] text-dark-on-surface-variant">L3aba li hna daba:</span>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="p in playersHere"
              :key="p.id"
              type="button"
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-deep-navy border border-dark-outline-variant text-[11px] font-label hover:border-golden-yellow"
              :style="{ color: p.color }"
              @click="emit('selectPlayer', p.id)"
            >
              <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: p.color }" />
              {{ p.name }}
            </button>
          </div>
        </div>
      </div>
    </article>

    <!-- Owner Management Actions (when LOCAL player owns this property) -->
    <div
      v-if="space.price && isOwnedByLocal"
      class="rounded-xl bg-dark-surface-container-low/95 border border-dark-outline-variant/80 p-2.5 flex flex-col gap-1.5"
      data-testid="property-owner-actions"
    >
      <div class="flex items-center justify-between text-[10px] text-dark-on-surface-variant">
        <span class="font-label">Idarat l3a9ar</span>
        <span class="font-mono text-dark-primary">{{ gameState.bankHouses }}D · {{ gameState.bankHotels }}H</span>
      </div>

      <div class="grid grid-cols-2 gap-1.5">
        <button
          v-if="space.type === 'property'"
          type="button"
          data-testid="prop-btn-buy-house"
          :disabled="!canBuyHouse"
          class="h-8 px-2 rounded-md bg-light-primary text-light-on-primary border-b-2 border-dark-on-primary font-label text-[11px] inline-flex items-center justify-center gap-1 disabled:opacity-35 disabled:pointer-events-none"
          @click="emit('build', space.id)"
        >
          <Home class="w-3.5 h-3.5" />
          <span>{{ DARIJA.gameplay.buyHouse }}</span>
        </button>

        <button
          v-if="space.type === 'property'"
          type="button"
          data-testid="prop-btn-buy-hotel"
          :disabled="!canBuyHotel"
          class="h-8 px-2 rounded-md bg-golden-yellow text-dark-on-secondary border-b-2 border-light-secondary font-label text-[11px] inline-flex items-center justify-center gap-1 disabled:opacity-35 disabled:pointer-events-none"
          @click="emit('build', space.id)"
        >
          <Hotel class="w-3.5 h-3.5" />
          <span>{{ DARIJA.gameplay.buyHotel }}</span>
        </button>

        <button
          v-if="space.type === 'property'"
          type="button"
          data-testid="prop-btn-sell-house"
          :disabled="!canSellHouse"
          class="h-8 px-2 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant font-label text-[11px] inline-flex items-center justify-center gap-1 disabled:opacity-35 disabled:pointer-events-none"
          @click="emit('sell', space.id)"
        >
          <span>{{ DARIJA.gameplay.sellHouse }}</span>
        </button>

        <button
          v-if="space.type === 'property'"
          type="button"
          data-testid="prop-btn-sell-hotel"
          :disabled="!canSellHotel"
          class="h-8 px-2 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant font-label text-[11px] inline-flex items-center justify-center gap-1 disabled:opacity-35 disabled:pointer-events-none"
          @click="emit('sell', space.id)"
        >
          <span>{{ DARIJA.gameplay.sellHotel }}</span>
        </button>

        <button
          type="button"
          data-testid="prop-btn-mortgage"
          :disabled="!canMortgage"
          class="h-8 px-2 rounded-md bg-light-error/85 text-white border border-dark-error/40 font-label text-[11px] inline-flex items-center justify-center gap-1 disabled:opacity-35 disabled:pointer-events-none"
          @click="emit('mortgage', space.id)"
        >
          <span>{{ DARIJA.gameplay.mortgage }}</span>
        </button>

        <button
          type="button"
          data-testid="prop-btn-unmortgage"
          :disabled="!canUnmortgage"
          class="h-8 px-2 rounded-md bg-emerald-green/85 text-white border border-dark-primary/40 font-label text-[11px] inline-flex items-center justify-center gap-1 disabled:opacity-35 disabled:pointer-events-none"
          @click="emit('unmortgage', space.id)"
        >
          <span>{{ DARIJA.gameplay.unmortgage }}</span>
        </button>
      </div>

      <p
        v-if="!canManage"
        class="font-body text-[10px] text-golden-yellow/90 leading-snug"
      >
        {{ DARIJA.gameplay.turnLockedHint }}
      </p>
      <p
        v-else-if="space.type === 'property' && !propState?.mortgaged && !propState?.hasHotel && !buildCheck.allowed && buildCheck.reason"
        class="font-body text-[10px] text-dark-on-surface-variant leading-snug"
      >
        {{ buildCheck.reason }}
      </p>
    </div>

    <!-- Rival Owner Trade Option -->
    <button
      v-else-if="space.price && owner && !isOwnedByLocal"
      type="button"
      data-testid="prop-btn-trade-owner"
      :disabled="!canTradeWithOwner"
      class="w-full h-9 px-3 rounded-lg bg-golden-yellow text-dark-on-secondary border-b-[3px] border-light-secondary shadow-md hover:brightness-105 active:translate-y-0.5 disabled:opacity-40 disabled:pointer-events-none font-label text-label-sm inline-flex items-center justify-center gap-1.5"
      @click="emit('tradeWith', owner.id)"
    >
      <ArrowLeftRight class="w-4 h-4" />
      <span>Tbdal m3ah ({{ owner.name }})</span>
    </button>

    <!-- Unowned Quick Actions (if current player landed here in PROPERTY_DECISION) -->
    <div
      v-else-if="space.price && !owner && (canBuyHere || canDeclineHere)"
      class="grid grid-cols-2 gap-1.5"
    >
      <button
        v-if="canBuyHere"
        type="button"
        class="h-9 px-2 rounded-lg bg-light-primary text-light-on-primary border-b-[3px] border-dark-on-primary font-label text-[11px] inline-flex items-center justify-center gap-1"
        @click="emit('buyHere', space.id)"
      >
        <Building class="w-3.5 h-3.5" />
        <span>{{ DARIJA.gameplay.buyForPrice(space.price) }}</span>
      </button>
      <button
        v-if="canDeclineHere"
        type="button"
        class="h-9 px-2 rounded-lg bg-dark-surface-container-high text-cream-white border border-dark-outline-variant font-label text-[11px] inline-flex items-center justify-center gap-1"
        @click="emit('declineHere', space.id)"
      >
        <Gavel class="w-3.5 h-3.5 text-golden-yellow" />
        <span>{{ DARIJA.gameplay.auction }}</span>
      </button>
    </div>
  </section>
</template>
