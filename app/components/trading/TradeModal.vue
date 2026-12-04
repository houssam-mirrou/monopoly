<script setup lang="ts">
import gsap from 'gsap'
import { BOARD_SPACES, COLOR_GROUP_META } from '~/data/board'
import { CHARACTERS } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import { TOKENS } from '~/data/tokens'
import { groupHasAnyBuildings } from '~/engine/boardEngine'
import { getPlayerProperties } from '~/engine/economyEngine'
import { audioService } from '~/services/audio.service'
import { useMultiplayerStore } from '~/stores/multiplayer.store'
import { useSettingsStore } from '~/stores/settings.store'
import type { GameState, PropertyColor, PropertyState, TradeOffer } from '~/types/game'
import { formatDH, formatSignedDH } from '~/utils/currency'
import CharacterTokenSvg from '~/components/characters/CharacterTokenSvg.vue'
import TradePropertyCard from '~/components/trading/TradePropertyCard.vue'
import HintIcon from '~/components/ui/HintIcon.vue'
import {
  X,
  ArrowLeftRight,
  Scale,
  Handshake,
  Plus,
  Minus,
  KeyRound,
  AlertTriangle,
  Bot,
  Send,
  Ban,
  MessageSquare,
} from 'lucide-vue-next'

const props = defineProps<{
  gameState: GameState
  localPlayerId: string
  incomingTrade?: TradeOffer | null
  initialPartnerId?: string | null
}>()

const emit = defineEmits<{
  close: []
  propose: [offer: Omit<TradeOffer, 'id' | 'status'>]
  respond: [
    tradeId: string,
    decision: 'accept' | 'decline' | 'counter',
    counterOffer?: Omit<TradeOffer, 'id' | 'status'>,
  ]
  cancel: [tradeId: string]
}>()

const settings = useSettingsStore()
const mpStore = useMultiplayerStore()
const modalCardRef = ref<HTMLElement | null>(null)
const swapIconRef = ref<HTMLElement | null>(null)
const chatDraft = ref('')

const isIncomingToMe = computed(
  () =>
    Boolean(
      props.incomingTrade &&
        props.incomingTrade.status === 'pending' &&
        props.incomingTrade.toPlayerId === props.localPlayerId,
    ),
)
const isOutgoingPending = computed(
  () =>
    Boolean(
      props.incomingTrade &&
        props.incomingTrade.status === 'pending' &&
        props.incomingTrade.fromPlayerId === props.localPlayerId,
    ),
)

const counterMode = ref(false)
const inputsLocked = computed(() => (isIncomingToMe.value && !counterMode.value) || isOutgoingPending.value)

const tradeStatusLabel = computed(() => {
  if (!props.incomingTrade) return DARIJA.trading.statusDrafting
  if (counterMode.value) return DARIJA.trading.statusCountering
  if (props.incomingTrade.status === 'pending') {
    return props.incomingTrade.isCounter ? DARIJA.trading.statusCounterReceived : DARIJA.trading.statusPending
  }
  if (props.incomingTrade.status === 'accepted') return DARIJA.trading.statusAccepted
  if (props.incomingTrade.status === 'declined') return DARIJA.trading.statusDeclined
  return DARIJA.trading.statusCancelled
})

const partners = computed(() =>
  props.gameState.players.filter((p) => !p.bankrupt && p.id !== props.localPlayerId),
)

const selectedPartnerId = ref<string>(
  isIncomingToMe.value
    ? props.incomingTrade!.fromPlayerId
    : isOutgoingPending.value
      ? props.incomingTrade!.toPlayerId
      : props.initialPartnerId && partners.value.some((p) => p.id === props.initialPartnerId)
        ? props.initialPartnerId
        : partners.value[0]?.id ?? '',
)

const offerCash = ref<number>(
  isIncomingToMe.value
    ? props.incomingTrade!.requestCash
    : isOutgoingPending.value
      ? props.incomingTrade!.offerCash
      : 0,
)
const requestCash = ref<number>(
  isIncomingToMe.value
    ? props.incomingTrade!.offerCash
    : isOutgoingPending.value
      ? props.incomingTrade!.requestCash
      : 0,
)
const offerPropIds = ref<number[]>(
  isIncomingToMe.value
    ? [...props.incomingTrade!.requestPropertyIds]
    : isOutgoingPending.value
      ? [...props.incomingTrade!.offerPropertyIds]
      : [],
)
const requestPropIds = ref<number[]>(
  isIncomingToMe.value
    ? [...props.incomingTrade!.offerPropertyIds]
    : isOutgoingPending.value
      ? [...props.incomingTrade!.requestPropertyIds]
      : [],
)
const offerJailCards = ref<number>(
  isIncomingToMe.value
    ? props.incomingTrade!.requestJailCards
    : isOutgoingPending.value
      ? props.incomingTrade!.offerJailCards
      : 0,
)
const requestJailCards = ref<number>(
  isIncomingToMe.value
    ? props.incomingTrade!.offerJailCards
    : isOutgoingPending.value
      ? props.incomingTrade!.requestJailCards
      : 0,
)

const animatedOfferTotal = ref(0)
const animatedRequestTotal = ref(0)

const selfPlayer = computed(() =>
  props.gameState.players.find((p) => p.id === props.localPlayerId)!,
)
const partnerPlayer = computed(() =>
  props.gameState.players.find((p) => p.id === selectedPartnerId.value) ?? partners.value[0],
)

const conversationMessages = computed(() => {
  if (!partnerPlayer.value) return []
  const pid = partnerPlayer.value.id
  return mpStore.tradeMessages.filter(
    (m) =>
      (m.fromPlayerId === props.localPlayerId && m.toPlayerId === pid) ||
      (m.fromPlayerId === pid && m.toPlayerId === props.localPlayerId),
  )
})

