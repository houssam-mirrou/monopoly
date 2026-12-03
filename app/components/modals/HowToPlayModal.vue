<script setup lang="ts">
import { X, BookOpen } from 'lucide-vue-next'

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/75 backdrop-blur-sm">
    <main class="w-full max-w-2xl rounded-t-xl sm:rounded-xl bg-dark-surface-container/95 border-2 border-golden-yellow p-6 shadow-2xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
      <header class="flex items-center justify-between pb-3 border-b border-dark-outline-variant">
        <div class="flex items-center gap-3">
          <BookOpen class="w-7 h-7 text-golden-yellow" />
          <h2 class="font-headline text-display-lg text-golden-yellow leading-none">How to Play Empire City</h2>
        </div>
        <button
          type="button"
          aria-label="Close guide"
          class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high text-cream-white border border-dark-outline-variant"
          @click="emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </header>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-body-md text-dark-on-surface-variant">
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant">
          <h3 class="font-headline text-headline-md text-cream-white mb-1">1. Roll &amp; Acquire</h3>
          <p>Roll two dice to tour the 40-space board. Pass GO to earn +$200. Buy unowned districts—or decline to spark a live auction!</p>
        </div>
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant">
          <h3 class="font-headline text-headline-md text-cream-white mb-1">2. Build Monopolies</h3>
          <p>Own every street in a color district to double base rent and unlock houses and hotels. Buildings must be constructed evenly.</p>
        </div>
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant">
          <h3 class="font-headline text-headline-md text-cream-white mb-1">3. Trade &amp; Leverage</h3>
          <p>Propose deals at the Deal Table using cash, unimproved properties, and Get Out of Jail Free cards. Mortgage properties if cash runs tight.</p>
        </div>
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant">
          <h3 class="font-headline text-headline-md text-cream-white mb-1">4. Online Peer-to-Peer</h3>
          <p>Create a private room with a 6-character code and share the invite link. The host browser coordinates rules and syncs every turn via WebRTC.</p>
        </div>
      </div>

      <footer class="flex justify-end">
        <button
          type="button"
          class="h-11 px-6 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary font-label text-label-lg"
          @click="emit('close')"
        >
          Got It!
        </button>
      </footer>
    </main>
  </div>
</template>
