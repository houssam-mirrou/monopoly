<script setup lang="ts">
import { DARIJA } from '~/data/i18n'
import { formatDH } from '~/utils/currency'
import { CHARACTERS, CHARACTER_LIST } from '~/data/characters'
import { TOKENS, TOKEN_LIST } from '~/data/tokens'
import { canStartLobbyMatch } from '~/networking/roomManager'
import { audioService } from '~/services/audio.service'
import { useLobbyStore } from '~/stores/lobby.store'
import { useMultiplayerStore } from '~/stores/multiplayer.store'
import { useProfileStore } from '~/stores/profile.store'
import CharacterTokenSvg from '~/components/characters/CharacterTokenSvg.vue'
import TokenPreview3D from '~/components/characters/TokenPreview3D.vue'
import ConnectionStatusBadge from '~/components/multiplayer/ConnectionStatusBadge.vue'
import HintIcon from '~/components/ui/HintIcon.vue'
import {
  Copy,
  Check,
  Link2,
  Crown,
  Bot,
  UserPlus,
  X,
  Play,
  LogOut,
  CheckCircle2,
  Clock,
  SlidersHorizontal,
} from 'lucide-vue-next'

const lobbyStore = useLobbyStore()
const mpStore = useMultiplayerStore()
const profileStore = useProfileStore()

const copiedType = ref<'code' | 'link' | null>(null)
const startError = ref('')
const reconnecting = ref(false)

onMounted(async () => {
  profileStore.hydrate()
  audioService.setMusicTrack('lobby')
  if (!lobbyStore.room && profileStore.reconnectCredentials) {
    reconnecting.value = true
    try {
      const dest = await mpStore.reconnectSavedSession()
      if (dest === 'game') navigateTo('/game')
    } catch {
      // Show fallback card if room is gone
    } finally {
      reconnecting.value = false
    }
  }
})

const room = computed(() => lobbyStore.room)
const localSlot = computed(() => lobbyStore.localSlot)

const takenByOthers = computed(() => {
  if (!room.value) return []
  return room.value.slots
    .filter((s) => s.playerId && s.playerId !== lobbyStore.localPlayerId && s.characterId)
    .map((s) => s.characterId!)
})

const takenTokensByOthers = computed(() => {
  if (!room.value) return []
  return room.value.slots
    .filter((s) => s.playerId && s.playerId !== lobbyStore.localPlayerId && s.tokenId)
    .map((s) => s.tokenId!)
})

const occupiedCount = computed(() =>
  room.value ? room.value.slots.filter((s) => s.playerId !== null).length : 0,
)

const localTokenId = computed(() =>
  localSlot.value?.tokenId ??
  (localSlot.value?.characterId ? CHARACTERS[localSlot.value.characterId].defaultTokenId : 'top_hat'),
)

const startEligibility = computed(() =>
  room.value ? canStartLobbyMatch(room.value) : { allowed: false, reason: DARIJA.multiplayer.roomUnavailable },
)

const inviteUrl = computed(() => {
  if (!room.value) return ''
  if (typeof window === 'undefined') return `/join?room=${room.value.roomCode}`
  return `${window.location.origin}/join?room=${room.value.roomCode}`
})

async function copyText(text: string, type: 'code' | 'link') {
  audioService.playSfx('click')
  try {
    await navigator.clipboard.writeText(text)
    copiedType.value = type
    setTimeout(() => {
      if (copiedType.value === type) copiedType.value = null
    }, 2000)
  } catch {
    // Fallback ignored
  }
}

function toggleGuestReady() {
  if (!localSlot.value || lobbyStore.isHost) return
  audioService.playSfx('click')
  mpStore.setGuestReady(!localSlot.value.ready)
}

function handleStartGame() {
  audioService.playSfx('buy')
  startError.value = ''
  const res = mpStore.startOnlineGame()
  if (!res.ok) {
    startError.value = res.reason ?? DARIJA.multiplayer.roomUnavailable
    return
  }
  navigateTo('/game')
}

function handleLeaveRoom() {
  audioService.playSfx('click')
  profileStore.clearReconnect()
  mpStore.cleanupConnections()
  navigateTo('/online')
}
</script>

