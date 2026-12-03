<script setup lang="ts">
import type { PlayerState } from '~/types/game'
import HintIcon from '~/components/ui/HintIcon.vue'
import { Dices, Banknote, KeyRound } from 'lucide-vue-next'

const props = defineProps<{
  player: PlayerState
  canAct: boolean
}>()

const emit = defineEmits<{
  roll: []
  payBail: []
  useCard: []
}>()
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/75 backdrop-blur-sm">
    <main class="w-full max-w-lg rounded-t-xl sm:rounded-xl bg-dark-surface-container/95 border-2 border-light-error p-6 sm:p-8 shadow-2xl flex flex-col gap-6 text-center">
      <header class="flex flex-col items-center gap-3">
        <div class="relative">
          <img
            src="/images/icon_jail.jpg"
            alt="Empire Jail"
            class="w-24 h-24 rounded-xl object-cover border-4 border-light-error shadow-xl"
          />
          <span class="absolute -bottom-2 -right-3 px-3 py-1 rounded-full bg-light-error text-light-on-error font-label text-label-sm shadow-md">
            TURN {{ Math.min(3, player.jailTurns + 1) }} OF 3
          </span>
        </div>
        <div class="flex items-center justify-center gap-1.5">
          <h2 class="font-headline text-display-lg text-cream-white leading-none">
            <span :style="{ color: player.color }">{{ player.name }}</span> in Empire Jail!
          </h2>
          <HintIcon
            title="Jail & Bail Rules"
            text="Roll doubles for a free escape (up to 3 turns), pay $50 bail, or play a Get Out of Jail Free card. On Turn 3 without doubles, $50 bail is charged automatically."
            position="bottom"
          />
        </div>
        <p class="font-body text-body-lg text-dark-on-surface-variant max-w-prose">
          Choose how to get back onto the board this turn. You still collect rent while in Jail.
        </p>
      </header>

      <section v-if="canAct" class="flex flex-col gap-3">
        <button
          type="button"
          class="w-full h-11 px-5 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-lg flex items-center justify-between hover:brightness-110 active:translate-y-0.5"
          @click="emit('roll')"
        >
          <span class="flex items-center gap-2 font-label text-label-lg">
            <Dices class="w-5 h-5" />
            Roll for Doubles
          </span>
          <span class="font-label text-label-sm">FREE</span>
        </button>

        <button
          type="button"
          :disabled="player.cash < 50"
          class="w-full h-11 px-5 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary shadow-md flex items-center justify-between hover:brightness-105 active:translate-y-0.5 disabled:opacity-45"
          @click="emit('payBail')"
        >
          <span class="flex items-center gap-2 font-label text-label-lg">
            <Banknote class="w-5 h-5" />
            Pay Bail Fine
          </span>
          <span class="font-mono text-mono-md tabular-nums">-$50</span>
        </button>

        <button
          type="button"
          :disabled="player.jailFreeCards <= 0"
          class="w-full h-11 px-5 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md flex items-center justify-between hover:bg-dark-surface-bright disabled:opacity-40"
          @click="emit('useCard')"
        >
          <span class="flex items-center gap-2 font-label text-label-lg">
            <KeyRound class="w-5 h-5 text-golden-yellow" />
            Use Get Out of Jail Free Card
          </span>
          <span class="font-mono text-mono-md text-dark-primary tabular-nums">
            {{ player.jailFreeCards }} Owned
          </span>
        </button>
      </section>
      <div v-else class="font-label text-label-sm text-golden-yellow py-2">
        Waiting for {{ player.name }} to decide...
      </div>
    </main>
  </div>
</template>
