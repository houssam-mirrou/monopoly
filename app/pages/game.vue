<script setup lang="ts">
import { animationPresentation } from '~/animations/animationState'
import { BOARD_SPACES, COLOR_GROUP_META } from '~/data/board'
import { calculateRent } from '~/engine/boardEngine'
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
import PlayerHudCard from '~/components/players/PlayerHudCard.vue'
import ConnectionStatusBadge from '~/components/multiplayer/ConnectionStatusBadge.vue'
import HintIcon from '~/components/ui/HintIcon.vue'
import PropertyPurchaseModal from '~/components/modals/PropertyPurchaseModal.vue'
import AuctionModal from '~/components/modals/AuctionModal.vue'
import CardRevealModal from '~/components/modals/CardRevealModal.vue'
import JailModal from '~/components/modals/JailModal.vue'
import DebtResolutionModal from '~/components/modals/DebtResolutionModal.vue'
import PropertyPortfolioModal from '~/components/properties/PropertyPortfolioModal.vue'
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
  Gavel,
  ArrowLeftRight,
  SkipForward,
  Bot,
  Volume2,
  VolumeX,
} from 'lucide-vue-next'

const gameStore = useGameStore()
const lobbyStore = useLobbyStore()
const mpStore = useMultiplayerStore()
const profileStore = useProfileStore()
const settingsStore = useSettingsStore()

const showFeed = ref(true)
const elapsedSeconds = ref(0)
const autoReconnecting = ref(false)
const reconnectError = ref('')
let clockTimer: ReturnType<typeof setInterval> | null = null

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
    reconnectError.value = err instanceof Error ? err.message : 'Unable to reconnect to room.'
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
})

const gs = computed(() => gameStore.state)
const currentPlayer = computed(() => gameStore.currentPlayer)
const localId = computed(() => gameStore.localControlledPlayerId)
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

