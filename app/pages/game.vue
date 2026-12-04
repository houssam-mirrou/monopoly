<script setup lang="ts">
import { animationManager } from '~/animations/animationManager'
import { animationPresentation } from '~/animations/animationState'
import { DARIJA } from '~/data/i18n'
import { BOARD_SPACES } from '~/data/board'
import { CHARACTERS } from '~/data/characters'
import { formatDH } from '~/utils/currency'
import { getPlayerProperties } from '~/engine/economyEngine'
import { getValidActions } from '~/engine/turnEngine'
import { audioService } from '~/services/audio.service'
import { storageService } from '~/services/storage.service'
import { useGameStore } from '~/stores/game.store'
import { useLobbyStore } from '~/stores/lobby.store'
import { useMultiplayerStore } from '~/stores/multiplayer.store'
import { useProfileStore } from '~/stores/profile.store'
import { useSettingsStore } from '~/stores/settings.store'
import GameBoard from '~/components/board/GameBoard.vue'
import DicePair from '~/components/dice/DicePair.vue'
import CompactPlayerAvatars from '~/components/players/CompactPlayerAvatars.vue'
import PlayerDetailsPanel from '~/components/players/PlayerDetailsPanel.vue'
import PropertyInfoPanel from '~/components/properties/PropertyInfoPanel.vue'
import ConnectionStatusBadge from '~/components/multiplayer/ConnectionStatusBadge.vue'
import HintIcon from '~/components/ui/HintIcon.vue'
import PropertyPurchaseModal from '~/components/modals/PropertyPurchaseModal.vue'
import AuctionModal from '~/components/modals/AuctionModal.vue'
import CardRevealModal from '~/components/modals/CardRevealModal.vue'
import JailModal from '~/components/modals/JailModal.vue'
import DebtResolutionModal from '~/components/modals/DebtResolutionModal.vue'
import TradeModal from '~/components/trading/TradeModal.vue'
import SettingsModal from '~/components/modals/SettingsModal.vue'
import VictoryModal from '~/components/modals/VictoryModal.vue'
import DisconnectNoticeModal from '~/components/modals/DisconnectNoticeModal.vue'
import {
  Crown,
  FolderOpen,
  ScrollText,
  Settings,
  Dices,
  Building,
  Building2,
  Gavel,
  ArrowLeftRight,
  SkipForward,
  Bot,
  Volume2,
  VolumeX,
  Copy,
  Check,
  ChevronUp,
  ChevronDown,
  Coins,
  Home,
  Hotel,
} from 'lucide-vue-next'

type PanelView =
  | { kind: 'feed' }
  | { kind: 'player'; playerId: string }
  | { kind: 'property'; spaceId: number }

const gameStore = useGameStore()
const lobbyStore = useLobbyStore()
const mpStore = useMultiplayerStore()
const profileStore = useProfileStore()
const settingsStore = useSettingsStore()

const activePanel = ref<PanelView>({ kind: 'feed' })
const panelHistory = ref<PanelView[]>([])
const tradePartnerId = ref<string | null>(null)
const mobileSheetExpanded = ref(false)
const copiedRoomCode = ref(false)
const managingDebtPortfolio = ref(false)

const elapsedSeconds = ref(0)
const autoReconnecting = ref(false)
const reconnectError = ref('')
let clockTimer: ReturnType<typeof setInterval> | null = null
let hiddenAt: number | null = null

function handleVisibilityChange() {
  if (typeof document === 'undefined') return
  if (document.hidden) {
    hiddenAt = Date.now()
    if (animationPresentation.isAnimating) animationManager.skipAll()
  } else if (hiddenAt !== null) {
    const elapsedHiddenMs = Date.now() - hiddenAt
    hiddenAt = null
    animationManager.recoverFromHiddenTab(elapsedHiddenMs)
  }
}

async function attemptReconnect() {
  if (!profileStore.reconnectCredentials) return
  autoReconnecting.value = true
  reconnectError.value = ''
  try {
    const dest = await mpStore.reconnectSavedSession()
    if (dest === 'lobby') {
      navigateTo('/lobby')
    }
  } catch (err) {
    reconnectError.value = err instanceof Error ? err.message : DARIJA.multiplayer.roomUnavailable
  } finally {
    autoReconnecting.value = false
  }
}

onMounted(async () => {
  settingsStore.hydrate()
  profileStore.hydrate()
  audioService.setMusicTrack('game')
  if (!gameStore.state) {
    const resumedLocal = gameStore.resumeSavedLocalGame()
    if (!resumedLocal && profileStore.reconnectCredentials) {
      await attemptReconnect()
    }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange)
  }
  clockTimer = setInterval(() => {
    if (gameStore.state && gameStore.state.phase !== 'GAME_OVER') {
      elapsedSeconds.value = Math.max(
        0,
        Math.floor((Date.now() - gameStore.state.startedAt) / 1000),
      )
    }
  }, 1000)
})

onUnmounted(() => {
  if (clockTimer) clearInterval(clockTimer)
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
  }
})

