<script setup lang="ts">
import { BOARD_SPACES, COLOR_GROUP_META } from '~/data/board'
import { CHARACTERS } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import type { AuctionState, GameState } from '~/types/game'
import { formatDH } from '~/utils/currency'
import { Gavel, Timer } from 'lucide-vue-next'

const props = defineProps<{
  gameState: GameState
  auction: AuctionState
  localPlayerId: string | null
}>()

const emit = defineEmits<{
  bid: [amount: number, playerId: string]
  pass: [playerId: string]
  timeout: []
}>()

const now = ref(Date.now())
const timeoutFiredForDeadline = ref<number | null>(null)
let ticker: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  ticker = setInterval(() => {
    now.value = Date.now()
    if (
      now.value >= props.auction.deadlineAt &&
      timeoutFiredForDeadline.value !== props.auction.deadlineAt
    ) {
      timeoutFiredForDeadline.value = props.auction.deadlineAt
      emit('timeout')
    }
  }, 250)
})

onUnmounted(() => {
  if (ticker) clearInterval(ticker)
})

const secondsLeft = computed(() =>
  Math.max(0, Math.ceil((props.auction.deadlineAt - now.value) / 1000)),
)

const space = computed(() => BOARD_SPACES[props.auction.spaceId]!)
const groupMeta = computed(() =>
  space.value.colorGroup ? COLOR_GROUP_META[space.value.colorGroup] : null,
)
const leader = computed(() =>
  props.auction.highestBidderId
    ? props.gameState.players.find((p) => p.id === props.auction.highestBidderId) ?? null
    : null,
)

// In local pass-and-play, allow selecting which human bidder is placing a bid if multiple humans are active
const activeHumanBidders = computed(() =>
  props.gameState.players.filter(
    (p) => !p.bankrupt && !p.isAI && props.auction.activeBidderIds.includes(p.id),
  ),
)

const actingBidderId = computed(() => {
  if (props.gameState.mode === 'local' && activeHumanBidders.value.length > 0) {
    if (selectedLocalBidder.value && props.auction.activeBidderIds.includes(selectedLocalBidder.value)) {
      return selectedLocalBidder.value
    }
    return activeHumanBidders.value[0]!.id
  }
  return props.localPlayerId
})

const selectedLocalBidder = ref<string | null>(null)

const actingPlayer = computed(() =>
  actingBidderId.value
    ? props.gameState.players.find((p) => p.id === actingBidderId.value) ?? null
    : null,
)

const canBid = computed(() => {
  if (!actingPlayer.value) return false
  return props.auction.activeBidderIds.includes(actingPlayer.value.id)
})

