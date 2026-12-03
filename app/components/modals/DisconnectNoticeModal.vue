<script setup lang="ts">
import { DARIJA } from '~/data/i18n'
import type { DisconnectedGuestNotice } from '~/stores/multiplayer.store'
import type { LateJoinRequestNotice } from '~/types/networking'
import { WifiOff, Loader2, Bot, Pause, Play, Home, UserPlus, Eye, X } from 'lucide-vue-next'

defineProps<{
  isHost: boolean
  disconnectedGuests: DisconnectedGuestNotice[]
  lateJoinRequests?: LateJoinRequestNotice[]
  gamePaused: boolean
  hostUnavailableReason: string | null
  reconnecting: boolean
}>()

const emit = defineEmits<{
  replaceWithAI: [playerId: string]
  togglePause: [paused: boolean]
  resolveLateJoin: [requestId: string, decision: 'accept' | 'spectate' | 'decline']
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
        {{ reconnecting ? DARIJA.multiplayer.reconnecting : DARIJA.multiplayer.roomUnavailable }}
      </h2>
      <p class="font-body text-body-md text-dark-on-surface-variant">
        {{
          reconnecting
            ? 'Kan3awdo nconnectiw m3a Mol room o nrej3o l7ala dyal l3ba.'
            : hostUnavailableReason
        }}
      </p>
      <button
        type="button"
        class="inline-flex items-center gap-2 h-11 px-6 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant font-label text-label-lg"
        @click="emit('returnHome')"
      >
        <Home class="w-4 h-4" /> {{ DARIJA.nav.returnToMenu }}
      </button>
    </main>
  </div>

  <!-- Host Banner: Guest Disconnection Grace Period + Late Join Approvals -->
  <div
    v-else-if="isHost && (disconnectedGuests.length > 0 || (lateJoinRequests && lateJoinRequests.length > 0))"
    class="fixed top-16 left-1/2 -translate-x-1/2 z-[60] w-[92%] max-w-xl rounded-xl bg-dark-surface-container/95 backdrop-blur-md border-2 border-golden-yellow p-4 shadow-2xl flex flex-col gap-3"
  >
    <template v-if="disconnectedGuests.length > 0">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <div class="flex items-center gap-2">
          <WifiOff class="w-5 h-5 text-vibrant-red shrink-0" />
          <div>
            <p class="font-title text-title-md text-cream-white leading-tight">
              {{ disconnectedGuests.map((g) => g.name).join(', ') }} · {{ DARIJA.multiplayer.friendDisconnected }}
            </p>
            <p class="font-body text-body-md text-dark-on-surface-variant">
              {{ DARIJA.multiplayer.botWillSubstitute }}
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
          <span>{{ gamePaused ? DARIJA.multiplayer.resumeMatch : DARIJA.multiplayer.pauseMatch }}</span>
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
          <Bot class="w-3.5 h-3.5" /> {{ DARIJA.multiplayer.replaceWithBot(g.name) }}
        </button>
      </div>
    </template>

    <template v-if="lateJoinRequests && lateJoinRequests.length > 0">
      <div
        v-for="req in lateJoinRequests"
        :key="req.requestId"
        class="rounded-lg bg-dark-surface-container-low border border-golden-yellow/50 p-3 flex items-center justify-between gap-2 flex-wrap"
      >
        <div>
          <p class="font-title text-title-md text-cream-white">
            {{ DARIJA.multiplayer.wantsToJoin(req.username) }}
          </p>
          <p class="font-body text-body-md text-dark-on-surface-variant">
            {{ DARIJA.multiplayer.acceptJoinPrompt }}
          </p>
        </div>
        <div class="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm"
            @click="emit('resolveLateJoin', req.requestId, 'accept')"
          >
            <UserPlus class="w-3.5 h-3.5" /> {{ DARIJA.trading.accept }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-dark-surface-container-high border border-dark-outline-variant text-cream-white font-label text-label-sm"
            @click="emit('resolveLateJoin', req.requestId, 'spectate')"
          >
            <Eye class="w-3.5 h-3.5 text-dark-tertiary" /> {{ DARIJA.multiplayer.spectate }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-light-error text-light-on-error font-label text-label-sm"
            @click="emit('resolveLateJoin', req.requestId, 'decline')"
          >
            <X class="w-3.5 h-3.5" /> {{ DARIJA.trading.decline }}
          </button>
        </div>
      </div>
    </template>
  </div>
</template>
