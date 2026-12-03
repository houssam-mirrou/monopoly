<script setup lang="ts">
import WelcomeModal from '~/components/modals/WelcomeModal.vue'
import { useSettingsStore } from '~/stores/settings.store'
import { useProfileStore } from '~/stores/profile.store'

const settingsStore = useSettingsStore()
const profileStore = useProfileStore()

onMounted(() => {
  settingsStore.hydrate()
  profileStore.hydrate()
})
</script>

<template>
  <div
    dir="ltr"
    :class="[
      'min-h-screen w-full bg-deep-navy text-cream-white font-body antialiased',
      settingsStore.reducedMotion ? 'reduced-motion' : '',
    ]"
  >
    <NuxtPage />
    <WelcomeModal v-if="profileStore.hydrated && !profileStore.hasSelectedName" />
  </div>
</template>
