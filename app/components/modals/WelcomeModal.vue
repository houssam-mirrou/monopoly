<script setup lang="ts">
import gsap from 'gsap'
import { DARIJA } from '~/data/i18n'
import { MAX_USERNAME_LENGTH, validatePlayerName } from '~/networking/validation'
import { audioService } from '~/services/audio.service'
import { useProfileStore } from '~/stores/profile.store'
import { useSettingsStore } from '~/stores/settings.store'
import { Crown, ArrowRight, Sparkles, UserCheck } from 'lucide-vue-next'

const profileStore = useProfileStore()
const settingsStore = useSettingsStore()

const nameInput = ref('')
const touched = ref(false)
const submitError = ref('')
const cardRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)

const validation = computed(() => validatePlayerName(nameInput.value))
const trimmedLen = computed(() => nameInput.value.replace(/\s+/g, ' ').trim().length)

onMounted(() => {
  if (!settingsStore.reducedMotion && cardRef.value) {
    gsap.fromTo(
      cardRef.value,
      { y: 24, scale: 0.94, opacity: 0 },
      { y: 0, scale: 1, opacity: 1, duration: 0.42, ease: 'back.out(1.4)' },
    )
  }
  setTimeout(() => {
    inputRef.value?.focus()
  }, 60)
})

onUnmounted(() => {
  if (cardRef.value) gsap.killTweensOf(cardRef.value)
})

function handleSubmit() {
  touched.value = true
  submitError.value = ''
  if (!validation.value.valid) {
    submitError.value = validation.value.reason ?? DARIJA.validation.emptyName
    return
  }
  const res = profileStore.completeOnboarding(nameInput.value)
  if (!res.valid) {
    submitError.value = res.reason ?? DARIJA.validation.invalidChars
    return
  }
  audioService.playSfx('ui_select')
}
</script>

<template>
  <div
    role="dialog"
    aria-modal="true"
    aria-labelledby="welcome-modal-title"
    data-testid="welcome-onboarding-modal"
    class="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6 bg-deep-navy/85 backdrop-blur-md overflow-y-auto"
  >
    <article
      ref="cardRef"
      class="w-full max-w-2xl rounded-2xl bg-dark-surface-container/95 border-2 border-golden-yellow p-6 sm:p-8 shadow-2xl flex flex-col gap-6"
    >
      <!-- Top Crest Logo -->
      <header class="flex items-center justify-center">
        <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-dark-surface-container-high border border-golden-yellow/70 shadow-lg">
          <Crown class="w-4 h-4 text-golden-yellow" />
          <span class="font-headline text-title-md text-golden-yellow tracking-wider">
            MONOPOLY: EMPIRE CITY
          </span>
          <Sparkles class="w-3.5 h-3.5 text-dark-primary" />
        </div>
      </header>

      <div class="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
        <!-- Welcoming Guide Portrait -->
        <div class="sm:col-span-5 flex flex-col items-center">
          <div class="relative w-40 h-40 sm:w-full sm:h-auto sm:aspect-square max-w-[220px] rounded-xl overflow-hidden border-2 border-golden-yellow shadow-2xl bg-dark-surface-container-lowest">
            <img
              src="/images/char_businessman.jpg"
              alt="Welcome Guide"
              class="w-full h-full object-cover object-top"
            />
            <div class="absolute inset-0 bg-gradient-to-t from-deep-navy/80 via-transparent to-transparent" />
            <span class="absolute bottom-2 left-2.5 right-2.5 text-center px-2 py-0.5 rounded-full bg-deep-navy/90 border border-golden-yellow/60 font-label text-[11px] text-golden-yellow">
              {{ DARIJA.welcomeModal.conciergeLabel }}
            </span>
          </div>
        </div>

        <!-- Name Entry Form -->
        <form class="sm:col-span-7 flex flex-col gap-4" @submit.prevent="handleSubmit">
          <div>
            <h1
              id="welcome-modal-title"
              class="font-headline text-display-lg-mobile sm:text-display-lg text-golden-yellow leading-none"
            >
              {{ DARIJA.welcomeModal.title }}
            </h1>
            <p class="font-body text-body-lg text-cream-white mt-1.5">
              {{ DARIJA.welcomeModal.subtitle }}
            </p>
          </div>

          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between">
              <label for="welcome-player-name" class="font-label text-label-sm text-cream-white uppercase">
                {{ DARIJA.welcomeModal.nameLabel }}
              </label>
              <span class="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">
                {{ trimmedLen }} / {{ MAX_USERNAME_LENGTH }}
              </span>
            </div>

            <input
              id="welcome-player-name"
              ref="inputRef"
              v-model="nameInput"
              data-testid="welcome-name-input"
              type="text"
              :maxlength="MAX_USERNAME_LENGTH"
              autocomplete="nickname"
              :placeholder="DARIJA.welcomeModal.namePlaceholder"
              class="w-full rounded-lg bg-dark-surface-container-lowest border-2 px-4 py-3 text-body-lg text-cream-white placeholder:text-dark-outline focus:outline-none transition-colors"
              :class="
                (touched || nameInput.length > 0) && !validation.valid
                  ? 'border-vibrant-red focus:border-vibrant-red'
                  : 'border-dark-outline-variant focus:border-golden-yellow'
              "
              @input="touched = true; submitError = ''"
            />

            <p
              v-if="submitError || ((touched || nameInput.length > 0) && !validation.valid)"
              data-testid="welcome-name-error"
              role="alert"
              class="font-label text-label-sm text-vibrant-red"
            >
              {{ submitError || validation.reason }}
            </p>
            <p v-else class="font-body text-body-sm text-dark-on-surface-variant">
              {{ DARIJA.welcomeModal.hintRules }}
            </p>
          </div>

          <p class="inline-flex items-start gap-2 rounded-lg bg-dark-surface-container-low border border-dark-outline-variant px-3 py-2 font-body text-body-sm text-dark-on-surface-variant">
            <UserCheck class="w-4 h-4 text-dark-primary shrink-0 mt-0.5" />
            <span>{{ DARIJA.welcomeModal.visibilityNotice }}</span>
          </p>

          <button
            type="submit"
            data-testid="welcome-continue-btn"
            :disabled="!validation.valid"
            class="w-full h-12 px-6 rounded-lg bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-xl flex items-center justify-center gap-2 font-headline text-headline-md transition-transform duration-state-change hover:brightness-110 active:translate-y-0.5 disabled:opacity-40 disabled:pointer-events-none"
          >
            <span>{{ DARIJA.welcomeModal.continueCta }}</span>
            <ArrowRight class="w-5 h-5" />
          </button>
        </form>
      </div>
    </article>
  </div>
</template>
