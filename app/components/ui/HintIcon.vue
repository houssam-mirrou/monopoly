<script setup lang="ts">
import { useSettingsStore } from '~/stores/settings.store'
import { HelpCircle } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    title?: string
    text: string
    position?: 'top' | 'bottom'
    alwaysShow?: boolean
  }>(),
  {
    title: '',
    position: 'top',
    alwaysShow: false,
  },
)

const settings = useSettingsStore()
const isOpen = ref(false)
const wrapperRef = ref<HTMLElement | null>(null)
const uid = useId()
let hoverTimer: ReturnType<typeof setTimeout> | null = null

const visible = computed(() => props.alwaysShow || settings.showHints)

function openHover() {
  if (hoverTimer) clearTimeout(hoverTimer)
  hoverTimer = setTimeout(() => {
    isOpen.value = true
  }, 110)
}

function closeHover() {
  if (hoverTimer) clearTimeout(hoverTimer)
  isOpen.value = false
}

function toggleTap() {
  if (hoverTimer) clearTimeout(hoverTimer)
  isOpen.value = !isOpen.value
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    isOpen.value = false
  }
}

function onDocPointerDown(e: PointerEvent) {
  if (isOpen.value && wrapperRef.value && !wrapperRef.value.contains(e.target as Node)) {
    isOpen.value = false
  }
}

onMounted(() => {
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', onDocPointerDown)
  }
})

onUnmounted(() => {
  if (hoverTimer) clearTimeout(hoverTimer)
  if (typeof document !== 'undefined') {
    document.removeEventListener('pointerdown', onDocPointerDown)
  }
})
</script>

<template>
  <span
    v-if="visible"
    ref="wrapperRef"
    class="relative inline-flex items-center"
    @mouseenter="openHover"
    @mouseleave="closeHover"
    @keydown="onKeyDown"
  >
    <button
      type="button"
      :aria-describedby="`hint-${uid}`"
      :aria-expanded="isOpen"
      :aria-label="title ? `Hint: ${title}` : 'Show gameplay hint'"
      class="inline-flex items-center justify-center w-5 h-5 rounded-full text-dark-on-surface-variant hover:text-golden-yellow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-golden-yellow transition-colors"
      @click.stop="toggleTap"
      @focus="isOpen = true"
      @blur="isOpen = false"
    >
      <HelpCircle class="w-4 h-4" />
    </button>

    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="isOpen"
        :id="`hint-${uid}`"
        role="tooltip"
        class="pointer-events-none z-[70] w-60 max-w-[calc(100vw-24px)] rounded-lg bg-deep-navy/95 border border-golden-yellow/80 px-3 py-2 shadow-2xl text-left backdrop-blur-md fixed sm:absolute"
        :class="
          position === 'bottom'
            ? 'left-1/2 -translate-x-1/2 top-full mt-2'
            : 'left-1/2 -translate-x-1/2 bottom-full mb-2'
        "
      >
        <p v-if="title" class="font-label text-label-sm text-golden-yellow mb-0.5 leading-tight">
          {{ title }}
        </p>
        <p class="font-body text-body-sm text-cream-white leading-snug">
          {{ text }}
        </p>
      </div>
    </Transition>
  </span>
</template>
