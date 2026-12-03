<script setup lang="ts">
import * as THREE from 'three'
import { TOKENS } from '~/data/tokens'
import { supportsWebGL } from '~/rendering/boardCoordinates'
import { modelLoader, ModelLoaderRegistry } from '~/rendering/modelLoader'
import type { TokenId } from '~/types/game'
import CharacterTokenSvg from '~/components/characters/CharacterTokenSvg.vue'
import { RotateCcw, RotateCw, Pause, Play } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    tokenId: TokenId
    size?: 'sm' | 'md' | 'lg'
    showControls?: boolean
  }>(),
  {
    size: 'md',
    showControls: false,
  },
)

const mountRef = ref<HTMLElement | null>(null)
const webglReady = ref(false)
const autoSpin = ref(true)
let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let currentModel: THREE.Group | null = null
let pedestalRing: THREE.Mesh | null = null
let rafId: number | null = null
let yawOffset = 0
let dragging = false
let dragStartX = 0
let startYaw = 0
let destroyed = false

async function loadTokenMesh(id: TokenId) {
  if (!scene) return
  if (currentModel) {
    scene.remove(currentModel)
    ModelLoaderRegistry.disposeObject(currentModel)
    currentModel = null
  }
  const def = TOKENS[id] ?? TOKENS.top_hat
  try {
    const model = await modelLoader.loadModel(def.modelPath)
    if (destroyed || !scene) {
      ModelLoaderRegistry.disposeObject(model)
      return
    }
    model.scale.setScalar(def.scale * 1.45)
    model.position.y = -0.18
    currentModel = model
    scene.add(model)
    if (pedestalRing) {
      const mat = pedestalRing.material as THREE.MeshStandardMaterial
      mat.emissive.set(def.accentColor)
    }
  } catch {
    // Silent fallback keeps canvas clean
  }
}

onMounted(() => {
  if (!mountRef.value || !supportsWebGL()) {
    webglReady.value = false
    return
  }

  try {
    scene = new THREE.Scene()
    const w = Math.max(96, mountRef.value.clientWidth || 160)
    const h = Math.max(96, mountRef.value.clientHeight || 160)

    camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 30)
    camera.position.set(0, 1.75, 3.65)
    camera.lookAt(0, 0.12, 0)

    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(w, h)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mountRef.value.appendChild(renderer.domElement)

    const hemi = new THREE.HemisphereLight('#dbeafe', '#0b1322', 1.4)
    const key = new THREE.DirectionalLight('#fff5db', 2.2)
    key.position.set(2.5, 4, 3)
    const rim = new THREE.PointLight('#f5c451', 1.8, 10)
    rim.position.set(-2, 2, -2)
    scene.add(hemi, key, rim)

    const baseGeo = new THREE.CylinderGeometry(0.62, 0.72, 0.12, 32)
    const baseMat = new THREE.MeshStandardMaterial({
      color: '#18202f',
      metalness: 0.7,
      roughness: 0.25,
      emissive: new THREE.Color('#f5c451'),
      emissiveIntensity: 0.25,
    })
    pedestalRing = new THREE.Mesh(baseGeo, baseMat)
    pedestalRing.position.y = -0.26
    scene.add(pedestalRing)

    webglReady.value = true
    loadTokenMesh(props.tokenId)

    let lastMs = performance.now()
    const tick = (now: number) => {
      if (destroyed) return
      rafId = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - lastMs) / 1000)
      lastMs = now

      if (autoSpin.value && !dragging) {
        yawOffset += dt * 1.05
      }
      if (currentModel) {
        currentModel.rotation.y = yawOffset
      }
      if (renderer && scene && camera) {
        renderer.render(scene, camera)
      }
    }
    rafId = requestAnimationFrame(tick)
  } catch {
    webglReady.value = false
  }
})

watch(
  () => props.tokenId,
  (id) => {
    if (webglReady.value) {
      loadTokenMesh(id)
    }
  },
)

function onPointerDown(e: PointerEvent) {
  dragging = true
  dragStartX = e.clientX
  startYaw = yawOffset
}

function onPointerMove(e: PointerEvent) {
  if (!dragging) return
  yawOffset = startYaw + (e.clientX - dragStartX) * 0.02
}

function onPointerUp() {
  dragging = false
}

function nudgeRotation(delta: number) {
  autoSpin.value = false
  yawOffset += delta
}

onUnmounted(() => {
  destroyed = true
  if (rafId !== null) cancelAnimationFrame(rafId)
  if (currentModel) ModelLoaderRegistry.disposeObject(currentModel)
  if (pedestalRing) {
    pedestalRing.geometry.dispose()
    ;(pedestalRing.material as THREE.Material).dispose()
  }
  renderer?.dispose()
  renderer?.domElement.parentNode?.removeChild(renderer.domElement)
})
</script>

<template>
  <div class="flex flex-col items-center gap-2">
    <div
      ref="mountRef"
      class="relative rounded-xl bg-gradient-to-b from-dark-surface-container-highest/60 to-dark-surface-container-lowest border border-golden-yellow/40 overflow-hidden cursor-grab active:cursor-grabbing flex items-center justify-center"
      :class="
        size === 'sm'
          ? 'w-20 h-20'
          : size === 'lg'
            ? 'w-44 h-44 sm:w-48 sm:h-48'
            : 'w-28 h-28 sm:w-32 sm:h-32'
      "
      title="Drag to rotate 3D token"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointerleave="onPointerUp"
    >
      <CharacterTokenSvg v-if="!webglReady" :token-id="tokenId" size="lg" />
      <span class="pointer-events-none absolute bottom-1 right-1.5 px-1.5 py-0.5 rounded bg-deep-navy/80 text-[9px] font-mono text-golden-yellow">
        3D
      </span>
    </div>

    <div v-if="showControls" class="flex items-center gap-1.5">
      <button
        type="button"
        title="Rotate Left"
        aria-label="Rotate token left"
        class="w-7 h-7 rounded-full bg-dark-surface-container-high border border-dark-outline-variant text-cream-white hover:text-golden-yellow flex items-center justify-center"
        @click="nudgeRotation(-0.6)"
      >
        <RotateCcw class="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        :title="autoSpin ? 'Pause Spin' : '360° Auto-Spin'"
        class="px-2.5 h-7 rounded-full bg-dark-surface-container-high border border-dark-outline-variant text-[11px] font-label text-golden-yellow flex items-center gap-1"
        @click="autoSpin = !autoSpin"
      >
        <Pause v-if="autoSpin" class="w-3 h-3" />
        <Play v-else class="w-3 h-3" />
        <span>Spin</span>
      </button>
      <button
        type="button"
        title="Rotate Right"
        aria-label="Rotate token right"
        class="w-7 h-7 rounded-full bg-dark-surface-container-high border border-dark-outline-variant text-cream-white hover:text-golden-yellow flex items-center justify-center"
        @click="nudgeRotation(0.6)"
      >
        <RotateCw class="w-3.5 h-3.5" />
      </button>
    </div>
  </div>
</template>