const gs = computed(() => gameStore.state)
const currentPlayer = computed(() => gameStore.currentPlayer)
const localId = computed(() => gameStore.localControlledPlayerId)
const localPlayer = computed(() => {
  if (!gs.value || !localId.value) return null
  return gs.value.players.find((p) => p.id === localId.value) ?? null
})
const activeCardPlayer = computed(() => {
  if (!gs.value?.activeCard) return null
  return gs.value.players.find((p) => p.id === gs.value!.activeCard!.playerId) ?? null
})
const debtorPlayer = computed(() => {
  if (!gs.value?.pendingDebt) return null
  return gs.value.players.find((p) => p.id === gs.value!.pendingDebt!.debtorId) ?? null
})
const validActions = computed(() => {
  if (!gs.value || !localId.value) return []
  return getValidActions(gs.value, localId.value)
})

const canManageProperties = computed(
  () =>
    validActions.value.includes('BUILD_HOUSE') ||
    validActions.value.includes('SELL_HOUSE') ||
    validActions.value.includes('MORTGAGE_PROPERTY') ||
    validActions.value.includes('UNMORTGAGE_PROPERTY'),
)

const selectedPanelPlayer = computed(() => {
  if (activePanel.value.kind !== 'player' || !gs.value) return null
  const pid = activePanel.value.playerId
  return gs.value.players.find((p) => p.id === pid) ?? null
})

const selectedAvatarPlayerId = computed(() =>
  activePanel.value.kind === 'player' ? activePanel.value.playerId : null,
)

const boardSelectedSpaceId = computed(() =>
  activePanel.value.kind === 'property' ? activePanel.value.spaceId : null,
)

const formattedClock = computed(() => {
  const m = Math.floor(elapsedSeconds.value / 60)
  const s = elapsedSeconds.value % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})

const localOwnedCount = computed(() => {
  if (!gs.value || !localId.value) return 0
  return getPlayerProperties(gs.value, localId.value).length
})

const localStats = computed(() => {
  if (!gs.value || !localId.value) {
    return { properties: 0, houses: 0, hotels: 0 }
  }
  const owned = getPlayerProperties(gs.value, localId.value)
  let houses = 0
  let hotels = 0
  for (const prop of owned) {
    houses += prop.houses
    if (prop.hasHotel) hotels += 1
  }
  return { properties: owned.length, houses, hotels }
})

watch(
  () => animationPresentation.bannerToast,
  (toast, _, onCleanup) => {
    if (!toast) return
    const timer = setTimeout(() => {
      if (animationPresentation.bannerToast?.id === toast.id) animationPresentation.bannerToast = null
    }, 4000)
    onCleanup(() => clearTimeout(timer))
  },
)

watch(
  () => gs.value?.phase,
  (phase) => {
    if (phase !== 'DEBT_RESOLUTION') {
      managingDebtPortfolio.value = false
    }
  },
)

function pushAndSetPanel(next: PanelView, pushHistory = true) {
  if (
    pushHistory &&
    (activePanel.value.kind !== next.kind ||
      (activePanel.value.kind === 'player' &&
        next.kind === 'player' &&
        activePanel.value.playerId !== next.playerId) ||
      (activePanel.value.kind === 'property' &&
        next.kind === 'property' &&
        activePanel.value.spaceId !== next.spaceId))
  ) {
    panelHistory.value = [...panelHistory.value, activePanel.value].slice(-8)
  }
  activePanel.value = next
  if (next.kind === 'property') {
    gameStore.selectedSpaceId = next.spaceId
  }
}

function openPlayerPanel(playerId: string) {
  audioService.playSfx('ui_select')
  pushAndSetPanel({ kind: 'player', playerId })
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    mobileSheetExpanded.value = true
  }
}

function openPropertyPanel(spaceId: number, pushHistory = true) {
  audioService.playSfx('ui_select')
  pushAndSetPanel({ kind: 'property', spaceId }, pushHistory)
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    mobileSheetExpanded.value = true
  }
}

function openMyPortfolio() {
  if (!localId.value) return
  openPlayerPanel(localId.value)
}

function handlePanelBack() {
  const prev = panelHistory.value[panelHistory.value.length - 1]
  if (!prev) {
    activePanel.value = { kind: 'feed' }
    return
  }
  panelHistory.value = panelHistory.value.slice(0, -1)
  activePanel.value = prev
  if (prev.kind === 'property') {
    gameStore.selectedSpaceId = prev.spaceId
  }
}

function handlePanelClose() {
  panelHistory.value = []
  activePanel.value = { kind: 'feed' }
  mobileSheetExpanded.value = false
}

function openTradeWith(partnerId?: string) {
  tradePartnerId.value = partnerId ?? null
  gameStore.activeModal = 'trade'
}

async function copyRoomCode() {
  const code = lobbyStore.room?.roomCode
  if (!code || typeof navigator === 'undefined' || !navigator.clipboard) return
  await navigator.clipboard.writeText(code).catch(() => {})
  copiedRoomCode.value = true
  setTimeout(() => {
    copiedRoomCode.value = false
  }, 1500)
}

function playerColor(id?: string): string | undefined {
  if (!id || !gs.value) return undefined
  return gs.value.players.find((p) => p.id === id)?.color
}

function handleRollDice() {
  gameStore.dispatchAction({ type: 'ROLL_DICE' })
}

