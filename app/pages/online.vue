<script setup lang="ts">
import { CHARACTERS, CHARACTER_LIST } from '~/data/characters'
import { isValidRoomCode, normalizeRoomCode, validatePlayerName } from '~/networking/validation'
import { audioService } from '~/services/audio.service'
import { useMultiplayerStore } from '~/stores/multiplayer.store'
import { useProfileStore } from '~/stores/profile.store'
import { ArrowLeft, Globe, PlusCircle, LogIn, Wifi, Loader2, Pencil } from 'lucide-vue-next'

const profileStore = useProfileStore()
const mpStore = useMultiplayerStore()

const roomNameOverride = ref('')
const showNameOverride = ref(false)
const joinCode = ref('')
const busyAction = ref<'create' | 'join' | 'reconnect' | null>(null)
const errorMsg = ref('')

onMounted(() => {
  profileStore.hydrate()
  roomNameOverride.value = profileStore.username
})

watch(
  () => profileStore.username,
  (val) => {
    if (val && !showNameOverride.value) {
      roomNameOverride.value = val
    }
  },
)

const activeJoinName = computed(() =>
  showNameOverride.value ? roomNameOverride.value : profileStore.username,
)

async function handleCreateRoom() {
  audioService.playSfx('click')
  errorMsg.value = ''
  if (!profileStore.hasSelectedName || !validatePlayerName(profileStore.username).valid) {
    errorMsg.value = 'Please choose a valid player name first.'
    return
  }
  busyAction.value = 'create'
  try {
    await mpStore.createOnlineRoom()
    navigateTo('/lobby')
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Unable to create online room.'
  } finally {
    busyAction.value = null
  }
}

async function handleJoinRoom() {
  audioService.playSfx('click')
  errorMsg.value = ''
  const code = normalizeRoomCode(joinCode.value)
  joinCode.value = code
  if (!isValidRoomCode(code)) {
    errorMsg.value = 'Enter a valid 6-character room code (e.g. X7K9MP).'
    return
  }
  const nameCheck = validatePlayerName(activeJoinName.value)
  if (!nameCheck.valid) {
    errorMsg.value = nameCheck.reason ?? 'Please choose a valid player name.'
    showNameOverride.value = true
    return
  }
  busyAction.value = 'join'
  try {
    await mpStore.joinOnlineRoom(code, nameCheck.sanitized)
    navigateTo('/lobby')
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Could not join room.'
    if (mpStore.lastJoinErrorCode === 'DUPLICATE_NAME' || mpStore.lastJoinErrorCode === 'BAD_USERNAME') {
      showNameOverride.value = true
      roomNameOverride.value = nameCheck.sanitized
    }
  } finally {
    busyAction.value = null
  }
}

async function handleReconnect() {
  audioService.playSfx('click')
  errorMsg.value = ''
  busyAction.value = 'reconnect'
  try {
    const dest = await mpStore.reconnectSavedSession()
    navigateTo(dest === 'game' ? '/game' : '/lobby')
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Reconnection failed.'
  } finally {
    busyAction.value = null
  }
}
</script>