const minNextBid = computed(() =>
  props.auction.currentBid === 0 ? 10 : props.auction.currentBid + 10,
)
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/75 backdrop-blur-sm">
    <main class="w-full max-w-4xl rounded-t-xl sm:rounded-xl bg-dark-surface-container/95 backdrop-blur-md border-2 border-golden-yellow p-5 sm:p-6 shadow-2xl flex flex-col gap-5 max-h-[92vh] overflow-y-auto">
      <!-- Header -->
      <header class="flex items-center justify-between gap-4 pb-3 border-b border-dark-outline-variant flex-wrap">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-full bg-golden-yellow text-dark-on-secondary flex items-center justify-center shadow-lg">
            <Gavel class="w-6 h-6" />
          </div>
          <div>
            <span class="font-label text-label-sm text-golden-yellow uppercase block">{{ DARIJA.gameplay.auction }}</span>
            <h2 class="font-headline text-display-lg text-cream-white leading-none">
              Dlala 3la {{ space.name }}
            </h2>
          </div>
        </div>

        <div class="px-4 py-2 rounded-xl bg-light-error text-light-on-error flex items-center gap-2 shadow-lg">
          <Timer class="w-5 h-5" />
          <span class="font-mono text-mono-lg tabular-nums">
            00:{{ String(secondsLeft).padStart(2, '0') }}
          </span>
        </div>
      </header>

      <div class="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <!-- Property Card -->
        <article class="md:col-span-5 rounded-xl bg-cream-white text-light-on-surface border-2 border-golden-yellow p-4 shadow-2xl flex flex-col gap-3">
          <div
            class="rounded-md p-3 text-center"
            :class="groupMeta ? `${groupMeta.bgClass} ${groupMeta.textClass}` : 'bg-deep-navy text-cream-white'"
          >
            <h3 class="font-headline text-headline-md">{{ space.name }}</h3>
            <span class="font-label text-label-sm uppercase">{{ DARIJA.deed.propertyPrice }}: {{ formatDH(space.price ?? 0) }}</span>
          </div>
          <img
            :src="space.image || '/images/city_isometric_center.jpg'"
            :alt="space.name"
            class="w-full h-32 object-cover rounded-md border border-light-outline-variant"
          />
          <div class="flex items-center justify-between text-light-on-surface-variant px-1 text-body-md">
            <span v-if="space.rents">{{ DARIJA.deed.rentBase }}: <strong class="font-mono text-light-on-surface">{{ formatDH(space.rents[0]) }}</strong></span>
            <span v-if="space.rents">Hotel: <strong class="font-mono text-light-on-surface">{{ formatDH(space.rents[5]) }}</strong></span>
            <span v-else>{{ space.description }}</span>
          </div>
        </article>

        <!-- Bid Console -->
        <section class="md:col-span-7 flex flex-col gap-4">
          <div class="rounded-xl bg-dark-surface-container-high border-2 border-golden-yellow p-4 flex items-center justify-between gap-3 flex-wrap shadow-xl">
            <div>
              <span class="font-label text-label-sm text-dark-on-surface-variant uppercase block">
                A3la taman daba
              </span>
              <span class="font-mono text-display-xl text-golden-yellow tabular-nums leading-none">
                {{ formatDH(auction.currentBid) }}
              </span>
            </div>

            <div
              v-if="leader"
              class="flex items-center gap-3 px-4 py-2 rounded-lg bg-dark-surface-container border border-dark-outline-variant"
            >
              <img
                :src="CHARACTERS[leader.characterId].image"
                :alt="leader.name"
                class="w-11 h-11 rounded-md object-cover object-top border-2"
                :style="{ borderColor: leader.color }"
              />
              <div>
                <span class="font-label text-label-sm text-dark-primary block">Mol A3la Taman</span>
                <span class="font-title text-title-md" :style="{ color: leader.color }">{{ leader.name }}</span>
              </div>
            </div>
            <div v-else class="px-4 py-2 rounded-lg bg-dark-surface-container border border-dark-outline-variant">
              <span class="font-label text-label-sm text-dark-on-surface-variant">Bdaya: 10 DH</span>
            </div>
          </div>

          <!-- Bidder Status Row -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div
              v-for="p in gameState.players.filter((pl) => !pl.bankrupt)"
              :key="p.id"
              class="rounded-lg p-2.5 text-center border"
              :class="[
                auction.highestBidderId === p.id
                  ? 'bg-dark-surface-container-high border-2 border-dark-primary'
                  : auction.passedPlayerIds.includes(p.id)
                    ? 'bg-dark-surface-container-low border-dark-outline-variant opacity-60'
                    : 'bg-dark-surface-container-high border-dark-outline-variant',
              ]"
            >
              <span class="font-label text-label-sm block truncate" :style="{ color: p.color }">{{ p.name }}</span>
              <span
                v-if="auction.passedPlayerIds.includes(p.id)"
                class="font-mono text-mono-md text-dark-error"
              >
                {{ DARIJA.gameplay.pass }}
              </span>
              <span
                v-else-if="auction.highestBidderId === p.id"
                class="font-mono text-mono-md text-golden-yellow tabular-nums"
              >
                {{ formatDH(auction.currentBid) }}
              </span>
              <span v-else class="font-mono text-mono-md text-dark-primary">Nachet</span>
            </div>
          </div>

          <!-- Local Pass-and-Play Bidder Selector -->
          <div
            v-if="gameState.mode === 'local' && activeHumanBidders.length > 1"
            class="flex items-center gap-2 flex-wrap"
          >
            <span class="font-label text-label-sm text-dark-on-surface-variant">Zid f taman b smiyet:</span>
            <button
              v-for="hb in activeHumanBidders"
              :key="hb.id"
              type="button"
              class="px-3 py-1 rounded-full font-label text-label-sm border transition-colors"
              :class="
                actingBidderId === hb.id
                  ? 'bg-golden-yellow text-dark-on-secondary border-golden-yellow'
                  : 'bg-dark-surface-container-high text-cream-white border-dark-outline-variant'
              "
              @click="selectedLocalBidder = hb.id"
            >
              {{ hb.name }} ({{ formatDH(hb.cash) }})
            </button>
          </div>

          <!-- Bid Controls -->
          <div v-if="canBid && actingPlayer" class="flex flex-col gap-2 pt-1">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <button
                v-for="inc in [10, 50, 100]"
                :key="inc"
                type="button"
                :disabled="actingPlayer.cash < (auction.currentBid === 0 ? inc : auction.currentBid + inc)"
                class="flex-1 min-w-[80px] h-11 rounded-md font-mono text-mono-lg shadow-lg transition-transform duration-state-change active:translate-y-0.5 disabled:opacity-40"
                :class="
                  inc === 100
                    ? 'bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary'
                    : 'bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary'
                "
                @click="emit('bid', auction.currentBid === 0 ? inc : auction.currentBid + inc, actingPlayer.id)"
              >
                {{ formatDH(inc, { signed: true }) }}
              </button>
              <button
                type="button"
                class="h-11 px-5 rounded-md bg-light-error text-light-on-error border border-dark-error/40 font-label text-label-lg shadow-md"
                @click="emit('pass', actingPlayer.id)"
              >
                {{ DARIJA.gameplay.pass }}
              </button>
            </div>
            <p
              v-if="actingPlayer.cash < minNextBid"
              class="font-label text-label-sm text-dark-error text-center"
            >
              Floussek ({{ formatDH(actingPlayer.cash) }}) 9ell mn a9al taman ({{ formatDH(minNextBid) }}) — clicki Dwez.
            </p>
          </div>
          <div v-else class="text-center font-label text-label-sm text-dark-on-surface-variant py-2">
            {{ auction.passedPlayerIds.includes(localPlayerId ?? '') ? 'Khrjti mn had dlala.' : 'Kantsenaw l3aba yzido f taman...' }}
          </div>
        </section>
      </div>
    </main>
  </div>
</template>
