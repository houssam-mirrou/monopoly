<script setup lang="ts">
import { BOARD_SPACES, COLOR_GROUP_META } from '~/data/board'
import { CHARACTERS } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import type { PlayerState } from '~/types/game'
import { formatDH } from '~/utils/currency'
import HintIcon from '~/components/ui/HintIcon.vue'
import { Gavel, Building, Info } from 'lucide-vue-next'

const props = defineProps<{
  spaceId: number
  player: PlayerState
  canAct: boolean
  auctionEnabled: boolean
}>()

const emit = defineEmits<{
  buy: []
  auction: []
}>()

const space = computed(() => BOARD_SPACES[props.spaceId]!)
const char = computed(() => CHARACTERS[props.player.characterId])
const groupMeta = computed(() =>
  space.value.colorGroup ? COLOR_GROUP_META[space.value.colorGroup] : null,
)
const canAfford = computed(() => props.player.cash >= (space.value.price ?? 0))
const cashAfter = computed(() => props.player.cash - (space.value.price ?? 0))
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/75 backdrop-blur-sm">
    <main class="w-full max-w-2xl rounded-t-xl sm:rounded-xl bg-dark-surface-container/95 backdrop-blur-md border-2 border-golden-yellow p-5 sm:p-6 shadow-2xl flex flex-col gap-5 max-h-[92vh] overflow-y-auto">
      <header class="flex items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-3">
          <img
            :src="char.image"
            :alt="player.name"
            class="w-11 h-11 rounded-md object-cover object-top border-2"
            :style="{ borderColor: player.color }"
          />
          <div>
            <span class="font-label text-label-sm text-dark-primary uppercase block">
              {{ DARIJA.gameplay.available }}
            </span>
            <h2 class="font-headline text-headline-md text-cream-white leading-none">
              {{ player.name }} w9ef f {{ space.name }}
            </h2>
          </div>
        </div>
        <div class="px-4 py-1.5 rounded-full bg-dark-surface-container-high border border-dark-outline-variant flex items-center gap-2">
          <span class="font-label text-label-sm text-dark-on-surface-variant">{{ DARIJA.gameplay.balance }}:</span>
          <span class="font-mono text-mono-lg text-golden-yellow tabular-nums">
            {{ formatDH(player.cash) }}
          </span>
        </div>
      </header>

      <!-- Cream-White Collectible Title Deed -->
      <article class="rounded-xl bg-cream-white text-light-on-surface border-2 border-golden-yellow p-4 shadow-2xl grid grid-cols-1 sm:grid-cols-12 gap-4">
        <div class="sm:col-span-6 flex flex-col gap-3">
          <div
            class="rounded-lg p-3 text-center shadow-md"
            :class="groupMeta ? `${groupMeta.bgClass} ${groupMeta.textClass}` : 'bg-deep-navy text-cream-white'"
          >
            <span class="font-label text-label-sm uppercase tracking-wider block">
              {{ groupMeta ? `${DARIJA.deed.titleDeed} · ${groupMeta.label}` : space.type.toUpperCase() }}
            </span>
            <h3 class="font-headline text-headline-lg leading-tight">{{ space.name }}</h3>
          </div>

          <div class="relative rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-container-low aspect-[16/10] flex items-center justify-center">
            <img
              :src="space.image || '/images/city_isometric_center.jpg'"
              :alt="space.name"
              class="w-full h-full object-cover"
            />
            <span class="absolute bottom-2 right-2 px-2.5 py-1 rounded-full bg-deep-navy/90 text-golden-yellow font-mono text-mono-md tabular-nums">
              {{ formatDH(space.price ?? 0) }}
            </span>
          </div>

          <div class="flex items-center justify-between px-3 py-2 rounded-md bg-light-surface-container text-light-on-surface">
            <span class="font-label text-label-sm">{{ DARIJA.deed.mortgagePrice }}</span>
            <span class="font-mono text-mono-md tabular-nums">{{ formatDH(space.mortgageValue ?? 0) }}</span>
          </div>
        </div>

        <div class="sm:col-span-6 flex flex-col justify-between gap-2 bg-light-surface-container-low rounded-lg p-3.5 border border-light-outline-variant">
          <div class="flex items-center justify-between pb-2 border-b border-light-outline-variant">
            <div class="flex items-center gap-1.5">
              <span class="font-title text-title-md text-light-on-surface">{{ DARIJA.gameplay.rent }}</span>
              <HintIcon
                :title="DARIJA.gameplay.properties"
                text="Jme3 ga3 l3a9arat dyal nefs loun bach ytdoubl lkra o tbni dyor o hotels."
              />
            </div>
            <span v-if="space.rents" class="font-label text-label-sm text-light-primary">{{ DARIJA.deed.monopolyBonus }}</span>
          </div>

          <ul v-if="space.rents" class="flex flex-col gap-1.5 text-light-on-surface">
            <li class="flex items-center justify-between">
              <span class="font-body text-body-md">{{ DARIJA.deed.rentBase }}</span>
              <span class="font-mono text-mono-md tabular-nums">{{ formatDH(space.rents[0]) }}</span>
            </li>
            <li class="flex items-center justify-between">
              <span class="font-body text-body-md">{{ DARIJA.deed.rent1House }}</span>
              <span class="font-mono text-mono-md tabular-nums">{{ formatDH(space.rents[1]) }}</span>
            </li>
            <li class="flex items-center justify-between">
              <span class="font-body text-body-md">{{ DARIJA.deed.rent2Houses }}</span>
              <span class="font-mono text-mono-md tabular-nums">{{ formatDH(space.rents[2]) }}</span>
            </li>
            <li class="flex items-center justify-between">
              <span class="font-body text-body-md">{{ DARIJA.deed.rent3Houses }}</span>
              <span class="font-mono text-mono-md tabular-nums">{{ formatDH(space.rents[3]) }}</span>
            </li>
            <li class="flex items-center justify-between">
              <span class="font-body text-body-md">{{ DARIJA.deed.rent4Houses }}</span>
              <span class="font-mono text-mono-md tabular-nums">{{ formatDH(space.rents[4]) }}</span>
            </li>
            <li class="flex items-center justify-between pt-1.5 border-t border-light-outline-variant text-light-error">
              <span class="font-title text-title-md">{{ DARIJA.deed.rentHotel }}</span>
              <span class="font-mono text-mono-lg tabular-nums">{{ formatDH(space.rents[5]) }}</span>
            </li>
          </ul>

          <div v-else class="py-4 text-body-md text-light-on-surface-variant">
            {{ space.description }}
          </div>

          <div
            v-if="space.houseCost"
            class="flex items-center justify-between pt-2 border-t border-light-outline-variant text-light-on-surface-variant"
          >
            <span class="font-label text-label-sm">{{ DARIJA.deed.housePrice }} / {{ DARIJA.deed.hotelPrice }}</span>
            <span class="font-mono text-mono-md text-light-on-surface tabular-nums">
              {{ formatDH(space.houseCost) }}
            </span>
          </div>
        </div>
      </article>

      <footer class="flex items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-2 text-dark-on-surface-variant">
          <Info class="w-4 h-4 text-golden-yellow shrink-0" />
          <span v-if="canAfford" class="font-body text-body-md">
            {{ DARIJA.gameplay.afterPurchase }}: <strong class="font-mono text-mono-md text-cream-white">{{ formatDH(cashAfter) }}</strong>
          </span>
          <span v-else class="font-body text-body-md text-dark-error">
            {{ DARIJA.gameplay.insufficientFunds }}
          </span>
        </div>

        <div v-if="canAct" class="flex items-center gap-3 shrink-0 ml-auto">
          <button
            type="button"
            class="inline-flex items-center gap-2 h-11 px-5 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary shadow-md transition-transform duration-state-change hover:brightness-105 active:translate-y-0.5 active:border-b-0 font-label text-label-lg"
            @click="emit('auction')"
          >
            <Gavel class="w-4 h-4" />
            <span>{{ auctionEnabled ? DARIJA.gameplay.startAuction : DARIJA.gameplay.pass }}</span>
          </button>

          <button
            type="button"
            :disabled="!canAfford"
            class="inline-flex items-center gap-2 h-11 px-6 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-xl transition-transform duration-state-change hover:brightness-110 active:translate-y-0.5 active:border-b-0 disabled:opacity-45 disabled:pointer-events-none font-label text-label-lg"
            @click="emit('buy')"
          >
            <Building class="w-4 h-4" />
            <span>{{ DARIJA.gameplay.buyForPrice(space.price ?? 0) }}</span>
          </button>
        </div>
        <div v-else class="font-label text-label-sm text-golden-yellow ml-auto">
          Kantsenaw {{ player.name }} ykhtar...
        </div>
      </footer>
    </main>
  </div>
</template>