function handleSaveExit() {
  if (gs.value && gs.value.mode !== 'online') {
    storageService.saveLocalGame(gs.value)
  } else {
    mpStore.cleanupConnections()
  }
  gameStore.clearGame()
  navigateTo('/')
}

function handleRestart() {
  if (gs.value?.mode === 'online') {
    if (lobbyStore.isHost) {
      mpStore.startOnlineGame()
      gameStore.activeModal = null
    }
    return
  }
  gameStore.startSoloOrLocalFromSetup()
  gameStore.activeModal = null
}

function handleMainMenu() {
  if (gs.value?.mode === 'online') {
    mpStore.cleanupConnections()
  }
  gameStore.clearGame()
  navigateTo('/')
}
</script>

<template>
  <div
    class="relative min-h-dvh lg:h-dvh w-full overflow-x-clip lg:overflow-hidden moroccan-stage flex flex-col"
    :class="settingsStore.largeText ? 'text-[16px]' : ''"
  >
    <!-- Missing Game / Auto-Reconnect Guard -->
    <div v-if="!gs" class="m-auto max-w-md w-full rounded-xl bg-dark-surface-container border-2 border-golden-yellow p-8 text-center flex flex-col items-center gap-4 shadow-2xl">
      <h1 class="font-headline text-headline-lg text-golden-yellow">
        {{ autoReconnecting ? `${DARIJA.multiplayer.reconnecting} (${profileStore.reconnectCredentials?.roomCode})` : DARIJA.gameplay.noActiveMatch }}
      </h1>
      <p class="font-body text-body-md text-dark-on-surface-variant">
        <template v-if="autoReconnecting">
          {{ DARIJA.multiplayer.reconnecting }}
        </template>
        <template v-else-if="reconnectError">
          {{ reconnectError }}
        </template>
        <template v-else>
          {{ DARIJA.gameplay.noActiveMatchHint }}
        </template>
      </p>
      <div class="flex items-center gap-3 flex-wrap justify-center">
        <button
          v-if="profileStore.reconnectCredentials && !autoReconnecting"
          type="button"
          class="h-11 px-5 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary font-label text-label-lg"
          @click="attemptReconnect"
        >
          {{ DARIJA.gameplay.retryReconnect }}
        </button>
        <NuxtLink
          to="/"
          class="h-11 px-6 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary inline-flex items-center font-label text-label-lg"
        >
          {{ DARIJA.nav.returnToMenu }}
        </NuxtLink>
      </div>
    </div>

    <template v-else>
      <!-- Live Visual / Trade Notification Toast -->
      <div
        v-if="animationPresentation.bannerToast && !animationPresentation.policeAlert?.active"
        data-testid="live-banner-toast"
        class="pointer-events-none fixed top-3 left-1/2 lg:left-[37.5%] -translate-x-1/2 z-40 px-4 py-1.5 rounded-full backdrop-blur-md border shadow-xl font-label text-label-sm"
        :class="{
          'bg-dark-surface-container/95 border-golden-yellow text-golden-yellow': animationPresentation.bannerToast.tone === 'gold',
          'bg-emerald-green/95 border-cream-white text-white': animationPresentation.bannerToast.tone === 'emerald',
          'bg-light-error/95 border-cream-white text-white': animationPresentation.bannerToast.tone === 'red',
          'bg-royal-blue/95 border-cream-white text-white': animationPresentation.bannerToast.tone === 'blue',
        }"
      >
        {{ animationPresentation.bannerToast.text }}
      </div>

      <!-- Feedback Toast -->
      <div
        v-if="gameStore.lastError || mpStore.actionFeedback"
        role="alert"
        class="fixed top-3 right-3 z-50 rounded-lg bg-light-error text-light-on-error px-3.5 py-2 shadow-2xl font-label text-label-sm max-w-xs"
      >
        {{ gameStore.lastError || mpStore.actionFeedback }}
      </div>

      <!-- Two-Column Arena: Left (~75%) Maximal Square Board + Right (~25%) Contextual HUD Sidebar -->
      <main class="relative z-10 flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(340px,1fr)]">
        <!-- LEFT: Maximal Centered Monopoly Board -->
        <section
          data-testid="board-arena"
          class="relative min-w-0 min-h-0 flex items-center justify-center p-1 sm:p-1.5 lg:h-dvh"
        >
          <!-- Spectator Mode Pill (floats cleanly without stealing board space) -->
          <div
            v-if="mpStore.isSpectator"
            data-testid="spectator-banner"
            class="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-full bg-royal-blue/90 border border-golden-yellow/70 text-[11px] text-cream-white font-label shadow-lg"
          >
            {{ DARIJA.multiplayer.spectatorBanner }}
          </div>

          <GameBoard
            :game-state="gs"
            :selected-space-id="boardSelectedSpaceId"
            @select-space="openPropertyPanel($event)"
          />
        </section>

        <!-- RIGHT: Contextual Controls & Information Sidebar -->
        <aside
          data-testid="right-sidebar"
          class="relative flex flex-col min-h-0 bg-dark-surface-container/95 backdrop-blur-md border-t lg:border-t-0 lg:border-l border-dark-outline-variant/80 lg:h-dvh shadow-2xl"
        >
          <!-- 1. FIXED TOP SECTION: Compact Logo, Room Code, Sound/Settings Icons & 8 Player Avatars -->
          <div class="shrink-0 px-2.5 pt-2 pb-2 border-b border-dark-outline-variant/60 flex flex-col gap-2">
            <div class="flex items-center justify-between gap-1.5">
              <div class="flex items-center gap-1.5 min-w-0">
                <div class="w-7 h-7 rounded-lg bg-golden-yellow/15 border border-golden-yellow/50 flex items-center justify-center shrink-0">
                  <Crown class="w-4 h-4 text-golden-yellow" />
                </div>
                <div class="min-w-0">
                  <span class="font-headline text-[15px] text-golden-yellow tracking-wide leading-none block truncate">
                    MAGHRIB
                  </span>
                  <span class="font-mono text-[10px] text-dark-on-surface-variant tabular-nums block leading-tight">
                    {{ DARIJA.gameplay.roundLabel(gs.round, formattedClock) }}
                  </span>
                </div>
              </div>

              <div class="flex items-center gap-1 shrink-0">
                <!-- Online Room Code Pill -->
                <button
                  v-if="gs.mode === 'online' && lobbyStore.room?.roomCode"
                  type="button"
                  data-testid="sidebar-room-code"
                  :title="DARIJA.multiplayer.copyCode"
                  class="inline-flex items-center gap-1 h-7 px-2 rounded-full bg-dark-surface-container-low border border-dark-outline-variant hover:border-golden-yellow font-mono text-[11px] text-golden-yellow transition-colors"
                  @click="copyRoomCode"
                >
                  <span>{{ lobbyStore.room.roomCode }}</span>
                  <Check v-if="copiedRoomCode" class="w-3 h-3 text-dark-primary" />
                  <Copy v-else class="w-3 h-3 opacity-75" />
                </button>

                <ConnectionStatusBadge
                  v-if="gs.mode === 'online'"
                  :status="mpStore.status"
                  :latency-ms="mpStore.latencyMs"
                  :is-host="lobbyStore.isHost"
                />

                <button
                  type="button"
                  data-testid="quick-mute-btn"
                  :aria-label="settingsStore.muted ? DARIJA.settings.unmuteAudio : DARIJA.settings.muteAudio"
                  :title="settingsStore.muted ? DARIJA.settings.unmuteAudio : DARIJA.settings.muteAudio"
                  class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-dark-surface-container-high border border-dark-outline-variant transition-colors"
                  :class="settingsStore.muted ? 'text-vibrant-red border-vibrant-red/60' : 'text-dark-primary hover:text-golden-yellow'"
                  @click="settingsStore.toggleMute()"
                >
                  <VolumeX v-if="settingsStore.muted" class="w-4 h-4" />
                  <Volume2 v-else class="w-4 h-4" />
                </button>

                <button
                  type="button"
                  :aria-label="DARIJA.nav.settings"
                  :title="DARIJA.nav.settings"
                  class="inline-flex items-center justify-center w-8 h-8 rounded-full bg-dark-surface-container-high text-cream-white border border-dark-outline-variant hover:text-golden-yellow transition-colors"
                  @click="gameStore.activeModal = 'settings'"
                >
                  <Settings class="w-4 h-4" />
                </button>
              </div>
            </div>

            <!-- Compact 8-Player Avatar Strip -->
            <CompactPlayerAvatars
              :players="gs.players"
              :active-player-id="gs.phase !== 'GAME_OVER' ? currentPlayer?.id : undefined"
              :selected-player-id="selectedAvatarPlayerId"
              :local-player-id="localId"
              @select-player="openPlayerPanel"
            />

            <!-- Always-Visible Personal Statistics Card -->
            <section
              v-if="localPlayer"
              data-testid="my-personal-stats"
              class="rounded-xl bg-dark-surface-container-low/95 border border-dark-outline-variant/80 px-2.5 py-1.5 flex flex-col gap-1.5 shadow-md"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <img
                    :src="CHARACTERS[localPlayer.characterId].image"
                    :alt="localPlayer.name"
                    class="w-7 h-7 rounded-full object-cover object-top border-2 shrink-0"
                    :style="{ borderColor: localPlayer.color }"
                  />
                  <span
                    class="font-headline text-[14px] leading-none truncate"
                    :style="{ color: localPlayer.color }"
                  >
                    {{ localPlayer.name }}
                  </span>
                </div>

                <div class="inline-flex items-center gap-1 shrink-0 px-2 py-0.5 rounded-full bg-deep-navy border border-golden-yellow/40">
                  <Coins class="w-3.5 h-3.5 text-golden-yellow shrink-0" />
                  <span class="font-label text-[10px] text-dark-on-surface-variant">{{ DARIJA.gameplay.balance }}:</span>
                  <span
                    data-testid="my-stats-cash"
                    class="font-mono text-[12px] font-bold text-golden-yellow tabular-nums"
                  >
                    {{ formatDH(localPlayer.cash) }}
                  </span>
                </div>
              </div>

              <div class="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  data-testid="my-stats-properties"
                  class="flex items-center justify-center gap-1 py-1 px-1.5 rounded-md bg-deep-navy/85 border border-dark-outline-variant/70 hover:border-golden-yellow transition-colors cursor-pointer"
                  :title="DARIJA.gameplay.myProperties"
                  @click="openMyPortfolio"
                >
                  <Building2 class="w-3 h-3 text-golden-yellow shrink-0" />
                  <span class="font-label text-[10px] text-dark-on-surface-variant truncate">{{ DARIJA.gameplay.properties }}:</span>
                  <span class="font-mono text-[11px] font-bold text-cream-white tabular-nums">{{ localStats.properties }}</span>
                </button>

                <div
                  data-testid="my-stats-houses"
                  class="flex items-center justify-center gap-1 py-1 px-1.5 rounded-md bg-deep-navy/85 border border-dark-outline-variant/60"
                >
                  <Home class="w-3 h-3 text-emerald-green shrink-0" />
                  <span class="font-label text-[10px] text-dark-on-surface-variant truncate">Dyor:</span>
                  <span class="font-mono text-[11px] font-bold text-dark-primary tabular-nums">{{ localStats.houses }}</span>
                </div>

                <div
                  data-testid="my-stats-hotels"
                  class="flex items-center justify-center gap-1 py-1 px-1.5 rounded-md bg-deep-navy/85 border border-dark-outline-variant/60"
                >
                  <Hotel class="w-3 h-3 text-vibrant-red shrink-0" />
                  <span class="font-label text-[10px] text-dark-on-surface-variant truncate">Hotels:</span>
                  <span class="font-mono text-[11px] font-bold text-golden-yellow tabular-nums">{{ localStats.hotels }}</span>
                </div>
              </div>
            </section>
          </div>

          <!-- 2. FIXED GAMEPLAY CONTROLS: Turn Indicator, Dice, Rmi zher, Sali nobtek, Quick Actions -->
          <div class="shrink-0 px-2.5 py-2 border-b border-dark-outline-variant/60 bg-dark-surface-container-low/55 flex flex-col gap-2">
            <!-- Turn Status Row -->
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5 min-w-0">
                <span
                  v-if="currentPlayer"
                  class="w-2.5 h-2.5 rounded-full shrink-0"
                  :style="{ backgroundColor: currentPlayer.color }"
                />
                <span
                  class="font-label text-[12px] truncate"
                  :class="currentPlayer?.id === localId && !currentPlayer?.isAI ? 'text-dark-primary font-bold' : 'text-cream-white'"
                >
                  {{
                    currentPlayer?.id === localId && !currentPlayer?.isAI
                      ? DARIJA.gameplay.yourTurn
                      : DARIJA.gameplay.waitingTurn(currentPlayer?.name ?? '')
                  }}
                </span>
                <span
                  v-if="gameStore.aiThinking"
                  class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-golden-yellow/20 border border-golden-yellow/60 text-golden-yellow font-label text-[10px] shrink-0"
                >
                  <Bot class="w-3 h-3" /> ...
                </span>
              </div>
            </div>

            <!-- Dice + Roll / End Turn Primary Row -->
            <div class="flex items-center gap-2">
              <div class="shrink-0 scale-90 origin-left -mr-1">
                <DicePair
                  :die1="animationPresentation.displayedDice?.die1 ?? 4"
                  :die2="animationPresentation.displayedDice?.die2 ?? 3"
                  :rolling="animationPresentation.diceRolling"
                />
              </div>

              <button
                type="button"
                data-testid="btn-roll-dice"
                :disabled="!validActions.includes('ROLL_DICE') || animationPresentation.isAnimating"
                class="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg bg-light-primary text-light-on-primary border-b-[3px] border-dark-on-primary shadow-md transition-all duration-state-change hover:brightness-110 active:translate-y-0.5 disabled:opacity-35 disabled:pointer-events-none font-label text-label-sm"
                @click="handleRollDice"
              >
                <Dices class="w-4 h-4 shrink-0" />
                <span class="truncate">{{ gs.canRollAgain ? DARIJA.gameplay.rollDoublesAgain : DARIJA.gameplay.rollDice }}</span>
              </button>

              <button
                type="button"
                data-testid="btn-end-turn"
                :disabled="!validActions.includes('END_TURN') || animationPresentation.isAnimating"
                class="inline-flex items-center justify-center gap-1 h-10 px-3 rounded-lg bg-light-error text-light-on-error border-b-[3px] border-dark-error/40 shadow-md transition-all duration-state-change hover:brightness-110 active:translate-y-0.5 disabled:opacity-35 disabled:pointer-events-none font-label text-label-sm shrink-0"
                @click="gameStore.dispatchAction({ type: 'END_TURN' })"
              >
                <SkipForward class="w-4 h-4 shrink-0" />
                <span>{{ DARIJA.gameplay.endTurn }}</span>
              </button>
            </div>

            <!-- Secondary & Phase Quick Actions Row -->
            <div class="flex items-center gap-1.5 flex-wrap">
              <button
                v-if="validActions.includes('BUY_PROPERTY') && currentPlayer && !animationPresentation.isAnimating"
                type="button"
                data-testid="btn-buy-property"
                class="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-md bg-golden-yellow text-dark-on-secondary border-b-2 border-light-secondary shadow font-label text-[11px]"
                @click="gameStore.dispatchAction({ type: 'BUY_PROPERTY', spaceId: currentPlayer.position })"
              >
                <Building class="w-3.5 h-3.5" />
                <span>{{ DARIJA.gameplay.buyForPrice(BOARD_SPACES[currentPlayer.position]?.price ?? 0) }}</span>
              </button>

              <button
                v-if="validActions.includes('DECLINE_PROPERTY') && currentPlayer && !animationPresentation.isAnimating"
                type="button"
                data-testid="btn-decline-property"
                class="inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant font-label text-[11px]"
                @click="gameStore.dispatchAction({ type: 'DECLINE_PROPERTY', spaceId: currentPlayer.position })"
              >
                <Gavel class="w-3.5 h-3.5 text-golden-yellow" />
                <span>{{ DARIJA.gameplay.auction }}</span>
              </button>

              <button
                type="button"
                :disabled="!validActions.includes('PROPOSE_TRADE')"
                class="inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant hover:bg-dark-surface-bright disabled:opacity-35 disabled:pointer-events-none font-label text-[11px]"
                @click="openTradeWith()"
              >
                <ArrowLeftRight class="w-3.5 h-3.5 text-dark-tertiary" />
                <span>{{ DARIJA.trading.title }}</span>
              </button>

              <button
                type="button"
                data-testid="btn-my-properties"
                class="inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant hover:border-golden-yellow font-label text-[11px]"
                @click="openMyPortfolio"
              >
                <FolderOpen class="w-3.5 h-3.5 text-golden-yellow" />
                <span>{{ DARIJA.gameplay.myProperties }} ({{ localOwnedCount }})</span>
              </button>

              <HintIcon
                :title="DARIJA.tooltips.diceTitle"
                :text="DARIJA.tooltips.diceBody"
                position="bottom"
              />

              <!-- Mobile Drawer Expand / Collapse Toggle -->
              <button
                type="button"
                data-testid="mobile-drawer-toggle"
                class="lg:hidden ml-auto inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-deep-navy border border-dark-outline-variant text-golden-yellow font-label text-[11px]"
                @click="mobileSheetExpanded = !mobileSheetExpanded"
              >
                <component :is="mobileSheetExpanded ? ChevronDown : ChevronUp" class="w-3.5 h-3.5" />
                <span>{{ mobileSheetExpanded ? DARIJA.nav.close : 'Ma3loumat' }}</span>
              </button>
            </div>

            <!-- Debt Resolution Quick Return Banner when managing portfolio in debt -->
            <button
              v-if="gs.phase === 'DEBT_RESOLUTION' && managingDebtPortfolio"
              type="button"
              class="w-full h-8 px-3 rounded-md bg-vibrant-red text-white font-label text-[11px] flex items-center justify-center gap-1.5 shadow animate-pulse"
              @click="managingDebtPortfolio = false"
            >
              <span>Rje3 l khlass din ({{ formatDH(gs.pendingDebt?.amount ?? 0) }})</span>
            </button>
          </div>

          <!-- 3. DYNAMIC CONTEXTUAL INFORMATION AREA (Only this area scrolls!) -->
          <div
            data-testid="contextual-info-area"
            class="flex-1 min-h-0 overflow-y-auto px-2.5 py-2.5"
            :class="
              mobileSheetExpanded
                ? 'fixed inset-x-0 bottom-0 z-40 h-[65dvh] rounded-t-2xl bg-dark-surface-container border-t-2 border-golden-yellow shadow-2xl lg:static lg:h-auto lg:rounded-none lg:border-t-0 lg:bg-transparent lg:shadow-none'
                : ''
            "
          >
            <!-- Mobile Sheet Header Handle -->
            <div v-if="mobileSheetExpanded" class="lg:hidden flex items-center justify-between pb-2 mb-2 border-b border-dark-outline-variant/60">
              <span class="w-10 h-1 rounded-full bg-dark-outline mx-auto" />
              <button
                type="button"
                class="text-[11px] font-label text-golden-yellow px-2 py-0.5 rounded bg-dark-surface-container-high"
                @click="mobileSheetExpanded = false"
              >
                {{ DARIJA.nav.close }}
              </button>
            </div>

            <Transition
              mode="out-in"
              enter-active-class="transition duration-150 ease-out"
              enter-from-class="opacity-0 translate-y-1"
              enter-to-class="opacity-100 translate-y-0"
              leave-active-class="transition duration-100 ease-in"
              leave-from-class="opacity-100 translate-y-0"
              leave-to-class="opacity-0 -translate-y-1"
            >
              <!-- PANEL A: Selected Player Details (or Own Portfolio) -->
              <PlayerDetailsPanel
                v-if="activePanel.kind === 'player' && selectedPanelPlayer"
                :key="`player-${selectedPanelPlayer.id}`"
                :game-state="gs"
                :player="selectedPanelPlayer"
                :is-local-player="selectedPanelPlayer.id === localId"
                :is-active-turn="currentPlayer?.id === selectedPanelPlayer.id && gs.phase !== 'GAME_OVER'"
                :can-manage="canManageProperties"
                :can-trade-with-player="validActions.includes('PROPOSE_TRADE')"
                :can-go-back="panelHistory.length > 0"
                @back="handlePanelBack"
                @close="handlePanelClose"
                @select-space="openPropertyPanel($event)"
                @trade-with="openTradeWith($event)"
                @build="(spaceId) => gameStore.dispatchAction({ type: 'BUILD_HOUSE', spaceId })"
                @sell="(spaceId) => gameStore.dispatchAction({ type: 'SELL_HOUSE', spaceId })"
                @mortgage="(spaceId) => gameStore.dispatchAction({ type: 'MORTGAGE_PROPERTY', spaceId })"
                @unmortgage="(spaceId) => gameStore.dispatchAction({ type: 'UNMORTGAGE_PROPERTY', spaceId })"
              />

              <!-- PANEL B: Selected Board Property / Space Information -->
              <PropertyInfoPanel
                v-else-if="activePanel.kind === 'property'"
                :key="`prop-${activePanel.spaceId}`"
                :game-state="gs"
                :space-id="activePanel.spaceId"
                :local-player-id="localId"
                :can-manage="canManageProperties"
                :can-buy-here="validActions.includes('BUY_PROPERTY') && currentPlayer?.position === activePanel.spaceId"
                :can-decline-here="validActions.includes('DECLINE_PROPERTY') && currentPlayer?.position === activePanel.spaceId"
                :can-trade-with-owner="validActions.includes('PROPOSE_TRADE')"
                :can-go-back="panelHistory.length > 0"
                @back="handlePanelBack"
                @close="handlePanelClose"
                @select-space="openPropertyPanel($event, false)"
                @select-player="openPlayerPanel($event)"
                @trade-with="openTradeWith($event)"
                @build="(spaceId) => gameStore.dispatchAction({ type: 'BUILD_HOUSE', spaceId })"
                @sell="(spaceId) => gameStore.dispatchAction({ type: 'SELL_HOUSE', spaceId })"
                @mortgage="(spaceId) => gameStore.dispatchAction({ type: 'MORTGAGE_PROPERTY', spaceId })"
                @unmortgage="(spaceId) => gameStore.dispatchAction({ type: 'UNMORTGAGE_PROPERTY', spaceId })"
                @buy-here="(spaceId) => gameStore.dispatchAction({ type: 'BUY_PROPERTY', spaceId })"
                @decline-here="(spaceId) => gameStore.dispatchAction({ type: 'DECLINE_PROPERTY', spaceId })"
              />

              <!-- PANEL C: Default View — Activity Feed & Contextual Hints -->
              <div v-else key="feed" class="flex flex-col gap-2.5 h-full">
                <!-- Dismissible Guided Tutorial -->
                <div
                  v-if="settingsStore.guidedTutorial && gs.round <= 2"
                  class="rounded-lg bg-deep-navy/90 border border-golden-yellow/60 px-2.5 py-2 flex items-start justify-between gap-2 text-[11.5px] text-cream-white"
                >
                  <span>
                    <strong class="text-golden-yellow font-label">Nasiha:</strong>
                    Clicki 3la ay l3ab l-fou9 wla ay 3a9ar f tawila bach tchouf tafasilo.
                  </span>
                  <button
                    type="button"
                    class="font-label text-[11px] text-golden-yellow shrink-0 hover:underline"
                    @click="settingsStore.guidedTutorial = false; settingsStore.persist()"
                  >
                    {{ DARIJA.gameplay.dismiss }}
                  </button>
                </div>

                <!-- Live Activity Feed -->
                <section class="flex-1 flex flex-col gap-1.5 min-h-[160px]">
                  <header class="flex items-center justify-between pb-1 border-b border-dark-outline-variant/60">
                    <div class="flex items-center gap-1.5">
                      <ScrollText class="w-3.5 h-3.5 text-dark-tertiary" />
                      <h3 class="font-title text-[13px] text-golden-yellow">{{ DARIJA.gameplay.activityFeed }}</h3>
                    </div>
                    <span class="font-label text-[10px] text-dark-on-surface-variant">{{ DARIJA.gameplay.liveLog }}</span>
                  </header>

                  <ul class="flex flex-col gap-1 pr-0.5" data-testid="activity-feed">
                    <li
                      v-for="entry in gs.logs"
                      :key="entry.id"
                      class="text-[12px] leading-snug py-1 pl-2 border-b border-dark-outline-variant/20 border-l-2 rounded-r bg-dark-surface-container-low/40"
                      :style="{ borderLeftColor: playerColor(entry.actorId) ?? 'transparent' }"
                      :class="{
                        'text-dark-primary': entry.tone === 'gain',
                        'text-dark-error': entry.tone === 'loss' || entry.tone === 'alert',
                        'text-golden-yellow': entry.tone === 'build',
                        'text-cream-white': entry.tone === 'info',
                      }"
                    >
                      <span class="font-mono text-[10px] text-dark-outline mr-1.5">D{{ entry.round }}</span>
                      <span>{{ entry.text }}</span>
                    </li>
                  </ul>
                </section>
              </div>
            </Transition>
          </div>
        </aside>
      </main>

      <!-- Phase-Driven Modals (wait until dice/token/police board animation completes so board stays unobstructed) -->
      <PropertyPurchaseModal
        :game-state="gs"
        v-if="gs.phase === 'PROPERTY_DECISION' && currentPlayer && !animationPresentation.isAnimating"
        :space-id="currentPlayer.position"
        :player="currentPlayer"
        :can-act="currentPlayer.id === localId && !currentPlayer.isAI"
        :auction-enabled="gs.rules.auctionOnDecline"
        @buy="gameStore.dispatchAction({ type: 'BUY_PROPERTY', spaceId: currentPlayer.position })"
        @auction="gameStore.dispatchAction({ type: 'DECLINE_PROPERTY', spaceId: currentPlayer.position })"
      />

      <AuctionModal
        v-else-if="gs.phase === 'AUCTION' && gs.auction && !animationPresentation.isAnimating"
        :game-state="gs"
        :auction="gs.auction"
        :local-player-id="localId"
        @bid="(amount, pid) => gameStore.dispatchAction({ type: 'PLACE_BID', amount }, pid)"
        @pass="(pid) => gameStore.dispatchAction({ type: 'PASS_AUCTION' }, pid)"
        @timeout="gameStore.dispatchAction({ type: 'RESOLVE_AUCTION_TIMEOUT' })"
      />

      <CardRevealModal
        v-else-if="gs.phase === 'CARD_REVEAL' && gs.activeCard && activeCardPlayer && !animationPresentation.isAnimating"
        :card="gs.activeCard.card"
        :player="activeCardPlayer"
        :can-act="activeCardPlayer.id === localId && !activeCardPlayer.isAI"
        @acknowledge="gameStore.dispatchAction({ type: 'ACKNOWLEDGE_CARD' })"
      />

      <JailModal
        v-else-if="gs.phase === 'JAIL_DECISION' && currentPlayer && !animationPresentation.isAnimating"
        :player="currentPlayer"
        :can-act="currentPlayer.id === localId && !currentPlayer.isAI"
        @roll="gameStore.dispatchAction({ type: 'JAIL_ROLL' })"
        @pay-bail="gameStore.dispatchAction({ type: 'JAIL_PAY_BAIL' })"
        @use-card="gameStore.dispatchAction({ type: 'JAIL_USE_CARD' })"
      />

      <DebtResolutionModal
        v-else-if="gs.phase === 'DEBT_RESOLUTION' && gs.pendingDebt && debtorPlayer && !managingDebtPortfolio && !animationPresentation.isAnimating"
        :game-state="gs"
        :debt="gs.pendingDebt"
        :can-act="debtorPlayer.id === localId && !debtorPlayer.isAI"
        @open-portfolio="managingDebtPortfolio = true; openMyPortfolio()"
        @pay-debt="gameStore.dispatchAction({ type: 'PAY_DEBT' })"
        @bankrupt="gameStore.dispatchAction({ type: 'DECLARE_BANKRUPTCY' })"
      />

      <!-- Trade Modal (Propose, Pending/Cancel, OR Incoming Offer / Counteroffer) -->
      <TradeModal
        v-if="(gameStore.activeModal === 'trade' || (gs.activeTrade && gs.activeTrade.toPlayerId === localId && gs.activeTrade.status === 'pending' && !animationPresentation.isAnimating)) && localId"
        :game-state="gs"
        :local-player-id="localId"
        :incoming-trade="gs.activeTrade"
        :initial-partner-id="tradePartnerId"
        @close="gameStore.activeModal = null; tradePartnerId = null"
        @propose="(offer) => { gameStore.dispatchAction({ type: 'PROPOSE_TRADE', offer }); gameStore.activeModal = null; tradePartnerId = null }"
        @respond="(tradeId, decision, counterOffer) => { gameStore.dispatchAction({ type: 'RESPOND_TRADE', tradeId, decision, counterOffer }, localId ?? undefined); gameStore.activeModal = null; tradePartnerId = null }"
        @cancel="(tradeId) => { gameStore.dispatchAction({ type: 'CANCEL_TRADE', tradeId }, localId ?? undefined); gameStore.activeModal = null; tradePartnerId = null }"
      />

      <!-- Settings Modal -->
      <SettingsModal
        v-if="gameStore.activeModal === 'settings'"
        :in-game="true"
        @close="gameStore.activeModal = null"
        @save-exit="handleSaveExit"
        @restart="handleRestart"
        @main-menu="handleMainMenu"
      />

      <!-- Victory Modal -->
      <VictoryModal
        v-if="gs.phase === 'GAME_OVER'"
        :game-state="gs"
        @play-again="handleRestart"
        @main-menu="handleMainMenu"
      />

      <!-- Online Disconnection / Reconnection Overlay -->
      <DisconnectNoticeModal
        v-if="gs.mode === 'online'"
        :is-host="lobbyStore.isHost"
        :disconnected-guests="mpStore.disconnectedGuests"
        :late-join-requests="mpStore.lateJoinRequests"
        :game-paused="mpStore.gamePausedForDisconnect"
        :host-unavailable-reason="mpStore.hostUnavailableReason"
        :reconnecting="mpStore.status === 'reconnecting'"
        @replace-with-a-i="(pid) => mpStore.replaceDisconnectedGuestWithAI(pid)"
        @toggle-pause="(p) => mpStore.togglePauseForDisconnect(p)"
        @resolve-late-join="(id, dec) => mpStore.resolveLateJoin(id, dec)"
        @return-home="handleMainMenu"
      />
    </template>
  </div>
</template>