<template>
  <div class="min-h-screen w-full flex flex-col justify-between bg-gradient-to-br from-dark-surface-container-lowest via-deep-navy to-dark-surface-container-low px-4 sm:px-gutter-xl py-gutter-lg gap-5">
    <!-- Empty / Expired Room Guard -->
    <div v-if="!room" class="m-auto max-w-md w-full rounded-xl bg-dark-surface-container border-2 border-dark-outline-variant p-8 text-center flex flex-col items-center gap-4 shadow-2xl">
      <h1 class="font-headline text-headline-lg text-golden-yellow">{{ DARIJA.multiplayer.roomUnavailable }}</h1>
      <p class="font-body text-body-md text-dark-on-surface-variant">
        {{ DARIJA.nav.createRoom }} wla {{ DARIJA.nav.joinRoom }} b 6 dyal l7rouf.
      </p>
      <NuxtLink
        to="/online"
        class="h-11 px-6 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary inline-flex items-center font-label text-label-lg"
      >
        {{ DARIJA.nav.playOnline }}
      </NuxtLink>
    </div>

    <template v-else>
      <!-- Top Lobby Header -->
      <header class="flex items-center justify-between gap-4 flex-wrap max-w-7xl w-full mx-auto">
        <div class="flex items-center gap-3 flex-wrap">
          <h1 class="font-headline text-display-lg-mobile sm:text-display-lg text-golden-yellow leading-none">
            {{ DARIJA.multiplayer.players.toUpperCase() }} ({{ occupiedCount }} / 8)
          </h1>
          <HintIcon
            :title="DARIJA.tooltips.lobbyTitle"
            :text="DARIJA.tooltips.lobbyBody"
            position="bottom"
          />
          <ConnectionStatusBadge
            :status="mpStore.status"
            :latency-ms="mpStore.latencyMs"
            :is-host="lobbyStore.isHost"
            :room-code="room.roomCode"
          />
        </div>

        <button
          type="button"
          class="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-light-error text-light-on-error border border-dark-error/40 font-label text-label-sm shadow-md hover:brightness-110"
          @click="handleLeaveRoom"
        >
          <LogOut class="w-4 h-4" /> {{ DARIJA.nav.leaveRoom }}
        </button>
      </header>

      <!-- Room Code & Invite Strip -->
      <section class="max-w-7xl w-full mx-auto rounded-xl bg-dark-surface-container/95 border-2 border-golden-yellow/80 p-4 sm:p-5 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div class="flex items-center gap-4 flex-wrap justify-center md:justify-start">
          <div>
            <span class="font-label text-label-sm text-dark-on-surface-variant uppercase block">{{ DARIJA.nav.roomCode }}</span>
            <span class="font-mono text-display-lg text-golden-yellow tracking-[0.2em] leading-none" data-testid="lobby-room-code">
              {{ room.roomCode }}
            </span>
          </div>

          <button
            type="button"
            class="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-dark-surface-container-high text-cream-white border border-dark-outline-variant hover:border-golden-yellow font-label text-label-sm"
            @click="copyText(room.roomCode, 'code')"
          >
            <Check v-if="copiedType === 'code'" class="w-4 h-4 text-dark-primary" />
            <Copy v-else class="w-4 h-4 text-golden-yellow" />
            <span>{{ copiedType === 'code' ? DARIJA.multiplayer.copiedCode : DARIJA.multiplayer.copyCode }}</span>
          </button>

          <button
            type="button"
            class="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-royal-blue text-white border-b-4 border-light-tertiary font-label text-label-sm hover:brightness-110"
            @click="copyText(inviteUrl, 'link')"
          >
            <Check v-if="copiedType === 'link'" class="w-4 h-4" />
            <Link2 v-else class="w-4 h-4" />
            <span>{{ copiedType === 'link' ? DARIJA.multiplayer.copiedInvite : DARIJA.multiplayer.copyInvite }}</span>
          </button>
        </div>

        <div class="text-center md:text-right">
          <span class="font-label text-label-sm text-dark-on-surface-variant block">{{ DARIJA.multiplayer.inviteUrlLabel }}</span>
          <span class="font-mono text-mono-md text-cream-white/80 break-all">{{ inviteUrl }}</span>
        </div>
      </section>

      <!-- Main Lobby Grid: 8 Player Slots (4x2) + Right Settings & Character/3D Token Picker -->
      <main class="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 max-w-7xl w-full mx-auto items-start">
        <!-- 8 Compact Illustrated Player Slots -->
        <section class="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <article
            v-for="slot in room.slots"
            :key="slot.seatIndex"
            :data-testid="`lobby-slot-${slot.seatIndex}`"
            class="rounded-xl p-3 shadow-xl flex flex-col justify-between gap-2.5 min-h-[155px] transition-all duration-200"
            :class="[
              slot.playerId
                ? slot.ready
                  ? 'bg-dark-surface-container-high border-2 border-emerald-green'
                  : 'bg-dark-surface-container-high border-2 border-golden-yellow/70'
                : 'bg-dark-surface-container-low/70 border-2 border-dashed border-dark-outline-variant',
            ]"
          >
            <template v-if="slot.playerId && slot.characterId">
              <div class="flex items-start justify-between gap-1.5">
                <div class="flex items-center gap-2 min-w-0">
                  <div class="relative shrink-0">
                    <img
                      :src="CHARACTERS[slot.characterId].image"
                      :alt="slot.name"
                      class="w-12 h-12 rounded-lg object-cover object-top border-2"
                      :style="{ borderColor: CHARACTERS[slot.characterId].colorHex }"
                    />
                    <CharacterTokenSvg
                      :character-id="slot.characterId"
                      :token-id="slot.tokenId ?? CHARACTERS[slot.characterId].defaultTokenId"
                      size="sm"
                      class="absolute -bottom-1.5 -right-1.5"
                    />
                  </div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-1">
                      <h2
                        class="font-headline text-headline-sm truncate"
                        :style="{ color: CHARACTERS[slot.characterId].colorHex }"
                      >
                        {{ slot.name }}
                      </h2>
                      <Crown v-if="slot.isHost" class="w-3.5 h-3.5 text-golden-yellow shrink-0" :title="DARIJA.multiplayer.host" />
                      <Bot v-if="slot.isAI" class="w-3.5 h-3.5 text-dark-tertiary shrink-0" title="Bot" />
                    </div>
                    <p class="font-label text-[10px] text-dark-on-surface-variant truncate">
                      {{ CHARACTERS[slot.characterId].name }}
                    </p>
                    <p class="font-label text-[10px] text-golden-yellow truncate">
                      {{ TOKENS[slot.tokenId ?? CHARACTERS[slot.characterId].defaultTokenId]?.name }}
                    </p>
                  </div>
                </div>

                <button
                  v-if="lobbyStore.isHost && !slot.isHost"
                  type="button"
                  :aria-label="slot.isAI ? DARIJA.multiplayer.removeBot : DARIJA.multiplayer.kickPlayer"
                  :title="slot.isAI ? DARIJA.multiplayer.removeBot : DARIJA.multiplayer.kickPlayer"
                  class="w-6 h-6 rounded-full bg-dark-surface-container flex items-center justify-center text-dark-on-surface-variant hover:text-vibrant-red shrink-0"
                  @click="mpStore.removeFromSeat(slot.seatIndex)"
                >
                  <X class="w-3.5 h-3.5" />
                </button>
              </div>

              <div class="flex items-center justify-between pt-1.5 border-t border-dark-outline-variant/60 gap-1">
                <span class="inline-flex items-center gap-1 font-label text-[10px]">
                  <span
                    class="w-2 h-2 rounded-full"
                    :class="slot.connected ? 'bg-emerald-green' : 'bg-vibrant-red'"
                  />
                  <span class="text-dark-on-surface-variant truncate">
                    {{ slot.isAI ? 'Bot' : slot.connected ? 'Online' : 'Ma kaynch' }}
                  </span>
                </span>

                <span
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-label text-[10px]"
                  :class="
                    slot.ready
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-dark-surface-container text-golden-yellow border border-golden-yellow/40'
                  "
                >
                  <CheckCircle2 v-if="slot.ready" class="w-3 h-3" />
                  <Clock v-else class="w-3 h-3" />
                  <span>{{ slot.isHost ? DARIJA.multiplayer.host : slot.ready ? DARIJA.nav.ready : DARIJA.multiplayer.waitingHost }}</span>
                </span>
              </div>
            </template>

            <!-- Empty / Reserved Slot -->
            <template v-else>
              <div class="flex-1 flex flex-col items-center justify-center text-center gap-1.5 py-2">
                <UserPlus class="w-6 h-6" :class="slot.reserved ? 'text-golden-yellow' : 'text-dark-outline'" />
                <span
                  class="font-label text-label-sm"
                  :class="slot.reserved ? 'text-golden-yellow' : 'text-dark-on-surface-variant'"
                >
                  {{ slot.reserved ? DARIJA.multiplayer.reservedSeatLabel(slot.seatIndex + 1) : DARIJA.multiplayer.openSeat(slot.seatIndex + 1) }}
                </span>
                <div v-if="lobbyStore.isHost" class="flex items-center gap-1.5 flex-wrap justify-center">
                  <button
                    v-if="!slot.reserved"
                    type="button"
                    :data-testid="`add-ai-seat-${slot.seatIndex}`"
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-dark-surface-container-high border border-dark-outline-variant hover:border-golden-yellow font-label text-[11px] text-cream-white"
                    @click="mpStore.addAIToSeat(slot.seatIndex)"
                  >
                    <Bot class="w-3 h-3 text-golden-yellow" /> + {{ DARIJA.multiplayer.addBot }}
                  </button>
                  <button
                    type="button"
                    :data-testid="`reserve-seat-${slot.seatIndex}`"
                    class="inline-flex items-center gap-1 px-2 py-1 rounded-md border font-label text-[10px] transition-colors"
                    :class="slot.reserved
                      ? 'bg-golden-yellow/20 border-golden-yellow text-golden-yellow'
                      : 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface-variant hover:text-cream-white'"
                    @click="mpStore.toggleSeatReserved(slot.seatIndex)"
                  >
                    {{ slot.reserved ? DARIJA.multiplayer.releaseSeat : DARIJA.multiplayer.reservedSeat }}
                  </button>
                </div>
              </div>
            </template>
          </article>
        </section>

        <!-- Right Column: Character + 3D Token Preview & Host Match Settings -->
        <section class="lg:col-span-5 flex flex-col gap-4">
          <!-- Character & 3D Token Preview -->
          <div class="rounded-xl bg-dark-surface-container/95 border border-dark-outline-variant p-4 shadow-xl flex flex-col gap-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-headline text-headline-md text-cream-white">Chakhsiya &amp; Pion 3D</h2>
              <span
                v-if="localSlot?.characterId"
                class="font-label text-label-sm text-golden-yellow"
              >
                {{ CHARACTERS[localSlot.characterId].name }} · {{ TOKENS[localTokenId]?.name }}
              </span>
            </div>

            <div class="flex items-center gap-3 p-2.5 rounded-lg bg-dark-surface-container-low border border-dark-outline-variant">
              <TokenPreview3D :token-id="localTokenId" size="sm" show-controls />
              <div class="grid grid-cols-6 gap-1 flex-1" aria-label="Khtar pion 3D">
                <button
                  v-for="tok in TOKEN_LIST"
                  :key="tok.id"
                  type="button"
                  :disabled="takenTokensByOthers.includes(tok.id)"
                  :title="tok.name"
                  class="p-1 rounded flex items-center justify-center border transition-all"
                  :class="[
                    localTokenId === tok.id
                      ? 'bg-dark-surface-container-high border-2 border-golden-yellow'
                      : takenTokensByOthers.includes(tok.id)
                        ? 'opacity-35 cursor-not-allowed border-dark-outline-variant'
                        : 'border-dark-outline-variant hover:border-golden-yellow/60',
                  ]"
                  @click="mpStore.selectToken(tok.id)"
                >
                  <CharacterTokenSvg :token-id="tok.id" size="sm" />
                </button>
              </div>
            </div>

            <div class="grid grid-cols-4 gap-2">
              <button
                v-for="char in CHARACTER_LIST"
                :key="char.id"
                type="button"
                :disabled="takenByOthers.includes(char.id)"
                class="rounded-lg p-1.5 flex flex-col items-center gap-1 border transition-all"
                :class="[
                  localSlot?.characterId === char.id
                    ? 'bg-dark-surface-container-high border-2 border-golden-yellow'
                    : takenByOthers.includes(char.id)
                      ? 'bg-dark-surface-container-low border-dark-outline-variant opacity-40 cursor-not-allowed'
                      : 'bg-dark-surface-container-low border-dark-outline-variant hover:border-golden-yellow/60',
                ]"
                @click="mpStore.selectCharacter(char.id)"
              >
                <img
                  :src="char.image"
                  :alt="char.name"
                  class="w-full aspect-square rounded-md object-cover object-top"
                />
                <span class="font-label text-[10px] text-cream-white truncate w-full text-center">
                  {{ char.name }}
                </span>
              </button>
            </div>
          </div>

          <!-- Match Rules -->
          <div class="rounded-xl bg-dark-surface-container/95 border border-dark-outline-variant p-4 shadow-xl flex flex-col gap-3">
            <header class="flex items-center justify-between border-b border-dark-outline-variant pb-2">
              <h2 class="font-headline text-headline-md text-golden-yellow">9awanin dyal room</h2>
              <SlidersHorizontal class="w-4 h-4 text-golden-yellow" />
            </header>

            <div class="flex flex-col gap-2 text-body-md">
              <div class="flex items-center justify-between gap-2">
                <span class="text-dark-on-surface-variant">Flouss f l-bda</span>
                <div v-if="lobbyStore.isHost" class="flex gap-1.5">
                  <button
                    v-for="c in ([1000, 1500, 2000] as const)"
                    :key="c"
                    type="button"
                    class="px-2.5 py-1 rounded font-mono text-mono-md"
                    :class="room.rules.startingCash === c ? 'bg-golden-yellow text-dark-on-secondary' : 'bg-dark-surface-container-high text-cream-white'"
                    @click="mpStore.updateHostLobbySettings({ rules: { startingCash: c } })"
                  >
                    {{ formatDH(c) }}
                  </button>
                </div>
                <span v-else class="font-mono text-mono-md text-golden-yellow">{{ formatDH(room.rules.startingCash) }}</span>
              </div>

              <div class="flex items-center justify-between gap-2">
                <span class="text-dark-on-surface-variant">Sor3at l3ba</span>
                <div v-if="lobbyStore.isHost" class="flex gap-1.5">
                  <button
                    v-for="p in (['classic', 'quick'] as const)"
                    :key="p"
                    type="button"
                    class="px-2.5 py-1 rounded font-label text-label-sm"
                    :class="room.rules.pace === p ? 'bg-light-tertiary text-white' : 'bg-dark-surface-container-high text-cream-white'"
                    @click="mpStore.updateHostLobbySettings({ rules: { pace: p } })"
                  >
                    {{ p === 'classic' ? 'Klasik' : 'Khfif' }}
                  </button>
                </div>
                <span v-else class="font-label text-label-sm text-cream-white">{{ room.rules.pace === 'classic' ? 'Klasik' : 'Khfif' }}</span>
              </div>

              <div class="flex items-center justify-between gap-2">
                <span class="text-dark-on-surface-variant">Mostawa dyal botat</span>
                <div v-if="lobbyStore.isHost" class="flex gap-1.5">
                  <button
                    v-for="d in (['easy', 'normal', 'hard'] as const)"
                    :key="d"
                    type="button"
                    class="px-2.5 py-1 rounded font-label text-label-sm"
                    :class="room.aiDifficulty === d ? 'bg-light-primary text-white' : 'bg-dark-surface-container-high text-cream-white'"
                    @click="mpStore.updateHostLobbySettings({ aiDifficulty: d })"
                  >
                    {{ d === 'easy' ? 'Sahel' : d === 'normal' ? 'Mtewset' : 'S3ib' }}
                  </button>
                </div>
                <span v-else class="font-label text-label-sm text-cream-white">{{ room.aiDifficulty === 'easy' ? 'Sahel' : room.aiDifficulty === 'normal' ? 'Mtewset' : 'S3ib' }}</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <!-- Bottom Action Bar -->
      <footer class="max-w-7xl w-full mx-auto flex items-center justify-between gap-4 flex-wrap pt-3 border-t border-dark-outline-variant/60">
        <div class="text-body-md text-dark-on-surface-variant">
          <span v-if="startError" class="text-vibrant-red">{{ startError }}</span>
          <span v-else-if="lobbyStore.isHost && !startEligibility.allowed">{{ startEligibility.reason }}</span>
          <span v-else>{{ DARIJA.multiplayer.allReadyHint }}</span>
        </div>

        <div class="flex items-center gap-3 ml-auto">
          <button
            v-if="!lobbyStore.isHost"
            type="button"
            class="h-12 px-8 rounded-md border-b-4 shadow-xl font-headline text-headline-md flex items-center gap-2 transition-transform active:translate-y-0.5"
            :class="
              localSlot?.ready
                ? 'bg-golden-yellow text-dark-on-secondary border-light-secondary'
                : 'bg-light-primary text-light-on-primary border-dark-on-primary'
            "
            @click="toggleGuestReady"
          >
            <CheckCircle2 class="w-5 h-5" />
            <span>{{ localSlot?.ready ? DARIJA.multiplayer.readyConfirmed : DARIJA.multiplayer.markReady }}</span>
          </button>

          <button
            v-else
            type="button"
            :disabled="!startEligibility.allowed"
            class="h-12 px-8 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-xl font-headline text-headline-md flex items-center gap-2 hover:brightness-110 disabled:opacity-45 disabled:pointer-events-none"
            @click="handleStartGame"
          >
            <Play class="w-5 h-5 fill-current" />
            <span>{{ DARIJA.nav.startGame }}</span>
          </button>
        </div>
      </footer>
    </template>
  </div>
</template>
