<script setup lang="ts">
import type { DisconnectedGuestNotice } from '~/stores/multiplayer.store'
import { WifiOff, Loader2, Bot, Pause, Play, Home } from 'lucide-vue-next'

defineProps<{
  isHost: boolean
  disconnectedGuests: DisconnectedGuestNotice[]
  gamePaused: boolean
  hostUnavailableReason: string | null
  reconnecting: boolean
}>()

const emit = defineEmits<{
  replaceWithAI: [playerId: string]
  togglePause: [paused: boolean]
  returnHome: []
}>()
</script>

<template>
  <!-- Guest View: Host Closed / Reconnecting -->
  <div
    v-if="!isHost && (hostUnavailableReason || reconnecting)"
    class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
  >
    <main class="w-full max-w-md rounded-xl bg-dark-surface-container border-2 border-vibrant-red p-6 shadow-2xl flex flex-col items-center text-center gap-4">
      <div class="w-14 h-14 rounded-full bg-light-error/20 border-2 border-vibrant-red flex items-center justify-center">
        <Loader2 v-if="reconnecting" class="w-7 h-7 text-golden-yellow animate-spin" />
        <WifiOff v-else class="w-7 h-7 text-vibrant-red" />
      </div>
      <h2 class="font-headline text-headline-lg text-cream-white">
        {{ reconnecting ? 'Reconnecting to Room...' : 'Room Unavailable' }}
      </h2>
      <p class="font-body text-body-md text-dark-on-surface-variant">
        {{
          reconnecting
            ? 'Restoring WebRTC connection with the room host and syncing authoritative board state.'
            : hostUnavailableReason
        }}
      </p>
      <button
        type="button"
        class="inline-flex items-center gap-2 h-11 px-6 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant font-label text-label-lg"
        @click="emit('returnHome')"
      >
        <Home class="w-4 h-4" /> Return to Main Menu
      </button>
    </main>
  </div>

  <!-- Host Banner: Guest Disconnection Grace Period -->
  <div
    v-else-if="isHost && disconnectedGuests.length > 0"
    class="fixed top-16 left-1/2 -translate-x-1/2 z-[60] w-[92%] max-w-xl rounded-xl bg-dark-surface-container/95 backdrop-blur-md border-2 border-golden-yellow p-4 shadow-2xl flex flex-col gap-3"
  >
    <div class="flex items-center justify-between gap-3 flex-wrap">
      <div class="flex items-center gap-2">
        <WifiOff class="w-5 h-5 text-vibrant-red shrink-0" />
        <div>
          <p class="font-title text-title-md text-cream-white leading-tight">
            {{ disconnectedGuests.map((g) => g.name).join(', ') }} disconnected
          </p>
          <p class="font-body text-body-md text-dark-on-surface-variant">
            Waiting for reconnection, or assign an AI substitute.
          </p>
        </div>
      </div>

      <button
        type="button"
        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-dark-surface-container-high border border-dark-outline-variant font-label text-label-sm text-cream-white"
        @click="emit('togglePause', !gamePaused)"
      >
        <Play v-if="gamePaused" class="w-3.5 h-3.5 text-dark-primary" />
        <Pause v-else class="w-3.5 h-3.5 text-golden-yellow" />
        <span>{{ gamePaused ? 'Resume Match' : 'Pause Match' }}</span>
      </button>
    </div>

    <div class="flex items-center gap-2 flex-wrap">
      <button
        v-for="g in disconnectedGuests"
        :key="g.playerId"
        type="button"
        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-golden-yellow text-dark-on-secondary border-b-2 border-light-secondary font-label text-label-sm"
        @click="emit('replaceWithAI', g.playerId)"
      >
        <Bot class="w-3.5 h-3.5" /> Replace {{ g.name }} with AI
      </button>
    </div>
  </div>
</template>