function sendPrivateChat(textOverride?: string) {
  if (!partnerPlayer.value) return
  const msgText = (textOverride ?? chatDraft.value).trim()
  if (!msgText) return
  audioService.playSfx('ui_click')
  mpStore.sendTradeChatMessage(partnerPlayer.value.id, msgText)
  if (!textOverride) {
    chatDraft.value = ''
  }
}

interface GroupedTradeProps {
  key: string
  label: string
  hex: string
  items: Array<{ prop: PropertyState; disabled: boolean; disabledReason?: string }>
}

function buildGroupedProperties(playerId: string): GroupedTradeProps[] {
  const owned = getPlayerProperties(props.gameState, playerId)
  const groups: GroupedTradeProps[] = []
  const colorKeys = Object.keys(COLOR_GROUP_META) as PropertyColor[]

  for (const color of colorKeys) {
    const matching = owned.filter((p) => BOARD_SPACES[p.spaceId]?.colorGroup === color)
    if (matching.length === 0) continue
    const meta = COLOR_GROUP_META[color]
    const hasBuildings = groupHasAnyBuildings(props.gameState, color)
    groups.push({
      key: color,
      label: meta.label,
      hex: meta.hex,
      items: matching.map((prop) => ({
        prop,
        disabled: hasBuildings,
        disabledReason: hasBuildings ? DARIJA.constructionErrors.tradeGroupHasBuildings : undefined,
      })),
    })
  }

  const railroads = owned.filter((p) => BOARD_SPACES[p.spaceId]?.type === 'railroad')
  if (railroads.length > 0) {
    groups.push({
      key: 'railroad',
      label: 'Gares dyal Tran',
      hex: '#334155',
      items: railroads.map((prop) => ({ prop, disabled: false })),
    })
  }

  const utilities = owned.filter((p) => BOARD_SPACES[p.spaceId]?.type === 'utility')
  if (utilities.length > 0) {
    groups.push({
      key: 'utility',
      label: 'Charikat (Ma & Do)',
      hex: '#0284C7',
      items: utilities.map((prop) => ({ prop, disabled: false })),
    })
  }

  return groups
}

const selfGroupedProps = computed(() => buildGroupedProperties(selfPlayer.value.id))
const partnerGroupedProps = computed(() =>
  partnerPlayer.value ? buildGroupedProperties(partnerPlayer.value.id) : [],
)

function selectPartner(partnerId: string) {
  if (inputsLocked.value || selectedPartnerId.value === partnerId) return
  audioService.playSfx('ui_select')
  selectedPartnerId.value = partnerId
  requestPropIds.value = []
  requestCash.value = 0
  requestJailCards.value = 0
}

function toggleOfferProp(spaceId: number) {
  if (inputsLocked.value) return
  audioService.playSfx('ui_click')
  if (offerPropIds.value.includes(spaceId)) {
    offerPropIds.value = offerPropIds.value.filter((id) => id !== spaceId)
  } else {
    offerPropIds.value = [...offerPropIds.value, spaceId]
  }
}

function toggleRequestProp(spaceId: number) {
  if (inputsLocked.value) return
  audioService.playSfx('ui_click')
  if (requestPropIds.value.includes(spaceId)) {
    requestPropIds.value = requestPropIds.value.filter((id) => id !== spaceId)
  } else {
    requestPropIds.value = [...requestPropIds.value, spaceId]
  }
}

function clampCash(val: number, maxCash: number): number {
  if (!Number.isFinite(val) || val < 0) return 0
  return Math.min(Math.floor(maxCash), Math.floor(val))
}

function adjustOfferCash(delta: number) {
  if (inputsLocked.value) return
  audioService.playSfx('ui_click')
  offerCash.value = clampCash(Number(offerCash.value) + delta, selfPlayer.value.cash)
}

function adjustRequestCash(delta: number) {
  if (inputsLocked.value || !partnerPlayer.value) return
  audioService.playSfx('ui_click')
  requestCash.value = clampCash(Number(requestCash.value) + delta, partnerPlayer.value.cash)
}

function onOfferCashInput(raw: string) {
  offerCash.value = clampCash(Number(raw || 0), selfPlayer.value.cash)
}

function onRequestCashInput(raw: string) {
  if (!partnerPlayer.value) return
  requestCash.value = clampCash(Number(raw || 0), partnerPlayer.value.cash)
}

function assetValueOfSpace(spaceId: number): number {
  const space = BOARD_SPACES[spaceId]
  const prop = props.gameState.properties[spaceId]
  if (!space) return 0
  if (prop?.mortgaged) return space.mortgageValue ?? Math.floor((space.price ?? 0) / 2)
  return space.price ?? 0
}

const offerTotal = computed(() => {
  const propsVal = offerPropIds.value.reduce((s, id) => s + assetValueOfSpace(id), 0)
  return propsVal + Number(offerCash.value) + offerJailCards.value * 50
})

const requestTotal = computed(() => {
  const propsVal = requestPropIds.value.reduce((s, id) => s + assetValueOfSpace(id), 0)
  return propsVal + Number(requestCash.value) + requestJailCards.value * 50
})

const netCashDiff = computed(() => Number(requestCash.value) - Number(offerCash.value))
const selfRemainingCash = computed(
  () => selfPlayer.value.cash - Number(offerCash.value) + Number(requestCash.value),
)
const partnerRemainingCash = computed(() =>
  partnerPlayer.value
    ? partnerPlayer.value.cash - Number(requestCash.value) + Number(offerCash.value)
    : 0,
)

const fairnessInfo = computed(() => {
  if (offerTotal.value === 0 && requestTotal.value === 0) {
    return { label: 'Khtar l3a9arat wla lflouss', tone: 'neutral' as const }
  }
  const diff = requestTotal.value - offerTotal.value
  if (Math.abs(diff) <= 80) {
    return { label: DARIJA.trading.fairBalanced, tone: 'emerald' as const }
  }
  if (diff > 80) {
    return { label: DARIJA.trading.fairFavorsYou(diff), tone: 'gold' as const }
  }
  return {
    label: DARIJA.trading.fairFavorsThem(partnerPlayer.value?.name ?? 'L3ab', Math.abs(diff)),
    tone: 'blue' as const,
  }
})

