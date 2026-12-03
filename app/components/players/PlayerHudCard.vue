<script setup lang="ts">
import { CHARACTERS } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import type { GameState, PlayerState } from '~/types/game'
import { formatDH } from '~/utils/currency'
import CharacterTokenSvg from '~/components/characters/CharacterTokenSvg.vue'
import { Building2, WifiOff, Lock } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    player: PlayerState
    gameState: GameState
    isActiveTurn: boolean
    isLocalPlayer: boolean
    compact?: boolean
  }>(),
  { compact: false },
)

const char = computed(() => CHARACTERS[props.player.characterId])

const ownedStats = computed(() => {
  const owned = Object.values(props.gameState.properties).filter(
    (p) => p.ownerId === props.player.id,
  )
  const houses = owned.reduce((acc, p) => acc + p.houses + (p.hasHotel ? 1 : 0), 0)
  return { count: owned.length, houses }
})
</script>

<template>
  <article
    :data-testid="`player-hud-${player.id}`"
    class="rounded-lg bg-dark-surface-container/95 backdrop-blur-md flex flex-col transition-all duration-200"
    :class="[
      compact ? 'p-2 gap-1' : 'p-3 gap-2',
      player.bankrupt
        ? 'border border-dark-error/40 opacity-55 grayscale'
        : isActiveTurn
          ? 'active-player-glow border-2 border-golden-yellow'
          : 'border border-dark-outline-variant shadow-xl',
    ]"
  >
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <div class="relative shrink-0">
          <img
            :src="char.image"
            :alt="player.name"
            class="rounded-md object-cover object-top border-2"
            :class="compact ? 'w-9 h-9' : 'w-11 h-11'"
            :style="{ borderColor: player.color }"
          />
          <CharacterTokenSvg
            :character-id="player.characterId"
            :token-id="player.tokenId"
            size="sm"
            class="absolute -bottom-1.5 -right-1.5"
          />
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <h2
              class="font-title text-title-md truncate"
              :style="{ color: player.color }"
            >
              {{ player.name }}{{ isLocalPlayer && !player.isAI ? ' (Nta)' : '' }}
            </h2>
            <span
              class="w-2.5 h-2.5 rounded-full shrink-0"
              :style="{ backgroundColor: player.color }"
            />
          </div>

          <div class="flex items-center gap-1.5 flex-wrap">
            <span
              v-if="player.bankrupt"
              class="px-2 py-0.5 rounded-full bg-light-error text-light-on-error font-label text-label-sm"
            >
              {{ DARIJA.gameplay.bankrupt }}
            </span>
            <span
              v-else-if="isActiveTurn"
              class="px-2 py-0.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm"
            >
              {{ isLocalPlayer ? DARIJA.gameplay.yourTurn : 'Daba nobto' }}
            </span>
            <span
              v-else
              class="font-label text-label-sm text-dark-on-surface-variant"
            >
              {{ player.isAI ? `Bot · ${player.aiDifficulty ?? 'normal'}` : 'Kaytsenna' }}
            </span>

            <span
              v-if="player.inJail && !player.bankrupt"
              class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-light-error/80 text-white font-label text-[10px]"
            >
              <Lock class="w-2.5 h-2.5" /> {{ DARIJA.gameplay.jail }}
            </span>

            <span
              v-if="!player.connected && !player.isAI && !player.bankrupt"
              class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-vibrant-red/90 text-white font-label text-[10px]"
            >
              <WifiOff class="w-2.5 h-2.5" /> T9te3
            </span>
          </div>
        </div>
      </div>

      <span
        class="font-mono text-mono-lg tabular-nums shrink-0"
        :class="player.bankrupt ? 'text-dark-error' : isActiveTurn ? 'text-golden-yellow' : 'text-cream-white'"
      >
        {{ formatDH(player.cash) }}
      </span>
    </div>

    <div class="flex items-center justify-between text-dark-on-surface-variant pt-1 border-t border-dark-outline-variant/60">
      <span class="font-label text-label-sm flex items-center gap-1">
        <Building2 class="w-3.5 h-3.5" :style="{ color: player.color }" />
        {{ ownedStats.count }} {{ DARIJA.gameplay.properties }}
        <template v-if="ownedStats.houses > 0">
          · {{ ownedStats.houses }} mbni
        </template>
      </span>
      <span class="font-label text-label-sm" :class="player.isAI ? 'text-golden-yellow' : 'text-dark-primary'">
        {{ player.isAI ? 'BOT' : 'INSSAN' }}
      </span>
    </div>
  </article>
</template>
