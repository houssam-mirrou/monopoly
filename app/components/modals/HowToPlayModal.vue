<script setup lang="ts">
import { DARIJA } from '~/data/i18n'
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
          <h2 class="font-headline text-display-lg text-golden-yellow leading-none">{{ DARIJA.nav.howToPlay }}</h2>
        </div>
        <button
          type="button"
          :aria-label="DARIJA.nav.close"
          class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high text-cream-white border border-dark-outline-variant"
          @click="emit('close')"
        >
          <X class="w-5 h-5" />
        </button>
      </header>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-body-md text-dark-on-surface-variant">
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant">
          <h3 class="font-headline text-headline-md text-cream-white mb-1">1. Rmi zher o chri l3a9ar</h3>
          <p>Rmi jouj dyal zher bach tdour 3la 40 blassa. Dwez mn Départ o khed +200 DH. Chri l3a9ar wla dir dlala m3a s7abek!</p>
        </div>
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant">
          <h3 class="font-headline text-headline-md text-cream-white mb-1">2. Jme3 loun o bni</h3>
          <p>Chri ga3 l3a9arat dyal nefs loun bach ytdoubl lkra o tbni dyor (7ta l 4 b ttasawi) o men b3d hotel.</p>
        </div>
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant">
          <h3 class="font-headline text-headline-md text-cream-white mb-1">3. Tbdal o Rhen</h3>
          <p>Hder m3a s7abek f Tbdal bach tbadlo l3a9arat wla flouss. O ila tzyerti f lflouss rhen chi 3a9ar l Banka.</p>
        </div>
        <div class="rounded-lg bg-dark-surface-container-low p-4 border border-dark-outline-variant">
          <h3 class="font-headline text-headline-md text-cream-white mb-1">4. L3eb Online b P2P</h3>
          <p>Sayeb room o 3red 3la 7ta l 8 l3aba b code wla lien. Kolchi khdam direct f navigateur bla serveur.</p>
        </div>
      </div>

      <footer class="flex justify-end">
        <button
          type="button"
          class="h-11 px-6 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary font-label text-label-lg"
          @click="emit('close')"
        >
          {{ DARIJA.nav.gotIt }}
        </button>
      </footer>
    </main>
  </div>
</template>