const hasAnyItem = computed(
  () =>
    Number(offerCash.value) > 0 ||
    Number(requestCash.value) > 0 ||
    offerPropIds.value.length > 0 ||
    requestPropIds.value.length > 0 ||
    offerJailCards.value > 0 ||
    requestJailCards.value > 0,
)

const canSubmitProposal = computed(() => {
  if (!partnerPlayer.value || !hasAnyItem.value) return false
  if (Number(offerCash.value) > selfPlayer.value.cash) return false
  if (Number(requestCash.value) > partnerPlayer.value.cash) return false
  return true
})

watch(
  offerTotal,
  (target) => {
    if (settings.reducedMotion) {
      animatedOfferTotal.value = target
      return
    }
    gsap.to(animatedOfferTotal, { value: target, duration: 0.25, roundProps: 'value', ease: 'power2.out' })
  },
  { immediate: true },
)

watch(
  requestTotal,
  (target) => {
    if (settings.reducedMotion) {
      animatedRequestTotal.value = target
      return
    }
    gsap.to(animatedRequestTotal, { value: target, duration: 0.25, roundProps: 'value', ease: 'power2.out' })
  },
  { immediate: true },
)

onMounted(() => {
  if (isIncomingToMe.value) {
    audioService.playSfx('ui_notify')
  }
  if (!settings.reducedMotion && modalCardRef.value) {
    gsap.fromTo(
      modalCardRef.value,
      { y: 20, scale: 0.96, opacity: 0 },
      { y: 0, scale: 1, opacity: 1, duration: 0.28, ease: 'power2.out' },
    )
  }
})

onUnmounted(() => {
  if (modalCardRef.value) gsap.killTweensOf(modalCardRef.value)
  gsap.killTweensOf(animatedOfferTotal)
  gsap.killTweensOf(animatedRequestTotal)
})

function submitProposal() {
  if (!partnerPlayer.value || !canSubmitProposal.value) return
  audioService.playSfx('ui_select')
  emit('propose', {
    fromPlayerId: selfPlayer.value.id,
    toPlayerId: partnerPlayer.value.id,
    offerCash: clampCash(offerCash.value, selfPlayer.value.cash),
    offerPropertyIds: offerPropIds.value,
    offerJailCards: offerJailCards.value,
    requestCash: clampCash(requestCash.value, partnerPlayer.value.cash),
    requestPropertyIds: requestPropIds.value,
    requestJailCards: requestJailCards.value,
  })
}

function submitCounterOffer() {
  if (!props.incomingTrade || !partnerPlayer.value || !canSubmitProposal.value) return
  audioService.playSfx('ui_select')
  emit('respond', props.incomingTrade.id, 'counter', {
    fromPlayerId: selfPlayer.value.id,
    toPlayerId: partnerPlayer.value.id,
    offerCash: clampCash(offerCash.value, selfPlayer.value.cash),
    offerPropertyIds: offerPropIds.value,
    offerJailCards: offerJailCards.value,
    requestCash: clampCash(requestCash.value, partnerPlayer.value.cash),
    requestPropertyIds: requestPropIds.value,
    requestJailCards: requestJailCards.value,
    isCounter: true,
  })
}

function handleAccept() {
  if (!props.incomingTrade) return
  audioService.playSfx('coin')
  emit('respond', props.incomingTrade.id, 'accept')
}

function handleDecline() {
  if (!props.incomingTrade) return
  audioService.playSfx('ui_click')
  emit('respond', props.incomingTrade.id, 'decline')
}

function enterCounterMode() {
  audioService.playSfx('ui_click')
  counterMode.value = true
}
</script>

