<script setup lang="ts">
import { animationManager } from '~/animations/animationManager'
import { animationPresentation } from '~/animations/animationState'
import { BOARD_SPACES } from '~/data/board'
import { DARIJA } from '~/data/i18n'
import { BoardScene } from '~/rendering/boardScene'
import { useSettingsStore } from '~/stores/settings.store'
import type { GameState, PlayerState } from '~/types/game'
import { formatDH } from '~/utils/currency'
import BoardTile from '~/components/board/BoardTile.vue'
import { ZoomIn, ZoomOut, RotateCcw, Box, FastForward, ShieldAlert, Footprints } from 'lucide-vue-next'

const props = defineProps<{
  gameState: GameState
  selectedSpaceId: number | null
}>()

const emit = defineEmits<{
  selectSpace: [number]
}>()

const settings = useSettingsStore()
const threeMountRef = ref<HTMLElement | null>(null)
const webglSupported = ref(false)
let boardScene: BoardScene | null = null

const zoom = ref(1)
const panX = ref(0)
const panY = ref(0)
const tilt3D = ref(settings.cameraMode !== 'topdown')
const isDragging = ref(false)
let dragStartX = 0
let dragStartY = 0
let startPanX = 0
let startPanY = 0

function getGridPos(id: number): { col: number; row: number; side: 'bottom' | 'left' | 'top' | 'right' } {
  if (id <= 10) return { col: 11 - id, row: 11, side: 'bottom' }
  if (id <= 19) return { col: 1, row: 11 - (id - 10), side: 'left' }
  if (id <= 30) return { col: 1 + (id - 20), row: 1, side: 'top' }
  return { col: 11, row: 1 + (id - 30), side: 'right' }
}

const currentPlayerId = computed(
  () => props.gameState.players[props.gameState.currentPlayerIndex]?.id,
)

const activePlayerPos = computed(() => {
  const pid = currentPlayerId.value
  if (pid && animationPresentation.visualPositions[pid]) {
    return animationPresentation.visualPositions[pid]!.position
  }
  return props.gameState.players[props.gameState.currentPlayerIndex]?.position ?? -1
})

const movingPlayer = computed(() =>
  animationPresentation.movingPlayerId
    ? props.gameState.players.find((p) => p.id === animationPresentation.movingPlayerId) ?? null
    : null,
)

const use3DTokens = computed(() => webglSupported.value && settings.tokens3DEnabled)
const use3DBuildings = computed(() => webglSupported.value && settings.board3DEnabled)
const use3DBoard = computed(
  () => webglSupported.value && (settings.board3DEnabled || settings.tokens3DEnabled),
)

function playersOnSpace(spaceId: number): PlayerState[] {
  return props.gameState.players.filter((p) => {
    if (p.bankrupt) return false
    if (
      animationPresentation.movingPlayerId === p.id &&
      animationPresentation.movingDisplaySpaceId !== null
    ) {
      return animationPresentation.movingDisplaySpaceId === spaceId
    }
    const visual = animationPresentation.visualPositions[p.id]
    if (visual) {
      return visual.position === spaceId
    }
    return p.position === spaceId
  })
}

function ownerForSpace(spaceId: number): PlayerState | null {
  const ownerId = props.gameState.properties[spaceId]?.ownerId
  if (!ownerId) return null
  return props.gameState.players.find((p) => p.id === ownerId) ?? null
}

function adjustZoom(delta: number) {
  zoom.value = Math.min(1.65, Math.max(0.8, Number((zoom.value + delta).toFixed(2))))
}

function resetCamera() {
  zoom.value = 1
  panX.value = 0
  panY.value = 0
  tilt3D.value = settings.cameraMode !== 'topdown'
}

function onPointerDown(e: PointerEvent) {
  if ((e.target as HTMLElement)?.closest('button')) return
  isDragging.value = true
  dragStartX = e.clientX
  dragStartY = e.clientY
  startPanX = panX.value
  startPanY = panY.value
}

function onPointerMove(e: PointerEvent) {
  if (!isDragging.value) return
  panX.value = Math.max(-180, Math.min(180, startPanX + (e.clientX - dragStartX)))
  panY.value = Math.max(-180, Math.min(180, startPanY + (e.clientY - dragStartY)))
}

function onPointerUp() {
  isDragging.value = false
}

function syncSceneOptions() {
  tilt3D.value = settings.cameraMode !== 'topdown'
  boardScene?.applyOptions({
    graphicsQuality: settings.graphicsQuality,
    shadowsEnabled: settings.shadowsEnabled,
    particlesEnabled: settings.particlesEnabled,
    board3DEnabled: settings.board3DEnabled,
    tokens3DEnabled: settings.tokens3DEnabled,
    ambientCityEnabled: settings.ambientCityEnabled,
    cameraMode: settings.cameraMode,
    fpsLimit: settings.fpsLimit,
  })
}

