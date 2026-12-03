<script setup lang="ts">
import type { PeerConnectionStatus } from '~/types/networking'
import { Wifi, WifiOff, Loader2 } from 'lucide-vue-next'

defineProps<{
  status: PeerConnectionStatus
  latencyMs?: number
  isHost?: boolean
  roomCode?: string
}>()
</script>

<template>
  <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-dark-surface-container/95 backdrop-blur-md border border-dark-outline-variant shadow-md">
    <Loader2
      v-if="status === 'connecting' || status === 'reconnecting'"
      class="w-3.5 h-3.5 text-golden-yellow animate-spin"
    />
    <Wifi
      v-else-if="status === 'connected'"
      class="w-3.5 h-3.5 text-dark-primary"
    />
    <WifiOff
      v-else
      class="w-3.5 h-3.5 text-vibrant-red"
    />

    <span class="font-label text-label-sm text-cream-white uppercase">
      <template v-if="status === 'connected'">
        {{ isHost ? 'Mol room online' : 'Mconnecti' }}
      </template>
      <template v-else-if="status === 'connecting'">Kan-connectiw</template>
      <template v-else-if="status === 'reconnecting'">Kan3awdo nconnectiw</template>
      <template v-else-if="status === 'disconnected'">T9te3 l-itissal</template>
      <template v-else-if="status === 'error'">Mochkil f réseau</template>
      <template v-else>Offline</template>
    </span>

    <span
      v-if="roomCode"
      class="font-mono text-mono-md text-golden-yellow border-l border-dark-outline-variant pl-2"
    >
      {{ roomCode }}
    </span>

    <span
      v-if="status === 'connected' && !isHost && latencyMs"
      class="font-mono text-[11px] text-dark-on-surface-variant tabular-nums"
    >
      {{ latencyMs }}ms
    </span>
  </div>
</template>