<template>
  <div
    data-testid="trade-modal-backdrop"
    class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm"
  >
    <main
      ref="modalCardRef"
      data-testid="trade-modal"
      class="w-full max-w-6xl rounded-t-xl sm:rounded-2xl bg-dark-surface-container/95 backdrop-blur-md border-2 border-golden-yellow/80 p-4 sm:p-6 shadow-2xl flex flex-col gap-4 max-h-[94vh] overflow-y-auto"
    >
      <!-- Header -->
      <header class="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-dark-outline-variant">
        <div class="flex items-center gap-3">
          <button
            type="button"
            :aria-label="DARIJA.nav.close"
            class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high text-cream-white border border-dark-outline-variant hover:text-golden-yellow"
            @click="emit('close')"
          >
            <X class="w-5 h-5" />
          </button>
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h2 class="font-headline text-display-lg-mobile sm:text-display-lg text-golden-yellow leading-none">
                {{
                  isIncomingToMe && !counterMode
                    ? `${DARIJA.trading.title} · Ja l3ard`
                    : counterMode
                      ? DARIJA.trading.counteroffer
                      : DARIJA.trading.title
                }}
              </h2>
              <span
                data-testid="trade-status-badge"
                class="px-2.5 py-0.5 rounded-full font-label text-[11px] uppercase border"
                :class="{
                  'bg-royal-blue/25 border-royal-blue text-cream-white': !incomingTrade || counterMode,
                  'bg-golden-yellow/25 border-golden-yellow text-golden-yellow': incomingTrade?.status === 'pending' && !counterMode,
                }"
              >
                {{ tradeStatusLabel }}
              </span>
            </div>
            <p class="font-body text-body-sm text-dark-on-surface-variant">
              {{ DARIJA.trading.subtitle }}
            </p>
          </div>
        </div>

        <div class="px-3.5 py-1.5 rounded-full bg-dark-surface-container-low border border-golden-yellow flex items-center gap-2">
          <Scale class="w-4 h-4 text-golden-yellow" />
          <span class="font-label text-label-sm text-cream-white">
            {{ DARIJA.trading.fairnessLabel }}:
            <strong
              data-testid="trade-fairness-label"
              :class="{
                'text-dark-primary': fairnessInfo.tone === 'emerald',
                'text-golden-yellow': fairnessInfo.tone === 'gold',
                'text-dark-tertiary': fairnessInfo.tone === 'blue',
                'text-cream-white': fairnessInfo.tone === 'neutral',
              }"
            >
              {{ fairnessInfo.label }}
            </strong>
          </span>
          <HintIcon
            :title="DARIJA.trading.fairnessLabel"
            text="Kat7seb l-9ima dyal l3a9arat + flouss + wra9 l7ebs (50 DH l wer9a). T9der dir tbdal wakha ma ykounch mtewzen."
            position="bottom"
          />
        </div>
      </header>

      <!-- Rival Selection Strip (Supports up to 8 Players cleanly) -->
      <section v-if="!isIncomingToMe && !isOutgoingPending" class="flex flex-col gap-2">
        <div class="flex items-center justify-between">
          <span class="font-label text-label-sm text-dark-on-surface-variant uppercase tracking-wide">
            {{ DARIJA.trading.choosePlayer }} ({{ DARIJA.trading.activeRivals(partners.length) }})
          </span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2" data-testid="trade-partner-list">
          <button
            v-for="p in partners"
            :key="p.id"
            type="button"
            :data-testid="`trade-partner-card-${p.id}`"
            class="text-left rounded-xl p-2.5 transition-all duration-150 flex flex-col gap-1.5 border-2"
            :style="{
              borderColor: p.color,
              boxShadow: partnerPlayer?.id === p.id ? `0 0 18px ${p.color}55` : undefined,
            }"
            :class="[
              partnerPlayer?.id === p.id
                ? 'bg-dark-surface-container-high scale-[1.03]'
                : 'bg-dark-surface-container-low opacity-80 hover:opacity-100 hover:-translate-y-0.5',
            ]"
            @click="selectPartner(p.id)"
          >
            <div class="flex items-center gap-2 min-w-0">
              <div class="relative shrink-0">
                <img
                  :src="CHARACTERS[p.characterId].image"
                  :alt="p.name"
                  class="w-9 h-9 rounded-md object-cover object-top border"
                  :style="{ borderColor: p.color }"
                />
                <CharacterTokenSvg
                  :character-id="p.characterId"
                  :token-id="p.tokenId"
                  size="sm"
                  class="absolute -bottom-1 -right-1"
                />
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1">
                  <span
                    class="font-title text-body-md font-bold truncate"
                    :style="{ color: p.color }"
                  >
                    {{ p.name }}
                  </span>
                  <Bot v-if="p.isAI" class="w-3 h-3 text-dark-tertiary shrink-0" />
                </div>
                <span class="font-label text-[10px] text-dark-on-surface-variant block truncate">
                  {{ TOKENS[p.tokenId]?.name }}
                </span>
              </div>
            </div>

            <div class="flex items-center justify-between text-[11px] pt-1 border-t border-dark-outline-variant/50">
              <span class="font-mono text-golden-yellow tabular-nums">{{ formatDH(p.cash) }}</span>
              <span class="font-label text-dark-on-surface-variant">
                {{ getPlayerProperties(gameState, p.id).length }} {{ DARIJA.gameplay.properties }}
              </span>
              <span
                class="w-2 h-2 rounded-full"
                :class="p.connected || p.isAI ? 'bg-emerald-green' : 'bg-vibrant-red'"
              />
            </div>
          </button>
        </div>
      </section>

      <!-- Two-Sided Trade Split -->
      <div v-if="partnerPlayer" class="grid grid-cols-1 lg:grid-cols-11 gap-4 items-stretch">
        <!-- LEFT SIDE: MY OFFER -->
        <section
          data-testid="trade-my-offer-panel"
          class="lg:col-span-5 rounded-xl bg-dark-surface-container-low p-4 shadow-xl flex flex-col justify-between gap-4 border-2"
          :style="{ borderColor: selfPlayer.color }"
        >
          <div>
            <header class="flex items-center justify-between pb-2.5 border-b border-dark-outline-variant gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="relative shrink-0">
                  <img
                    :src="CHARACTERS[selfPlayer.characterId].image"
                    :alt="selfPlayer.name"
                    class="w-12 h-12 rounded-lg object-cover object-top border-2"
                    :style="{ borderColor: selfPlayer.color }"
                  />
                  <CharacterTokenSvg
                    :character-id="selfPlayer.characterId"
                    :token-id="selfPlayer.tokenId"
                    size="sm"
                    class="absolute -bottom-1 -right-1"
                  />
                </div>
                <div class="min-w-0">
                  <span class="font-label text-label-sm text-dark-on-surface-variant uppercase block">{{ DARIJA.trading.yourOffer }}</span>
                  <h3 class="font-headline text-headline-md truncate" :style="{ color: selfPlayer.color }">
                    {{ selfPlayer.name }}
                  </h3>
                  <span class="font-mono text-[11px] text-dark-on-surface-variant">
                    {{ DARIJA.gameplay.balance }}: {{ formatDH(selfPlayer.cash) }}
                  </span>
                </div>
              </div>

              <div class="text-right shrink-0">
                <span class="font-label text-[10px] text-dark-on-surface-variant uppercase block">{{ DARIJA.trading.estValue }}</span>
                <span class="font-mono text-mono-lg text-golden-yellow tabular-nums" data-testid="trade-offer-total">
                  {{ formatDH(animatedOfferTotal) }}
                </span>
              </div>
            </header>

            <!-- Collectible Properties Grouped by Color -->
            <div class="flex flex-col gap-2.5 mt-3">
              <div class="flex items-center justify-between">
                <span class="font-label text-label-sm text-cream-white flex items-center gap-1.5">
                  {{ DARIJA.gameplay.properties }} ({{ offerPropIds.length }})
                  <HintIcon
                    :title="DARIJA.gameplay.properties"
                    text="T9der tbdl ghir l3a9arat li ma fihomch dyor wla hotels f had loun."
                  />
                </span>
                <HintIcon
                  :title="DARIJA.gameplay.mortgage"
                  :text="DARIJA.constructionErrors.cannotTradeMortgagedNote"
                />
              </div>

              <div v-if="selfGroupedProps.length === 0" class="rounded-lg bg-dark-surface-container p-4 text-center text-body-sm text-dark-on-surface-variant">
                {{ DARIJA.trading.noPropertiesOwn }}
              </div>
              <div v-else class="flex flex-col gap-3 max-h-56 overflow-y-auto pr-1">
                <div v-for="grp in selfGroupedProps" :key="grp.key" class="flex flex-col gap-1.5">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-full" :style="{ backgroundColor: grp.hex }" />
                    <span class="font-label text-[11px] text-dark-on-surface-variant">{{ grp.label }}</span>
                  </div>
                  <div class="grid grid-cols-2 gap-2">
                    <TradePropertyCard
                      v-for="item in grp.items"
                      :key="item.prop.spaceId"
                      :game-state="gameState"
                      :property-state="item.prop"
                      :selected="offerPropIds.includes(item.prop.spaceId)"
                      :disabled="item.disabled"
                      :disabled-reason="item.disabledReason"
                      :readonly="inputsLocked"
                      @toggle="toggleOfferProp"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Money & Jail Free Exchange (My Side) -->
          <div class="flex flex-col gap-2.5 pt-3 border-t border-dark-outline-variant">
            <div class="flex items-center justify-between gap-2">
              <span class="font-label text-label-sm text-cream-white flex items-center gap-1.5">
                {{ DARIJA.trading.offerMoney }}
                <HintIcon
                  :title="DARIJA.trading.offerMoney"
                  text="Kteb l-flouss li bghiti t3ti wla berek 3la +50 / +100 / +200 / +500 / Max."
                />
              </span>
              <span class="font-mono text-[11px] text-dark-on-surface-variant tabular-nums">
                {{ DARIJA.trading.balanceAfterSelf }}: <strong :class="selfRemainingCash >= 0 ? 'text-dark-primary' : 'text-vibrant-red'">{{ formatDH(selfRemainingCash) }}</strong>
              </span>
            </div>

            <div class="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="N9ess flouss"
                :disabled="inputsLocked || offerCash <= 0"
                class="w-9 h-9 rounded-md bg-dark-surface-container-high border border-dark-outline-variant flex items-center justify-center text-cream-white hover:border-golden-yellow disabled:opacity-40"
                @click="adjustOfferCash(-10)"
              >
                <Minus class="w-4 h-4" />
              </button>
              <div class="relative flex-1">
                <input
                  data-testid="trade-offer-cash-input"
                  type="number"
                  min="0"
                  :max="selfPlayer.cash"
                  :value="offerCash"
                  :disabled="inputsLocked"
                  class="w-full h-9 rounded-md bg-dark-surface-container-lowest border border-dark-outline-variant pl-3 pr-11 font-mono text-mono-md text-cream-white focus:border-golden-yellow focus:outline-none disabled:opacity-60"
                  @input="onOfferCashInput(($event.target as HTMLInputElement).value)"
                />
                <span class="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-golden-yellow">DH</span>
              </div>
              <button
                type="button"
                aria-label="Zid flouss"
                :disabled="inputsLocked || offerCash >= selfPlayer.cash"
                class="w-9 h-9 rounded-md bg-dark-surface-container-high border border-dark-outline-variant flex items-center justify-center text-cream-white hover:border-golden-yellow disabled:opacity-40"
                @click="adjustOfferCash(10)"
              >
                <Plus class="w-4 h-4" />
              </button>
            </div>

            <div class="flex items-center gap-1 flex-wrap">
              <button
                v-for="amt in [50, 100, 200, 500]"
                :key="amt"
                type="button"
                :disabled="inputsLocked || offerCash >= selfPlayer.cash"
                class="px-2 py-1 rounded bg-dark-surface-container-high border border-dark-outline-variant font-mono text-[11px] text-golden-yellow hover:border-golden-yellow disabled:opacity-40"
                @click="adjustOfferCash(amt)"
              >
                {{ formatSignedDH(amt) }}
              </button>
              <button
                type="button"
                :disabled="inputsLocked || selfPlayer.cash <= 0"
                class="px-2 py-1 rounded bg-dark-surface-container-high border border-dark-outline-variant font-label text-[11px] text-dark-primary hover:border-dark-primary disabled:opacity-40"
                @click="offerCash = selfPlayer.cash"
              >
                {{ DARIJA.trading.maxBtn }}
              </button>
              <button
                v-if="offerCash > 0"
                type="button"
                :disabled="inputsLocked"
                class="px-2 py-1 rounded bg-dark-surface-container-high border border-dark-outline-variant font-label text-[11px] text-dark-error ml-auto"
                @click="offerCash = 0"
              >
                {{ DARIJA.trading.clearBtn }}
              </button>
            </div>

            <div
              v-if="selfPlayer.jailFreeCards > 0"
              class="flex items-center justify-between rounded-md bg-dark-surface-container-high px-3 py-2 border border-dark-outline-variant"
            >
              <span class="inline-flex items-center gap-1.5 font-label text-label-sm text-cream-white">
                <KeyRound class="w-4 h-4 text-golden-yellow" />
                {{ DARIJA.trading.jailCardsLabel }} ({{ DARIJA.trading.ownedCount(selfPlayer.jailFreeCards) }})
              </span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  :disabled="inputsLocked || offerJailCards <= 0"
                  class="w-7 h-7 rounded bg-dark-surface-container flex items-center justify-center border border-dark-outline-variant disabled:opacity-40"
                  @click="offerJailCards = Math.max(0, offerJailCards - 1)"
                >
                  -
                </button>
                <span class="font-mono text-mono-md text-golden-yellow">{{ offerJailCards }}</span>
                <button
                  type="button"
                  :disabled="inputsLocked || offerJailCards >= selfPlayer.jailFreeCards"
                  class="w-7 h-7 rounded bg-dark-surface-container flex items-center justify-center border border-dark-outline-variant disabled:opacity-40"
                  @click="offerJailCards = Math.min(selfPlayer.jailFreeCards, offerJailCards + 1)"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- CENTER ANIMATED EXCHANGE ICON -->
        <div class="lg:col-span-1 flex items-center justify-center py-1">
          <div
            ref="swapIconRef"
            class="w-12 h-12 rounded-full bg-golden-yellow text-dark-on-secondary flex items-center justify-center shadow-2xl border-2 border-cream-white"
            :class="!settings.reducedMotion ? 'animate-pulse' : ''"
          >
            <ArrowLeftRight class="w-6 h-6" />
          </div>
        </div>

        <!-- RIGHT SIDE: THEIR OFFER -->
        <section
          data-testid="trade-their-offer-panel"
          class="lg:col-span-5 rounded-xl bg-dark-surface-container-low p-4 shadow-xl flex flex-col justify-between gap-4 border-2"
          :style="{ borderColor: partnerPlayer.color }"
        >
          <div>
            <header class="flex items-center justify-between pb-2.5 border-b border-dark-outline-variant gap-2">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="relative shrink-0">
                  <img
                    :src="CHARACTERS[partnerPlayer.characterId].image"
                    :alt="partnerPlayer.name"
                    class="w-12 h-12 rounded-lg object-cover object-top border-2"
                    :style="{ borderColor: partnerPlayer.color }"
                  />
                  <CharacterTokenSvg
                    :character-id="partnerPlayer.characterId"
                    :token-id="partnerPlayer.tokenId"
                    size="sm"
                    class="absolute -bottom-1 -right-1"
                  />
                </div>
                <div class="min-w-0">
                  <span class="font-label text-label-sm text-dark-on-surface-variant uppercase block">{{ DARIJA.trading.theirOffer }}</span>
                  <h3 class="font-headline text-headline-md truncate" :style="{ color: partnerPlayer.color }">
                    {{ partnerPlayer.name }}
                  </h3>
                  <span class="font-mono text-[11px] text-dark-on-surface-variant">
                    {{ DARIJA.gameplay.balance }}: {{ formatDH(partnerPlayer.cash) }}
                  </span>
                </div>
              </div>

              <div class="text-right shrink-0">
                <span class="font-label text-[10px] text-dark-on-surface-variant uppercase block">{{ DARIJA.trading.estValue }}</span>
                <span class="font-mono text-mono-lg text-golden-yellow tabular-nums" data-testid="trade-request-total">
                  {{ formatDH(animatedRequestTotal) }}
                </span>
              </div>
            </header>

            <div class="flex flex-col gap-2.5 mt-3">
              <span class="font-label text-label-sm text-cream-white">
                {{ DARIJA.gameplay.properties }} ({{ requestPropIds.length }})
              </span>

              <div v-if="partnerGroupedProps.length === 0" class="rounded-lg bg-dark-surface-container p-4 text-center text-body-sm text-dark-on-surface-variant">
                {{ partnerPlayer.name }} · {{ DARIJA.trading.noPropertiesPartner }}
              </div>
              <div v-else class="flex flex-col gap-3 max-h-56 overflow-y-auto pr-1">
                <div v-for="grp in partnerGroupedProps" :key="grp.key" class="flex flex-col gap-1.5">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2.5 h-2.5 rounded-full" :style="{ backgroundColor: grp.hex }" />
                    <span class="font-label text-[11px] text-dark-on-surface-variant">{{ grp.label }}</span>
                  </div>
                  <div class="grid grid-cols-2 gap-2">
                    <TradePropertyCard
                      v-for="item in grp.items"
                      :key="item.prop.spaceId"
                      :game-state="gameState"
                      :property-state="item.prop"
                      :selected="requestPropIds.includes(item.prop.spaceId)"
                      :disabled="item.disabled"
                      :disabled-reason="item.disabledReason"
                      :readonly="inputsLocked"
                      @toggle="toggleRequestProp"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Money & Jail Free Exchange (Partner Side) -->
          <div class="flex flex-col gap-2.5 pt-3 border-t border-dark-outline-variant">
            <div class="flex items-center justify-between gap-2">
              <span class="font-label text-label-sm text-cream-white">{{ DARIJA.trading.requestMoney }}</span>
              <span class="font-mono text-[11px] text-dark-on-surface-variant tabular-nums">
                {{ DARIJA.trading.balanceAfterPartner }}: <strong :class="partnerRemainingCash >= 0 ? 'text-dark-primary' : 'text-vibrant-red'">{{ formatDH(partnerRemainingCash) }}</strong>
              </span>
            </div>

            <div class="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="N9ess flouss mtlouba"
                :disabled="inputsLocked || requestCash <= 0"
                class="w-9 h-9 rounded-md bg-dark-surface-container-high border border-dark-outline-variant flex items-center justify-center text-cream-white hover:border-golden-yellow disabled:opacity-40"
                @click="adjustRequestCash(-10)"
              >
                <Minus class="w-4 h-4" />
              </button>
              <div class="relative flex-1">
                <input
                  data-testid="trade-request-cash-input"
                  type="number"
                  min="0"
                  :max="partnerPlayer.cash"
                  :value="requestCash"
                  :disabled="inputsLocked"
                  class="w-full h-9 rounded-md bg-dark-surface-container-lowest border border-dark-outline-variant pl-3 pr-11 font-mono text-mono-md text-cream-white focus:border-golden-yellow focus:outline-none disabled:opacity-60"
                  @input="onRequestCashInput(($event.target as HTMLInputElement).value)"
                />
                <span class="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-golden-yellow">DH</span>
              </div>
              <button
                type="button"
                aria-label="Zid flouss mtlouba"
                :disabled="inputsLocked || requestCash >= partnerPlayer.cash"
                class="w-9 h-9 rounded-md bg-dark-surface-container-high border border-dark-outline-variant flex items-center justify-center text-cream-white hover:border-golden-yellow disabled:opacity-40"
                @click="adjustRequestCash(10)"
              >
                <Plus class="w-4 h-4" />
              </button>
            </div>

            <div class="flex items-center gap-1 flex-wrap">
              <button
                v-for="amt in [50, 100, 200, 500]"
                :key="amt"
                type="button"
                :disabled="inputsLocked || requestCash >= partnerPlayer.cash"
                class="px-2 py-1 rounded bg-dark-surface-container-high border border-dark-outline-variant font-mono text-[11px] text-golden-yellow hover:border-golden-yellow disabled:opacity-40"
                @click="adjustRequestCash(amt)"
              >
                {{ formatSignedDH(amt) }}
              </button>
              <button
                type="button"
                :disabled="inputsLocked || partnerPlayer.cash <= 0"
                class="px-2 py-1 rounded bg-dark-surface-container-high border border-dark-outline-variant font-label text-[11px] text-dark-primary hover:border-dark-primary disabled:opacity-40"
                @click="requestCash = partnerPlayer.cash"
              >
                {{ DARIJA.trading.maxBtn }}
              </button>
              <button
                v-if="requestCash > 0"
                type="button"
                :disabled="inputsLocked"
                class="px-2 py-1 rounded bg-dark-surface-container-high border border-dark-outline-variant font-label text-[11px] text-dark-error ml-auto"
                @click="requestCash = 0"
              >
                {{ DARIJA.trading.clearBtn }}
              </button>
            </div>

            <div
              v-if="partnerPlayer.jailFreeCards > 0"
              class="flex items-center justify-between rounded-md bg-dark-surface-container-high px-3 py-2 border border-dark-outline-variant"
            >
              <span class="inline-flex items-center gap-1.5 font-label text-label-sm text-cream-white">
                <KeyRound class="w-4 h-4 text-golden-yellow" />
                {{ DARIJA.trading.jailCardsLabel }} ({{ partnerPlayer.jailFreeCards }})
              </span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  :disabled="inputsLocked || requestJailCards <= 0"
                  class="w-7 h-7 rounded bg-dark-surface-container flex items-center justify-center border border-dark-outline-variant disabled:opacity-40"
                  @click="requestJailCards = Math.max(0, requestJailCards - 1)"
                >
                  -
                </button>
                <span class="font-mono text-mono-md text-golden-yellow">{{ requestJailCards }}</span>
                <button
                  type="button"
                  :disabled="inputsLocked || requestJailCards >= partnerPlayer.jailFreeCards"
                  class="w-7 h-7 rounded bg-dark-surface-container flex items-center justify-center border border-dark-outline-variant disabled:opacity-40"
                  @click="requestJailCards = Math.min(partnerPlayer.jailFreeCards, requestJailCards + 1)"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- Private Conversation (Hadra binatkom) & Quick Moroccan Phrases -->
      <section
        v-if="partnerPlayer"
        data-testid="trade-chat-panel"
        class="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-3.5 flex flex-col gap-2.5"
      >
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-2">
            <MessageSquare class="w-4 h-4 text-golden-yellow" />
            <h3 class="font-label text-label-sm text-golden-yellow uppercase">
              {{ DARIJA.trading.privateConversation }} ({{ selfPlayer.name }} ↔ {{ partnerPlayer.name }})
            </h3>
          </div>
          <span class="font-body text-[11px] text-dark-on-surface-variant">
            Ghir ntouma b jouj li katchofou had l-hadra
          </span>
        </div>

        <div
          v-if="conversationMessages.length > 0"
          class="max-h-24 overflow-y-auto flex flex-col gap-1 rounded-lg bg-dark-surface-container p-2 border border-dark-outline-variant/60"
        >
          <div
            v-for="msg in conversationMessages"
            :key="msg.id"
            class="text-body-sm leading-snug"
            :class="msg.fromPlayerId === localPlayerId ? 'text-cream-white' : 'text-golden-yellow'"
          >
            <strong class="font-label">{{ msg.senderName }}:</strong> {{ msg.text }}
          </div>
        </div>
        <p v-else class="font-body text-[11px] text-dark-on-surface-variant">
          {{ DARIJA.trading.emptyChatHint }}
        </p>

        <!-- Quick Darija Negotiation Phrases -->
        <div class="flex items-center gap-1.5 flex-wrap" data-testid="trade-quick-phrases">
          <button
            v-for="phrase in DARIJA.trading.quickPhrases"
            :key="phrase"
            type="button"
            class="px-2.5 py-1 rounded-full bg-dark-surface-container-high border border-dark-outline-variant hover:border-golden-yellow font-body text-[11px] text-cream-white transition-colors"
            @click="sendPrivateChat(phrase)"
          >
            {{ phrase }}
          </button>
        </div>

        <!-- Custom Message Input -->
        <form class="flex items-center gap-2" @submit.prevent="sendPrivateChat()">
          <input
            v-model="chatDraft"
            data-testid="trade-chat-input"
            type="text"
            maxlength="240"
            :placeholder="DARIJA.trading.writeMessage"
            class="flex-1 h-9 rounded-md bg-dark-surface-container-lowest border border-dark-outline-variant px-3 text-body-sm text-cream-white placeholder:text-dark-outline focus:border-golden-yellow focus:outline-none"
          />
          <button
            type="submit"
            data-testid="trade-chat-send"
            :disabled="!chatDraft.trim()"
            class="h-9 px-4 rounded-md bg-royal-blue text-white font-label text-label-sm hover:brightness-110 disabled:opacity-40"
          >
            {{ DARIJA.trading.sendMessage }}
          </button>
        </form>
      </section>

      <!-- Trade Summary & Actions Footer -->
      <footer class="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-3.5 sm:p-4 flex flex-col gap-3">
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
          <div class="rounded-lg bg-dark-surface-container p-2">
            <span class="font-label text-[10px] text-dark-on-surface-variant block">{{ DARIJA.trading.yourOffer }}</span>
            <span class="font-mono text-mono-md text-cream-white tabular-nums">{{ offerPropIds.length }} {{ DARIJA.gameplay.properties }}</span>
          </div>
          <div class="rounded-lg bg-dark-surface-container p-2">
            <span class="font-label text-[10px] text-dark-on-surface-variant block">{{ DARIJA.trading.theirOffer }}</span>
            <span class="font-mono text-mono-md text-cream-white tabular-nums">{{ requestPropIds.length }} {{ DARIJA.gameplay.properties }}</span>
          </div>
          <div class="rounded-lg bg-dark-surface-container p-2">
            <span class="font-label text-[10px] text-dark-on-surface-variant block">{{ DARIJA.trading.offerMoney }}</span>
            <span class="font-mono text-mono-md text-dark-error tabular-nums">{{ Number(offerCash) > 0 ? formatDH(-Number(offerCash), { signed: true }) : '0 DH' }}</span>
          </div>
          <div class="rounded-lg bg-dark-surface-container p-2">
            <span class="font-label text-[10px] text-dark-on-surface-variant block">{{ DARIJA.trading.requestMoney }}</span>
            <span class="font-mono text-mono-md text-dark-primary tabular-nums">{{ formatDH(Number(requestCash), { signed: true }) }}</span>
          </div>
          <div class="col-span-2 sm:col-span-1 rounded-lg bg-dark-surface-container p-2">
            <span class="font-label text-[10px] text-dark-on-surface-variant block">Far9 flouss</span>
            <span
              data-testid="trade-net-cash-diff"
              class="font-mono text-mono-md tabular-nums"
              :class="netCashDiff > 0 ? 'text-dark-primary' : netCashDiff < 0 ? 'text-dark-error' : 'text-cream-white'"
            >
              {{ formatSignedDH(netCashDiff) }}
            </span>
          </div>
        </div>

        <div class="flex items-center justify-between gap-3 flex-wrap">
          <div class="flex items-center gap-2 text-body-sm text-dark-on-surface-variant">
            <AlertTriangle v-if="!hasAnyItem" class="w-4 h-4 text-golden-yellow shrink-0" />
            <span v-if="!hasAnyItem">Khtar 3a9ar, flouss, wla wer9a 3la l2a9al bach tsift l3ard.</span>
            <span v-else>
              L-khoulasa: <strong :style="{ color: selfPlayer.color }">{{ formatDH(offerTotal) }}</strong> ↔
              <strong :style="{ color: partnerPlayer?.color }">{{ formatDH(requestTotal) }}</strong>
            </span>
          </div>

          <div class="flex items-center gap-2.5 ml-auto flex-wrap">
            <!-- Recipient Viewing Pending Offer -->
            <template v-if="isIncomingToMe && !counterMode && incomingTrade">
              <div class="inline-flex items-center gap-1">
                <button
                  type="button"
                  data-testid="trade-btn-decline"
                  class="h-11 px-4 rounded-md bg-light-error text-light-on-error border border-dark-error/40 font-label text-label-lg"
                  @click="handleDecline"
                >
                  {{ DARIJA.trading.decline }}
                </button>
                <HintIcon text="Refed had l3ard o 3lem sa7bek." />
              </div>

              <div class="inline-flex items-center gap-1">
                <button
                  type="button"
                  data-testid="trade-btn-counter"
                  class="h-11 px-4 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary font-label text-label-lg"
                  @click="enterCounterMode"
                >
                  {{ DARIJA.trading.counteroffer }}
                </button>
                <HintIcon text="Beddel f taman wla l3a9arat o sift 3ard jdid." />
              </div>

              <div class="inline-flex items-center gap-1">
                <button
                  type="button"
                  data-testid="trade-btn-accept"
                  class="h-11 px-6 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-xl font-label text-label-lg flex items-center gap-2"
                  @click="handleAccept"
                >
                  <Handshake class="w-4 h-4" />
                  <span>{{ DARIJA.trading.accept }}</span>
                </button>
                <HintIcon text="Tbadlo l3a9arat o lflouss f l7al!" />
              </div>
            </template>

            <!-- Sender Viewing Pending Outgoing Offer -->
            <template v-else-if="isOutgoingPending && incomingTrade">
              <button
                type="button"
                data-testid="trade-btn-cancel-pending"
                class="h-11 px-5 rounded-md bg-light-error text-light-on-error border border-dark-error/40 font-label text-label-lg flex items-center gap-2"
                @click="emit('cancel', incomingTrade.id)"
              >
                <Ban class="w-4 h-4" />
                <span>{{ DARIJA.trading.cancelPendingOffer }}</span>
              </button>
              <button
                type="button"
                class="h-11 px-5 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant font-label text-label-lg"
                @click="emit('close')"
              >
                {{ DARIJA.nav.close }}
              </button>
            </template>

            <!-- Drafting Proposal OR Counteroffer -->
            <template v-else>
              <button
                type="button"
                class="h-11 px-5 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant font-label text-label-lg"
                @click="emit('close')"
              >
                {{ DARIJA.trading.cancel }}
              </button>
              <button
                type="button"
                data-testid="trade-btn-send"
                :disabled="!canSubmitProposal"
                class="h-11 px-6 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-xl font-label text-label-lg flex items-center gap-2 disabled:opacity-40 disabled:pointer-events-none"
                @click="counterMode ? submitCounterOffer() : submitProposal()"
              >
                <Send class="w-4 h-4" />
                <span>{{ counterMode ? DARIJA.trading.counteroffer : DARIJA.trading.sendOffer }}</span>
              </button>
            </template>
          </div>
        </div>
      </footer>
    </main>
  </div>
</template>
