<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    text: string
    position?: 'top' | 'bottom'
  }>(),
  {
    position: 'top',
  },
)

const isOpen = ref(false)
const uid = useId()
</script>

<template>
  <span
    class="relative inline-flex items-center"
    @mouseenter="isOpen = true"
    @mouseleave="isOpen = false"
    @focusin="isOpen = true"
    @focusout="isOpen = false"
    @keydown.escape="isOpen = false"
  >
    <slot :described-by="`tooltip-${uid}`" />
    <span
      v-if="isOpen && text"
      :id="`tooltip-${uid}`"
      role="tooltip"
      class="pointer-events-none z-[70] absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-deep-navy/95 border border-golden-yellow/70 px-2.5 py-1 text-label-sm font-label text-cream-white shadow-xl"
      :class="position === 'bottom' ? 'top-full mt-1.5' : 'bottom-full mb-1.5'"
    >
      {{ text }}
    </span>
  </span>
</template>
