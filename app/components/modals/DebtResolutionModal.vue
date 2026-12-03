<script setup lang="ts">
import type { GameState, PendingDebt } from '~/types/game'
import { AlertTriangle, FolderOpen, Skull, CheckCircle } from 'lucide-vue-next'

const props = defineProps<{
  gameState: GameState
  debt: PendingDebt
  canAct: boolean
}>()

const emit = defineEmits<{
  openPortfolio: []
  payDebt: []
  bankrupt: []
}>()

const debtor = computed(() => props.gameState.players.find((p) => p.id === props.debt.debtorId)!)
const creditorName = computed(() => {
  if (props.debt.creditorId === 'bank') return 'Empire Bank'
  return props.gameState.players.find((p) => p.id === props.debt.creditorId)?.name ?? 'Creditor'
})
const hasEnough = computed(() => debtor.value.cash >= props.debt.amount)
</script>

<template>
  <div class="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/75 backdrop-blur-sm">
    <main class="w-full max-w-lg rounded-t-xl sm:rounded-xl bg-dark-surface-container/95 border-2 border-vibrant-red p-6 shadow-2xl flex flex-col gap-5 text-center">
      <header class="flex flex-col items-center gap-2">
        <div class="w-14 h-14 rounded-full bg-light-error text-light-on-error flex items-center justify-center shadow-lg">
          <AlertTriangle class="w-7 h-7" />
        </div>
        <h2 class="font-headline text-display-lg text-cream-white leading-none">
          Debt Resolution Required
        </h2>
        <p class="font-body text-body-md text-dark-on-surface-variant">
          {{ debtor.name }} owes <strong class="text-golden-yellow font-mono">${{ debt.amount }}</strong> to {{ creditorName }} ({{ debt.reason }}).
        </p>
      </header>

      <div class="grid grid-cols-2 gap-3 rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant">
        <div>
          <span class="font-label text-label-sm text-dark-on-surface-variant block">Your Cash</span>
          <span class="font-mono text-mono-lg tabular-nums" :class="hasEnough ? 'text-dark-primary' : 'text-vibrant-red'">
            ${{ debtor.cash.toLocaleString() }}
          </span>
        </div>
        <div>
          <span class="font-label text-label-sm text-dark-on-surface-variant block">Amount Due</span>
          <span class="font-mono text-mono-lg text-golden-yellow tabular-nums">
            ${{ debt.amount.toLocaleString() }}
          </span>
        </div>
      </div>

      <div v-if="canAct" class="flex flex-col gap-3">
        <button
          v-if="hasEnough"
          type="button"
          class="w-full h-11 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary font-label text-label-lg flex items-center justify-center gap-2"
          @click="emit('payDebt')"
        >
          <CheckCircle class="w-5 h-5" /> Pay ${{ debt.amount }} Now
        </button>

        <button
          type="button"
          class="w-full h-11 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary font-label text-label-lg flex items-center justify-center gap-2"
          @click="emit('openPortfolio')"
        >
          <FolderOpen class="w-5 h-5" /> Sell Houses / Mortgage Properties
        </button>

        <button
          type="button"
          class="w-full h-11 rounded-md bg-light-error text-light-on-error border border-dark-error/40 font-label text-label-lg flex items-center justify-center gap-2"
          @click="emit('bankrupt')"
        >
          <Skull class="w-5 h-5" /> Declare Bankruptcy
        </button>
      </div>
      <div v-else class="font-label text-label-sm text-golden-yellow">
        Waiting for {{ debtor.name }} to raise funds...
      </div>
    </main>
  </div>
</template>