<template>
  <div class="min-h-screen w-full flex flex-col justify-between bg-gradient-to-br from-dark-surface-container-lowest via-deep-navy to-dark-surface-container-low px-4 sm:px-gutter-xl py-gutter-lg gap-6">
    <!-- Top Bar -->
    <header class="flex items-center justify-between gap-4 max-w-6xl w-full mx-auto">
      <div class="flex items-center gap-3">
        <NuxtLink
          to="/"
          aria-label="Back to main menu"
          class="inline-flex items-center justify-center w-11 h-11 rounded-full bg-dark-surface-container-high text-cream-white border border-dark-outline-variant shadow-md hover:text-golden-yellow"
        >
          <ArrowLeft class="w-5 h-5" />
        </NuxtLink>
        <div>
          <h1 class="font-headline text-display-lg-mobile sm:text-display-lg text-golden-yellow leading-none">
            Online Multiplayer
          </h1>
          <p class="font-body text-body-md text-dark-on-surface-variant">
            Peer-to-peer WebRTC rooms — zero accounts or servers required
          </p>
        </div>
      </div>

      <span class="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-cream-white">
        <Globe class="w-4 h-4 text-dark-primary" /> P2P STAR TOPOLOGY
      </span>
    </header>

    <main class="flex-1 flex flex-col gap-6 max-w-6xl w-full mx-auto justify-center">
      <!-- Player Identity Strip -->
      <section class="rounded-xl bg-dark-surface-container/95 border border-dark-outline-variant p-5 shadow-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div class="flex items-center gap-3 flex-1">
          <img
            :src="CHARACTERS[profileStore.characterId].image"
            :alt="CHARACTERS[profileStore.characterId].name"
            class="w-14 h-14 rounded-lg object-cover object-top border-2 border-golden-yellow shrink-0"
          />
          <div class="flex-1 min-w-0">
            <span class="font-label text-label-sm text-golden-yellow uppercase block mb-0.5">
              Playing Online As
            </span>
            <div v-if="!showNameOverride" class="flex items-center gap-2.5 flex-wrap">
              <strong
                class="font-headline text-headline-md"
                :style="{ color: CHARACTERS[profileStore.characterId].colorHex }"
              >
                {{ profileStore.username || 'Player' }}
              </strong>
              <button
                type="button"
                class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-dark-surface-container-high border border-dark-outline-variant text-[11px] font-label text-cream-white hover:border-golden-yellow"
                @click="showNameOverride = true; roomNameOverride = profileStore.username"
              >
                <Pencil class="w-3 h-3 text-golden-yellow" /> Use Different Name
              </button>
            </div>
            <div v-else class="flex items-center gap-2 flex-wrap">
              <input
                id="online-username"
                v-model="roomNameOverride"
                type="text"
                maxlength="20"
                placeholder="Enter alternate room name..."
                class="w-full max-w-xs rounded-md bg-dark-surface-container-high border border-golden-yellow px-3.5 py-1.5 text-body-md text-cream-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <span class="font-label text-label-sm text-dark-on-surface-variant mr-1">Avatar:</span>
          <button
            v-for="char in CHARACTER_LIST"
            :key="char.id"
            type="button"
            :title="char.name"
            class="w-10 h-10 rounded-lg overflow-hidden border-2 transition-transform"
            :class="profileStore.characterId === char.id ? 'border-golden-yellow scale-110' : 'border-dark-outline-variant opacity-70 hover:opacity-100'"
            @click="profileStore.setCharacterId(char.id)"
          >
            <img :src="char.image" :alt="char.name" class="w-full h-full object-cover object-top" />
          </button>
        </div>
      </section>

      <!-- Reconnect Saved Session Banner -->
      <section
        v-if="profileStore.reconnectCredentials"
        class="rounded-xl bg-dark-surface-container-high border-2 border-golden-yellow p-4 flex items-center justify-between gap-4 flex-wrap shadow-xl"
      >
        <div class="flex items-center gap-3">
          <Wifi class="w-6 h-6 text-golden-yellow shrink-0" />
          <div>
            <h2 class="font-title text-title-md text-cream-white">
              Previous Room Available: <span class="font-mono text-golden-yellow">{{ profileStore.reconnectCredentials.roomCode }}</span>
            </h2>
            <p class="font-body text-body-md text-dark-on-surface-variant">
              Saved session as {{ profileStore.reconnectCredentials.username }}. Attempt to rejoin if the host is still active.
            </p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="h-10 px-4 rounded-md bg-dark-surface-container border border-dark-outline-variant font-label text-label-sm text-dark-on-surface-variant"
            @click="profileStore.clearReconnect()"
          >
            Dismiss
          </button>
          <button
            type="button"
            :disabled="busyAction !== null"
            class="h-10 px-5 rounded-md bg-golden-yellow text-dark-on-secondary border-b-4 border-light-secondary font-label text-label-lg flex items-center gap-2"
            @click="handleReconnect"
          >
            <Loader2 v-if="busyAction === 'reconnect'" class="w-4 h-4 animate-spin" />
            <span>Reconnect</span>
          </button>
        </div>
      </section>

      <!-- Error Alert -->
      <div
        v-if="errorMsg"
        role="alert"
        class="rounded-lg bg-light-error/20 border border-vibrant-red px-4 py-3 text-cream-white font-body text-body-md"
      >
        {{ errorMsg }}
      </div>

      <!-- Create Room vs Join Room Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <!-- Create Room -->
        <article class="rounded-xl bg-dark-surface-container-high border-2 border-emerald-green/70 p-6 shadow-2xl flex flex-col justify-between gap-5">
          <div class="flex flex-col gap-2">
            <div class="w-12 h-12 rounded-xl bg-light-primary text-light-on-primary flex items-center justify-center shadow-lg">
              <PlusCircle class="w-7 h-7" />
            </div>
            <h2 class="font-headline text-headline-lg text-cream-white">Create Private Room</h2>
            <p class="font-body text-body-md text-dark-on-surface-variant">
              Host a 2–8 player match directly from your browser. You’ll receive a 6-character room code and shareable invitation link.
            </p>
          </div>

          <button
            type="button"
            :disabled="busyAction !== null"
            class="w-full h-12 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-xl flex items-center justify-center gap-2 font-headline text-headline-md hover:brightness-110 active:translate-y-0.5 disabled:opacity-50"
            @click="handleCreateRoom"
          >
            <Loader2 v-if="busyAction === 'create'" class="w-5 h-5 animate-spin" />
            <PlusCircle v-else class="w-5 h-5" />
            <span>{{ busyAction === 'create' ? 'Opening Room...' : 'Create Room' }}</span>
          </button>
        </article>

        <!-- Join Room -->
        <article class="rounded-xl bg-dark-surface-container-high border-2 border-royal-blue/70 p-6 shadow-2xl flex flex-col justify-between gap-5">
          <div class="flex flex-col gap-3">
            <div class="w-12 h-12 rounded-xl bg-royal-blue text-white flex items-center justify-center shadow-lg">
              <LogIn class="w-7 h-7" />
            </div>
            <h2 class="font-headline text-headline-lg text-cream-white">Join Room by Code</h2>
            <p class="font-body text-body-md text-dark-on-surface-variant">
              Enter the 6-character code shared by your host (for example <span class="font-mono text-golden-yellow">X7K9MP</span>).
            </p>

            <input
              v-model="joinCode"
              type="text"
              maxlength="6"
              placeholder="X7K9MP"
              class="w-full rounded-md bg-dark-surface-container-lowest border-2 border-dark-outline-variant px-4 py-3 font-mono text-mono-lg tracking-[0.25em] uppercase text-center text-golden-yellow focus:border-golden-yellow focus:outline-none"
              @input="joinCode = normalizeRoomCode(joinCode)"
              @keyup.enter="handleJoinRoom"
            />
          </div>

          <button
            type="button"
            :disabled="busyAction !== null || joinCode.length < 6"
            class="w-full h-12 rounded-md bg-royal-blue text-white border-b-4 border-light-tertiary shadow-xl flex items-center justify-center gap-2 font-headline text-headline-md hover:brightness-110 active:translate-y-0.5 disabled:opacity-50"
            @click="handleJoinRoom"
          >
            <Loader2 v-if="busyAction === 'join'" class="w-5 h-5 animate-spin" />
            <LogIn v-else class="w-5 h-5" />
            <span>{{ busyAction === 'join' ? 'Connecting...' : 'Join Room' }}</span>
          </button>
        </article>
      </div>
    </main>

    <footer class="text-center font-label text-label-sm text-dark-on-surface-variant max-w-6xl w-full mx-auto">
      WebRTC DataChannels connect guests directly to the host. Configure an optional TURN server in Settings if playing across strict corporate firewalls.
    </footer>
  </div>
</template>
