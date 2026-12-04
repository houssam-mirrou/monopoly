<script setup lang="ts">
import { CHARACTERS } from '~/data/characters'
import type { PlayerState } from '~/types/game'
import { Crown, Lock } from 'lucide-vue-next'

const props = defineProps<{
  players: PlayerState[]
  activePlayerId?: string
  selectedPlayerId: string | null
  localPlayerId: string | null
}>()

const emit = defineEmits<{
  selectPlayer: [playerId: string]
}>()

const hoveredId = ref<string | null>(null)

function clearHover(playerId: string) {
  if (hoveredId.value === playerId) {
    hoveredId.value = null
  }
}

function tooltipAlignClass(idx: number, total: number): string {
  if (idx === 0) return 'left-0'
  if (idx >= total - 1) return 'right-0'
  if (idx === 1 && total >= 6) return 'left-0'
  if (idx === total - 2 && total >= 6) return 'right-0'
  return 'left-1/2 -translate-x-1/2'
}
</script>

<template>
  <div
    class="flex items-center justify-between gap-1 px-1.5 py-1.5 rounded-xl bg-dark-surface-container-low/90 border border-dark-outline-variant/60"
    role="list"
    aria-label="L3aba"
  >
    <div
      v-for="(p, idx) in players"
      :key="p.id"
      role="listitem"
      class="relative flex items-center justify-center"
      @mouseenter="hoveredId = p.id"
      @mouseleave="clearHover(p.id)"
    >
      <button
        type="button"
        :data-testid="`player-hud-${p.id}`"
        :aria-label="`${p.name}${p.id === localPlayerId && !p.isAI ? ' (Nta)' : ''}`"
        :aria-pressed="selectedPlayerId === p.id"
        class="relative rounded-full transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-golden-yellow"
        :class="[
          players.length > 6 ? 'w-8 h-8 xl:w-9 xl:h-9' : 'w-9 h-9 xl:w-10 xl:h-10',
          p.bankrupt ? 'opacity-40 grayscale cursor-pointer' : 'cursor-pointer hover:scale-110',
          activePlayerId === p.id && !p.bankrupt ? 'active-player-glow' : '',
          selectedPlayerId === p.id
            ? 'ring-2 ring-cream-white ring-offset-2 ring-offset-dark-surface-container-low scale-110 z-20'
            : '',
        ]"
        @focus="hoveredId = p.id"
        @blur="clearHover(p.id)"
        @click="emit('selectPlayer', p.id)"
      >
        <img
          :src="CHARACTERS[p.characterId].image"
          :alt="p.name"
          class="w-full h-full rounded-full object-cover object-top border-[2.5px]"
          :style="{ borderColor: p.color }"
        />
        <span class="sr-only">{{ p.name }}</span>

        <!-- Active Turn Indicator (top-right crown badge) -->
        <span
          v-if="activePlayerId === p.id && !p.bankrupt"
          class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-golden-yellow text-dark-on-secondary border border-deep-navy flex items-center justify-center shadow"
          title="Daba nobto"
        >
          <Crown class="w-2.5 h-2.5" />
        </span>

        <!-- Jail Lock Badge (top-left) -->
        <span
          v-else-if="p.inJail && !p.bankrupt"
          class="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-vibrant-red text-white border border-deep-navy flex items-center justify-center shadow"
          title="F l7ebs"
        >
          <Lock class="w-2.5 h-2.5" />
        </span>

        <!-- Connection Status Indicator Dot (bottom-right) -->
        <span
          class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-[1.5px] border-deep-navy shadow-sm"
          :class="
            p.bankrupt
              ? 'bg-dark-outline'
              : p.connected || p.isAI
                ? 'bg-emerald-green'
                : 'bg-vibrant-red animate-pulse'
          "
          :title="p.bankrupt ? 'Flessiti' : p.connected || p.isAI ? 'Mconnecti' : 'T9te3'"
        />
      </button>

      <!-- Hover / Focus Tooltip showing Player Name in their Assigned Color -->
      <Transition
        enter-active-class="transition duration-100 ease-out"
        enter-from-class="opacity-0 translate-y-1 scale-95"
        enter-to-class="opacity-100 translate-y-0 scale-100"
        leave-active-class="transition duration-75 ease-in"
        leave-from-class="opacity-100 translate-y-0 scale-100"
        leave-to-class="opacity-0 translate-y-1 scale-95"
      >
        <div
          v-if="hoveredId === p.id"
          role="tooltip"
          :data-testid="`avatar-tooltip-${p.id}`"
          class="pointer-events-none absolute top-full mt-1.5 z-50 px-2.5 py-1 rounded-lg bg-deep-navy/95 backdrop-blur-md border border-dark-outline-variant shadow-2xl whitespace-nowrap flex items-center gap-1.5"
          :class="tooltipAlignClass(idx, players.length)"
        >
          <span
            class="w-2 h-2 rounded-full shrink-0"
            :style="{ backgroundColor: p.color }"
          />
          <span
            class="font-title text-[12px] leading-none font-semibold"
            :style="{ color: p.color }"
          >
            {{ p.name }}
          </span>
          <span
            v-if="p.id === localPlayerId && !p.isAI"
            class="font-label text-[10px] text-dark-primary"
          >
            (Nta)
          </span>
          <span
            v-else-if="p.isAI"
            class="font-label text-[10px] text-golden-yellow/90"
          >
            BOT
          </span>
        </div>
      </Transition>
    </div>
  </div>
</template>