onMounted(() => {
  if (!threeMountRef.value) return
  if (!BoardScene.isSupported()) {
    webglSupported.value = false
    return
  }
  try {
    boardScene = new BoardScene(threeMountRef.value)
    webglSupported.value = true
    syncSceneOptions()
    animationManager.attachScene(boardScene)
  } catch {
    webglSupported.value = false
    boardScene = null
    animationManager.attachScene(null)
  }
})

// Authoritative state is never pushed straight to TokenRenderer here;
// CentralizedAnimationManager drives visual token & building updates sequentially.

watch(
  () => [
    settings.graphicsQuality,
    settings.shadowsEnabled,
    settings.particlesEnabled,
    settings.board3DEnabled,
    settings.tokens3DEnabled,
    settings.ambientCityEnabled,
    settings.cameraMode,
    settings.fpsLimit,
  ],
  () => {
    syncSceneOptions()
  },
)

onUnmounted(() => {
  animationManager.attachScene(null)
  boardScene?.dispose()
  boardScene = null
})
</script>

<template>
  <div
    class="relative w-full h-full flex items-center justify-center select-none"
    :data-render-mode="use3DBoard ? '3d' : '2d-fallback'"
  >
    <!-- Floating Live Step-by-Step / Police Event HUD Bar + Camera Controls (zero layout height cost) -->
    <div class="pointer-events-none absolute top-1.5 inset-x-2 z-30 flex items-center justify-between gap-2">
      <div class="pointer-events-auto flex items-center gap-2 min-w-0">
        <div
          v-if="animationPresentation.policeAlert?.active"
          data-testid="police-alert-banner"
          class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-error/95 text-white border border-cream-white shadow-lg"
        >
          <ShieldAlert class="w-3.5 h-3.5 shrink-0" />
          <span class="font-label text-label-sm truncate">
            Bolissi chedk! {{ animationPresentation.policeAlert.playerName }} mcha l7ebs.
          </span>
        </div>

        <div
          v-else-if="movingPlayer && animationPresentation.movingDisplaySpaceId !== null"
          data-testid="step-progress-banner"
          class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-deep-navy/95 border border-golden-yellow text-cream-white shadow-lg"
        >
          <Footprints class="w-3.5 h-3.5 text-golden-yellow shrink-0" />
          <span class="font-label text-label-sm truncate">
            {{ movingPlayer.name }} → {{ BOARD_SPACES[animationPresentation.movingDisplaySpaceId]?.shortName }}
            <span v-if="animationPresentation.remainingSteps > 0" class="text-golden-yellow font-mono">
              (b9at {{ animationPresentation.remainingSteps }})
            </span>
          </span>
        </div>

        <button
          v-if="animationPresentation.isAnimating"
          type="button"
          data-testid="skip-animation-btn"
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-dark-surface-container-high/95 border border-dark-outline-variant text-[11px] font-label text-golden-yellow hover:bg-dark-surface-bright shadow-lg"
          @click="animationManager.skipAll()"
        >
          <FastForward class="w-3 h-3" /> {{ DARIJA.gameplay.pass }}
        </button>
      </div>

      <!-- Camera Controls Pill -->
      <div class="pointer-events-auto flex items-center gap-0.5 bg-dark-surface-container/85 backdrop-blur-md border border-dark-outline-variant/80 rounded-full p-0.5 shadow-lg shrink-0 ml-auto">
        <button
          type="button"
          title="Zid f zoom"
          aria-label="Zid f zoom"
          class="w-7 h-7 rounded-full flex items-center justify-center text-cream-white hover:text-golden-yellow hover:bg-dark-surface-bright transition-colors"
          @click="adjustZoom(0.15)"
        >
          <ZoomIn class="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="N9ess zoom"
          aria-label="N9ess zoom"
          class="w-7 h-7 rounded-full flex items-center justify-center text-cream-white hover:text-golden-yellow hover:bg-dark-surface-bright transition-colors"
          @click="adjustZoom(-0.15)"
        >
          <ZoomOut class="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Beddel camera 3D"
          aria-label="Beddel camera 3D"
          class="w-7 h-7 rounded-full flex items-center justify-center transition-colors"
          :class="tilt3D ? 'text-golden-yellow bg-dark-surface-bright' : 'text-cream-white hover:text-golden-yellow'"
          @click="tilt3D = !tilt3D"
        >
          <Box class="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Rejje3 camera"
          aria-label="Rejje3 camera"
          class="w-7 h-7 rounded-full flex items-center justify-center text-cream-white hover:text-golden-yellow hover:bg-dark-surface-bright transition-colors"
          @click="resetCamera"
        >
          <RotateCcw class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    <div
      class="board-stage w-full h-full flex items-center justify-center overflow-hidden p-1 sm:p-1.5"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointerleave="onPointerUp"
    >
      <div
        data-testid="board-square"
        :style="{
          transform: `translate3d(${panX}px, ${panY}px, 0) scale(${zoom}) ${tilt3D ? 'rotateX(10deg)' : ''}`,
        }"
        :class="[
          'relative aspect-square rounded-xl bg-dark-surface-container-low p-1 sm:p-1.5 border-[3px] border-golden-yellow transition-transform duration-200',
          tilt3D
            ? 'w-[min(94%,calc(94dvh-120px))] lg:w-[min(94%,calc(94dvh-18px))] board-3d'
            : 'w-[min(100%,calc(100dvh-132px))] lg:w-[min(100%,calc(100dvh-20px))] board-flat',
        ]"
      >
        <div
          class="relative w-full h-full grid gap-0 bg-dark-surface-container-lowest rounded-lg overflow-hidden ring-2 ring-dark-outline-variant"
          style="grid-template-columns: 1.35fr repeat(9, 1fr) 1.35fr; grid-template-rows: 1.35fr repeat(9, 1fr) 1.35fr;"
        >
          <!-- Center Isometric City & 3D Card Decks -->
          <div
            style="grid-column: 2 / 11; grid-row: 2 / 11;"
            class="relative bg-dark-surface-container-low overflow-hidden flex flex-col items-center justify-between p-3 sm:p-5 border-2 border-golden-yellow/40"
          >
            <img
              src="/images/medina/medina.webp"
              alt="Medina dyal l3ba"
              class="absolute inset-0 w-full h-full object-cover"
            />
            <div class="absolute inset-0 bg-gradient-to-t from-deep-navy/85 via-deep-navy/15 to-deep-navy/60" />

            <!-- Chance Deck Stack -->
            <div class="relative z-10 self-start -rotate-12 deck-stack rounded-lg deck-chance deck-surface border-2 border-golden-yellow p-1.5 sm:p-2 flex items-center gap-1.5">
              <img
                :src="BOARD_SPACES[7]?.image"
                alt=""
                class="w-6 h-6 sm:w-8 sm:h-8 rounded-md object-cover border border-cream-white/70 shrink-0"
              />
              <div class="hidden sm:block">
                <span class="font-headline text-title-md text-cream-white block leading-none">{{ DARIJA.gameplay.chance.toUpperCase() }}</span>
                <span class="font-label text-label-sm text-cream-white/90 block">Jbed wer9a</span>
              </div>
            </div>

            <!-- Center Banner & Free Parking Pot -->
            <div class="relative z-10 flex flex-col items-center gap-1.5">
              <div class="px-4 sm:px-6 py-1.5 sm:py-2 rounded-full bg-deep-navy/90 backdrop-blur-md border-2 border-golden-yellow shadow-2xl text-center">
                <span class="font-headline text-title-lg sm:text-headline-md text-golden-yellow tracking-wider block leading-none">
                  MAGHRIB
                </span>
                <span class="font-label text-[9px] sm:text-label-sm text-cream-white">
                  {{ gameState.mode === 'online' ? 'L3EB ONLINE' : gameState.mode === 'solo' ? 'DEDD BOTAT' : 'M3A S7ABEK' }}
                </span>
              </div>

              <div
                v-if="gameState.rules.freeParkingJackpot && gameState.freeParkingPot > 0"
                class="px-3 py-0.5 rounded-full bg-emerald-green/95 border border-cream-white text-white font-mono text-mono-md shadow-lg tabular-nums"
              >
                Jackpot: {{ formatDH(gameState.freeParkingPot) }}
              </div>
            </div>

            <!-- Community Chest Deck Stack -->
            <div class="relative z-10 self-end -rotate-12 deck-stack rounded-lg deck-chest deck-surface border-2 border-golden-yellow p-1.5 sm:p-2 flex items-center gap-1.5">
              <img
                :src="BOARD_SPACES[2]?.image"
                alt="Sando9 lmfaja2at"
                class="w-6 h-6 sm:w-8 sm:h-8 rounded-md object-cover border border-cream-white/70 shrink-0"
              />
              <div class="hidden sm:block">
                <span class="font-headline text-title-md text-cream-white block leading-none">SANDO9</span>
                <span class="font-label text-label-sm text-cream-white/90 block">Lmfaja2at</span>
              </div>
            </div>
          </div>

          <!-- 40 Interactive Spaces -->
          <BoardTile
            v-for="space in BOARD_SPACES"
            :key="space.id"
            :space="space"
            :property-state="gameState.properties[space.id]"
            :owner="ownerForSpace(space.id)"
            :players-on-space="playersOnSpace(space.id)"
            :is-selected="selectedSpaceId === space.id"
            :is-active-player-here="activePlayerPos === space.id"
            :is-highlighted="animationPresentation.highlightedSpaceId === space.id"
            :hide2-d-tokens="use3DTokens"
            :hide2-d-buildings="use3DBuildings"
            :col="getGridPos(space.id).col"
            :row="getGridPos(space.id).row"
            :side="getGridPos(space.id).side"
            @select="emit('selectSpace', $event)"
          />

          <!-- Shared Three.js WebGL Stage Layer (1 WebGL context for tokens, dice, houses, police & bursts) -->
          <div
            ref="threeMountRef"
            v-show="use3DBoard"
            class="pointer-events-none absolute inset-0 z-20"
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  </div>
</template>
