<script setup lang="ts">
import gsap from 'gsap'
import { useSettingsStore } from '~/stores/settings.store'

const props = defineProps<{
  die1: number
  die2: number
  rolling?: boolean
}>()

const settings = useSettingsStore()
const d1Ref = ref<HTMLElement | null>(null)
const d2Ref = ref<HTMLElement | null>(null)

const PIP_POSITIONS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

watch(
  () => [props.die1, props.die2, props.rolling],
  () => {
    if (!d1Ref.value || !d2Ref.value) return
    gsap.killTweensOf([d1Ref.value, d2Ref.value])
    if (settings.reducedMotion) {
      gsap.set([d1Ref.value, d2Ref.value], { rotate: 0, scale: 1, y: 0 })
      return
    }
    if (props.rolling) {
      gsap.to([d1Ref.value, d2Ref.value], {
        rotate: 12,
        y: -3,
        scale: 0.94,
        duration: 0.11,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        stagger: 0.05,
      })
      return
    }
    const dur = 0.28 * settings.speedMultiplier
    gsap.fromTo(
      [d1Ref.value, d2Ref.value],
      { rotate: -10, scale: 0.9, y: -4 },
      { rotate: 0, scale: 1, y: 0, duration: Math.max(0.08, dur), ease: 'back.out(1.6)', stagger: 0.04 },
    )
  },
)

onUnmounted(() => {
  if (d1Ref.value) gsap.killTweensOf(d1Ref.value)
  if (d2Ref.value) gsap.killTweensOf(d2Ref.value)
})
</script>

<template>
  <div class="flex items-center gap-2" :aria-label="`Zher: ${die1} o ${die2}`">
    <div
      v-for="(val, idx) in [die1, die2]"
      :key="idx"
      :ref="(el) => { if (idx === 0) d1Ref = el as HTMLElement; else d2Ref = el as HTMLElement }"
      class="w-11 h-11 rounded-md bg-cream-white text-deep-navy border-b-4 border-light-surface-dim p-1.5 grid grid-cols-3 grid-rows-3 gap-0.5 shadow-md"
    >
      <span
        v-for="cell in 9"
        :key="cell"
        class="flex items-center justify-center"
      >
        <span
          v-if="(PIP_POSITIONS[val] ?? []).includes(cell - 1)"
          class="w-1.5 h-1.5 rounded-full"
          :class="val === 1 ? 'bg-vibrant-red w-2 h-2' : 'bg-deep-navy'"
        />
      </span>
    </div>
  </div>
</template>