const selectedSpace = computed(() => BOARD_SPACES[gameStore.selectedSpaceId] ?? BOARD_SPACES[39]!)
const selectedSpaceProp = computed(() => gs.value?.properties[selectedSpace.value.id])
const selectedSpaceOwner = computed(() => {
  const ownerId = selectedSpaceProp.value?.ownerId
  if (!ownerId || !gs.value) return null
  return gs.value.players.find((p) => p.id === ownerId) ?? null
})
const selectedGroupMeta = computed(() =>
  selectedSpace.value.colorGroup ? COLOR_GROUP_META[selectedSpace.value.colorGroup] : null,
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

const leftPlayers = computed(() => {
  const players = gs.value?.players ?? []
  const split = Math.ceil(players.length / 2)
  return players.slice(0, split)
})
const rightPlayers = computed(() => {
  const players = gs.value?.players ?? []
  const split = Math.ceil(players.length / 2)
  return players.slice(split)
})
const compactHudMode = computed(() => (gs.value?.players.length ?? 0) > 4)

function playerColor(id?: string): string | undefined {
  if (!id || !gs.value) return undefined
  return gs.value.players.find((p) => p.id === id)?.color
}

function handleRollDice() {
  audioService.playSfx('dice')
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
    class="relative min-h-screen w-full overflow-x-clip bg-gradient-to-br from-dark-surface-container-lowest via-deep-navy to-dark-surface-container-low flex flex-col justify-between p-2 sm:p-3 pb-24 lg:pb-3 gap-2"
    :class="settingsStore.largeText ? 'text-[16px]' : ''"
  >
    <!-- Missing Game / Auto-Reconnect Guard -->
    <div v-if="!gs" class="m-auto max-w-md w-full rounded-xl bg-dark-surface-container border-2 border-golden-yellow p-8 text-center flex flex-col items-center gap-4 shadow-2xl">
      <h1 class="font-headline text-headline-lg text-golden-yellow">
        {{ autoReconnecting ? `Reconnecting to ${profileStore.reconnectCredentials?.roomCode}...` : 'No Active Match' }}
      </h1>
      <p class="font-body text-body-md text-dark-on-surface-variant">
        <template v-if="autoReconnecting">
          Restoring your WebRTC session and syncing the authoritative board state.
        </template>
        <template v-else-if="reconnectError">
          {{ reconnectError }}
        </template>
        <template v-else>
          Start a new Solo AI, Local Pass &amp; Play, or Online Multiplayer match from the menu.
        </template>
      </p>
      <div class="flex items-center gap-3 flex-wrap justify-center">
        <button
          v-if="profileStore.reconnectCredentials && !autoReconnecting"
          type="button"
          class="h-11 px-5 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary font-label text-label-lg"
          @click="attemptReconnect"
        >
          Retry Reconnect
        </button>
        <NuxtLink
          to="/"
          class="h-11 px-6 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary inline-flex items-center font-label text-label-lg"
        >
          Return to Main Menu
        </NuxtLink>
      </div>
    </div>

    <template v-else>
      <!-- Top Utility Bar -->
      <header class="relative z-20 flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 flex-wrap">
          <div class="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-dark-surface-container/95 backdrop-blur-md border border-dark-outline-variant shadow-md">
            <Crown class="w-4 h-4 text-golden-yellow" />
            <span class="font-headline text-title-md sm:text-title-lg text-golden-yellow">MONOPOLY: EMPIRE CITY</span>
          </div>

          <span class="px-3 py-1.5 rounded-full bg-dark-surface-container/95 border border-dark-outline-variant font-mono text-mono-md text-cream-white tabular-nums">
            ROUND {{ gs.round }} · {{ formattedClock }}
          </span>

          <ConnectionStatusBadge
            v-if="gs.mode === 'online'"
            :status="mpStore.status"
            :latency-ms="mpStore.latencyMs"
            :is-host="lobbyStore.isHost"
            :room-code="lobbyStore.room?.roomCode"
          />

          <span
            v-if="gameStore.aiThinking"
            class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-golden-yellow/20 border border-golden-yellow text-golden-yellow font-label text-label-sm"
          >
            <Bot class="w-3.5 h-3.5" /> AI Thinking...
          </span>
        </div>

        <div class="flex items-center gap-2">
          <div class="inline-flex items-center gap-1">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md hover:bg-dark-surface-bright font-label text-label-sm sm:text-label-lg"
              @click="gameStore.activeModal = 'portfolio'"
            >
              <FolderOpen class="w-4 h-4 text-golden-yellow" />
              <span>Portfolio ({{ localOwnedCount }})</span>
            </button>
            <HintIcon
              title="Portfolio & Construction"
              text="View your properties, build Houses or Hotels when you hold a monopoly, or mortgage properties to raise cash."
              position="bottom"
            />
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md hover:bg-dark-surface-bright font-label text-label-sm sm:text-label-lg"
            @click="showFeed = !showFeed"
          >
            <ScrollText class="w-4 h-4 text-dark-tertiary" />
            <span class="hidden sm:inline">Activity Feed</span>
          </button>

          <button
            type="button"
            data-testid="quick-mute-btn"
            :aria-label="settingsStore.muted ? 'Unmute audio' : 'Mute audio'"
            :title="settingsStore.muted ? 'Unmute all audio' : 'Mute all audio'"
            class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high border border-dark-outline-variant shadow-md transition-colors"
            :class="settingsStore.muted ? 'text-vibrant-red border-vibrant-red/60' : 'text-dark-primary hover:text-golden-yellow'"
            @click="settingsStore.toggleMute()"
          >
            <VolumeX v-if="settingsStore.muted" class="w-5 h-5" />
            <Volume2 v-else class="w-5 h-5" />
          </button>

          <button
            type="button"
            aria-label="Open settings"
            class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md hover:text-golden-yellow"
            @click="gameStore.activeModal = 'settings'"
          >
            <Settings class="w-5 h-5" />
          </button>
        </div>
      </header>

      <!-- Guided Tutorial & Visual Event Banner -->
      <div
        v-if="settingsStore.guidedTutorial && gs.round <= 2"
        class="relative z-20 max-w-4xl mx-auto w-full px-3.5 py-2 rounded-lg bg-deep-navy/95 border border-golden-yellow/70 flex items-center justify-between gap-3 text-body-sm text-cream-white"
      >
        <span>
          <strong class="text-golden-yellow font-label">Tip:</strong>
          Roll Dice to move clockwise across the 40-space board. Tap any tile to inspect its rent schedule or mortgage value.
        </span>
        <button
          type="button"
          class="font-label text-label-sm text-golden-yellow shrink-0 hover:underline"
          @click="settingsStore.guidedTutorial = false; settingsStore.persist()"
        >
          Dismiss
        </button>
      </div>

      <!-- Live Visual / Trade Notification Toast -->
      <div
        v-if="animationPresentation.bannerToast && !animationPresentation.policeAlert?.active"
        data-testid="live-banner-toast"
        class="pointer-events-none fixed top-14 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full backdrop-blur-md border shadow-xl font-label text-label-sm"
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
        class="fixed top-16 right-4 z-40 rounded-lg bg-light-error text-light-on-error px-4 py-2.5 shadow-2xl font-label text-label-sm"
      >
        {{ gameStore.lastError || mpStore.actionFeedback }}
      </div>

      <!-- Main Arena -->
      <main class="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-center my-auto">
        <!-- Left HUD Column (Up to 4 Players on Desktop) -->
        <aside class="lg:col-span-3 order-2 lg:order-1 flex flex-col justify-between gap-2.5 self-stretch">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            <PlayerHudCard
              v-for="p in leftPlayers"
              :key="p.id"
              :player="p"
              :game-state="gs"
              :compact="compactHudMode"
              :is-active-turn="currentPlayer?.id === p.id && gs.phase !== 'GAME_OVER'"
              :is-local-player="p.id === localId"
            />
          </div>

          <!-- Selected Space Quick Deed Card -->
          <article class="rounded-xl bg-cream-white text-light-on-surface border-2 border-golden-yellow p-3.5 shadow-2xl flex flex-col gap-2">
            <header
              class="rounded-md px-3 py-2 flex items-center justify-between"
              :class="selectedGroupMeta ? `${selectedGroupMeta.bgClass} ${selectedGroupMeta.textClass}` : 'bg-deep-navy text-cream-white'"
            >
              <div class="min-w-0">
                <h3 class="font-headline text-headline-md leading-none truncate">{{ selectedSpace.name }}</h3>
                <span class="font-label text-label-sm uppercase">
                  <template v-if="selectedSpaceOwner">
                    Owned by
                    <strong
                      class="px-1.5 py-0.5 rounded bg-deep-navy/85"
                      :style="{ color: selectedSpaceOwner.color }"
                    >
                      {{ selectedSpaceOwner.name }}
                    </strong>
                    {{ selectedSpaceProp?.mortgaged ? ' · Mortgaged' : '' }}
                  </template>
                  <template v-else>
                    {{
                      selectedSpace.price
                        ? `${selectedGroupMeta?.label ?? selectedSpace.type} · Unowned`
                        : selectedSpace.type.toUpperCase()
                    }}
                  </template>
                </span>
              </div>
              <span class="font-mono text-mono-lg tabular-nums shrink-0 ml-2">
                {{ selectedSpace.price ? `$${selectedSpace.price}` : selectedSpace.taxAmount ? `-$${selectedSpace.taxAmount}` : 'Event' }}
              </span>
            </header>

            <div v-if="selectedSpace.rents" class="grid grid-cols-2 gap-1 text-light-on-surface-variant font-body text-body-md">
              <span>Base Rent: <strong class="font-mono text-mono-md text-light-on-surface">${{ selectedSpace.rents[0] }}</strong></span>
              <span>Hotel: <strong class="font-mono text-mono-md text-light-on-surface">${{ selectedSpace.rents[5] }}</strong></span>
              <span v-if="selectedSpaceOwner" class="col-span-2 text-light-primary font-label text-label-sm">
                Current Rent: ${{ calculateRent(gs, selectedSpace.id, gs.lastDice?.total ?? 7) }}
              </span>
            </div>
            <p v-else class="font-body text-body-md text-light-on-surface-variant">
              {{ selectedSpace.description }}
            </p>
          </article>
        </aside>

        <!-- Center Board -->
        <section class="lg:col-span-6 order-1 lg:order-2 flex items-center justify-center">
          <GameBoard
            :game-state="gs"
            :selected-space-id="gameStore.selectedSpaceId"
            @select-space="gameStore.selectedSpaceId = $event"
          />
        </section>

        <!-- Right HUD Column (Up to 4 Players on Desktop) & Live Feed -->
        <aside class="lg:col-span-3 order-3 flex flex-col justify-between gap-2.5 self-stretch">
          <div v-if="rightPlayers.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            <PlayerHudCard
              v-for="p in rightPlayers"
              :key="p.id"
              :player="p"
              :game-state="gs"
              :compact="compactHudMode"
              :is-active-turn="currentPlayer?.id === p.id && gs.phase !== 'GAME_OVER'"
              :is-local-player="p.id === localId"
            />
          </div>

          <section
            v-if="showFeed"
            class="flex-1 rounded-lg bg-dark-surface-container/95 backdrop-blur-md border border-dark-outline-variant p-3.5 shadow-xl flex flex-col gap-2 min-h-[190px] max-h-[340px]"
          >
            <header class="flex items-center justify-between pb-1.5 border-b border-dark-outline-variant/60">
              <h3 class="font-title text-title-md text-golden-yellow">Activity Feed</h3>
              <span class="font-label text-label-sm text-dark-on-surface-variant">LIVE LOG</span>
            </header>
            <ul class="flex-1 flex flex-col gap-1.5 overflow-y-auto pr-1" data-testid="activity-feed">
              <li
                v-for="entry in gs.logs"
                :key="entry.id"
                class="text-body-md leading-snug py-0.5 pl-2 border-b border-dark-outline-variant/25 border-l-2"
                :style="{ borderLeftColor: playerColor(entry.actorId) ?? 'transparent' }"
                :class="{
                  'text-dark-primary': entry.tone === 'gain',
                  'text-dark-error': entry.tone === 'loss' || entry.tone === 'alert',
                  'text-golden-yellow': entry.tone === 'build',
                  'text-cream-white': entry.tone === 'info',
                }"
              >
                <span class="font-mono text-[11px] text-dark-outline mr-1.5">R{{ entry.round }}</span>
                <span>{{ entry.text }}</span>
              </li>
            </ul>
          </section>
        </aside>
      </main>

      <!-- Bottom Turn Control Dock (pinned smoothly at bottom on mobile & compact desktop) -->
      <footer class="fixed bottom-2 inset-x-2 lg:static z-30 flex items-center justify-center pointer-events-none">
        <div class="pointer-events-auto flex items-center gap-1.5 sm:gap-3 flex-wrap justify-center px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-dark-surface-container/95 backdrop-blur-md border-2 border-dark-outline-variant shadow-2xl max-w-full">
          <div class="pr-2 sm:pr-3 border-r border-dark-outline-variant">
            <DicePair
              :die1="gs.lastDice?.die1 ?? 4"
              :die2="gs.lastDice?.die2 ?? 3"
              :rolling="animationPresentation.diceRolling || gameStore.diceRolling"
            />
          </div>

          <!-- Roll Dice -->
          <div class="inline-flex items-center gap-1">
            <button
              type="button"
              data-testid="btn-roll-dice"
              :disabled="!validActions.includes('ROLL_DICE') || animationPresentation.isAnimating"
              class="inline-flex items-center gap-2 h-11 px-5 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-lg transition-transform duration-state-change hover:brightness-110 active:translate-y-0.5 disabled:opacity-40 disabled:pointer-events-none font-label text-label-lg"
              @click="handleRollDice"
            >
              <Dices class="w-5 h-5" />
              <span>{{ gs.canRollAgain ? 'Roll Doubles Again!' : 'Roll Dice' }}</span>
            </button>
            <HintIcon
              title="Dice & Doubles"
              text="Roll equal dice for a bonus turn — but 3 consecutive doubles triggers an immediate police arrest!"
            />
          </div>

          <!-- Quick Buy (when in PROPERTY_DECISION) -->
          <button
            v-if="validActions.includes('BUY_PROPERTY') && currentPlayer"
            type="button"
            data-testid="btn-buy-property"
            class="inline-flex items-center gap-2 h-11 px-4 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary shadow-md font-label text-label-lg"
            @click="gameStore.dispatchAction({ type: 'BUY_PROPERTY', spaceId: currentPlayer.position })"
          >
            <Building class="w-4 h-4" />
            <span>Buy ${{ BOARD_SPACES[currentPlayer.position]?.price }}</span>
          </button>

          <!-- Auction (when in PROPERTY_DECISION) -->
          <button
            v-if="validActions.includes('DECLINE_PROPERTY') && currentPlayer"
            type="button"
            data-testid="btn-decline-property"
            class="inline-flex items-center gap-1.5 h-11 px-4 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md font-label text-label-lg"
            @click="gameStore.dispatchAction({ type: 'DECLINE_PROPERTY', spaceId: currentPlayer.position })"
          >
            <Gavel class="w-4 h-4 text-golden-yellow" />
            <span>Auction</span>
          </button>

          <!-- Trade -->
          <div class="inline-flex items-center gap-1">
            <button
              type="button"
              :disabled="!validActions.includes('PROPOSE_TRADE')"
              class="inline-flex items-center gap-1.5 h-11 px-4 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md hover:bg-dark-surface-bright disabled:opacity-40 disabled:pointer-events-none font-label text-label-lg"
              @click="gameStore.activeModal = 'trade'"
            >
              <ArrowLeftRight class="w-4 h-4 text-dark-tertiary" />
              <span>Trade</span>
            </button>
            <HintIcon
              title="Trading"
              text="Negotiate cash, properties, and Get Out of Jail Free cards with any rival player or AI."
            />
          </div>

          <!-- End Turn -->
          <div class="inline-flex items-center gap-1">
            <button
              type="button"
              data-testid="btn-end-turn"
              :disabled="!validActions.includes('END_TURN') || animationPresentation.isAnimating"
              class="inline-flex items-center gap-1.5 h-11 px-4 rounded-md bg-light-error text-light-on-error border border-dark-error/40 shadow-md transition-transform duration-state-change hover:brightness-110 active:translate-y-0.5 disabled:opacity-40 disabled:pointer-events-none font-label text-label-lg"
              @click="gameStore.dispatchAction({ type: 'END_TURN' })"
            >
              <SkipForward class="w-4 h-4" />
              <span>End Turn</span>
            </button>
            <HintIcon
              title="End Turn"
              text="Pass the dice to the next player after finishing builds, trades, or mortgages."
            />
          </div>
        </div>
      </footer>

      <!-- Phase-Driven Modals (wait until dice/token/police board animation completes so board stays unobstructed) -->
      <PropertyPurchaseModal
        v-if="gs.phase === 'PROPERTY_DECISION' && currentPlayer && gameStore.activeModal !== 'portfolio' && !animationPresentation.isAnimating"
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
        v-else-if="gs.phase === 'DEBT_RESOLUTION' && gs.pendingDebt && debtorPlayer && gameStore.activeModal !== 'portfolio' && !animationPresentation.isAnimating"
        :game-state="gs"
        :debt="gs.pendingDebt"
        :can-act="debtorPlayer.id === localId && !debtorPlayer.isAI"
        @open-portfolio="gameStore.activeModal = 'portfolio'"
        @pay-debt="gameStore.dispatchAction({ type: 'PAY_DEBT' })"
        @bankrupt="gameStore.dispatchAction({ type: 'DECLARE_BANKRUPTCY' })"
      />

      <!-- Portfolio Modal -->
      <PropertyPortfolioModal
        v-if="gameStore.activeModal === 'portfolio' && localId"
        :game-state="gs"
        :player-id="localId"
        :can-manage="validActions.includes('BUILD_HOUSE') || validActions.includes('SELL_HOUSE') || validActions.includes('MORTGAGE_PROPERTY') || validActions.includes('UNMORTGAGE_PROPERTY')"
        @close="gameStore.activeModal = null"
        @build="(spaceId) => gameStore.dispatchAction({ type: 'BUILD_HOUSE', spaceId })"
        @sell="(spaceId) => gameStore.dispatchAction({ type: 'SELL_HOUSE', spaceId })"
        @mortgage="(spaceId) => gameStore.dispatchAction({ type: 'MORTGAGE_PROPERTY', spaceId })"
        @unmortgage="(spaceId) => gameStore.dispatchAction({ type: 'UNMORTGAGE_PROPERTY', spaceId })"
      />

      <!-- Trade Modal (Propose, Pending/Cancel, OR Incoming Offer / Counteroffer) -->
      <TradeModal
        v-if="(gameStore.activeModal === 'trade' || (gs.activeTrade && gs.activeTrade.toPlayerId === localId && gs.activeTrade.status === 'pending' && !animationPresentation.isAnimating)) && localId"
        :game-state="gs"
        :local-player-id="localId"
        :incoming-trade="gs.activeTrade"
        @close="gameStore.activeModal = null"
        @propose="(offer) => { gameStore.dispatchAction({ type: 'PROPOSE_TRADE', offer }); gameStore.activeModal = null }"
        @respond="(tradeId, decision, counterOffer) => { gameStore.dispatchAction({ type: 'RESPOND_TRADE', tradeId, decision, counterOffer }, localId ?? undefined); gameStore.activeModal = null }"
        @cancel="(tradeId) => { gameStore.dispatchAction({ type: 'CANCEL_TRADE', tradeId }, localId ?? undefined); gameStore.activeModal = null }"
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
        :game-paused="mpStore.gamePausedForDisconnect"
        :host-unavailable-reason="mpStore.hostUnavailableReason"
        :reconnecting="mpStore.status === 'reconnecting'"
        @replace-with-a-i="(pid) => mpStore.replaceDisconnectedGuestWithAI(pid)"
        @toggle-pause="(p) => mpStore.togglePauseForDisconnect(p)"
        @return-home="handleMainMenu"
      />
    </template>
  </div>
</template>
