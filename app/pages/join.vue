<script setup lang="ts">
import { CHARACTERS, CHARACTER_LIST } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import { isValidRoomCode, normalizeRoomCode, validatePlayerName } from '~/networking/validation'
import { audioService } from '~/services/audio.service'
import { useMultiplayerStore } from '~/stores/multiplayer.store'
import { useProfileStore } from '~/stores/profile.store'
import { ArrowLeft, LogIn, Loader2, Pencil, Eye, UserPlus } from 'lucide-vue-next'

const route = useRoute()
const profileStore = useProfileStore()
const mpStore = useMultiplayerStore()

const roomCode = ref('')
const alternateName = ref('')
const showNameEdit = ref(false)
const connecting = ref(false)
const errorMsg = ref('')

onMounted(() => {
  profileStore.hydrate()
  alternateName.value = profileStore.username
  const qRoom = typeof route.query.room === 'string' ? route.query.room : ''
  roomCode.value = normalizeRoomCode(qRoom)
})

watch(
  () => profileStore.username,
  (val) => {
    if (val && !showNameEdit.value) {
      alternateName.value = val
    }
  },
)

const joinDisplayName = computed(() =>
  showNameEdit.value ? alternateName.value : profileStore.username,
)

async function handleJoin(lateMode?: 'play' | 'spectate') {
  audioService.playSfx('click')
  errorMsg.value = ''
  const code = normalizeRoomCode(roomCode.value)
  roomCode.value = code
  if (!isValidRoomCode(code)) {
    errorMsg.value = DARIJA.validation.invalidRoomCode
    return
  }
  const nameCheck = validatePlayerName(joinDisplayName.value)
  if (!nameCheck.valid) {
    errorMsg.value = nameCheck.reason ?? DARIJA.validation.emptyName
    showNameEdit.value = true
    return
  }
  connecting.value = true
  try {
    await mpStore.joinOnlineRoom(code, nameCheck.sanitized, lateMode)
    if (!mpStore.lateJoinPendingMessage && !mpStore.isSpectator) {
      navigateTo('/lobby')
    }
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Ma t9derch tdkhol l room.'
    if (mpStore.lastJoinErrorCode === 'DUPLICATE_NAME' || mpStore.lastJoinErrorCode === 'BAD_USERNAME') {
      showNameEdit.value = true
      alternateName.value = nameCheck.sanitized
    }
  } finally {
    connecting.value = false
  }
}
</script>

<template>
  <div class="min-h-screen w-full flex items-center justify-center p-4 sm:p-8 bg-gradient-to-br from-dark-surface-container-lowest via-deep-navy to-dark-surface-container-low">
    <main class="w-full max-w-lg rounded-xl bg-dark-surface-container/95 border-2 border-golden-yellow p-6 sm:p-8 shadow-2xl flex flex-col gap-5">
      <header class="flex items-center gap-3">
        <NuxtLink
          to="/online"
          :aria-label="DARIJA.nav.back"
          class="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high text-cream-white border border-dark-outline-variant hover:text-golden-yellow"
        >
          <ArrowLeft class="w-5 h-5" />
        </NuxtLink>
        <div>
          <span class="font-label text-label-sm text-golden-yellow uppercase block">{{ DARIJA.nav.inviteFriends }}</span>
          <h1 class="font-headline text-display-lg-mobile sm:text-display-lg text-cream-white leading-none">
            {{ DARIJA.nav.joinRoom }}
          </h1>
        </div>
      </header>

      <div
        v-if="mpStore.lateJoinPendingMessage"
        class="rounded-lg bg-royal-blue/20 border border-royal-blue px-4 py-3 text-body-md text-cream-white flex items-center gap-2"
      >
        <Loader2 class="w-4 h-4 animate-spin text-golden-yellow shrink-0" />
        <span>{{ mpStore.lateJoinPendingMessage }}</span>
      </div>

      <div
        v-if="errorMsg"
        role="alert"
        class="rounded-lg bg-light-error/20 border border-vibrant-red px-4 py-3 text-body-md text-cream-white flex flex-col gap-2"
      >
        <span>{{ errorMsg }}</span>
        <div v-if="mpStore.lastJoinErrorCode === 'ALREADY_STARTED'" class="flex items-center gap-2 flex-wrap pt-1">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-golden-yellow text-dark-on-secondary font-label text-label-sm"
            @click="handleJoin('play')"
          >
            <UserPlus class="w-3.5 h-3.5" /> {{ DARIJA.multiplayer.lateJoin }}
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-dark-surface-container-high border border-dark-outline-variant text-cream-white font-label text-label-sm"
            @click="handleJoin('spectate')"
          >
            <Eye class="w-3.5 h-3.5 text-dark-tertiary" /> {{ DARIJA.multiplayer.spectate }}
          </button>
        </div>
      </div>

      <div class="flex flex-col gap-4">
        <div>
          <label for="join-room-code" class="font-label text-label-sm text-dark-on-surface-variant block mb-1">
            {{ DARIJA.nav.roomCode }}
          </label>
          <input
            id="join-room-code"
            v-model="roomCode"
            type="text"
            maxlength="6"
            placeholder="X7K9MP"
            class="w-full rounded-md bg-dark-surface-container-lowest border-2 border-dark-outline-variant px-4 py-3 font-mono text-mono-lg tracking-[0.25em] uppercase text-center text-golden-yellow focus:border-golden-yellow focus:outline-none"
            @input="roomCode = normalizeRoomCode(roomCode)"
          />
        </div>

        <div class="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant p-3.5 flex flex-col gap-2">
          <div class="flex items-center justify-between gap-2">
            <span class="font-label text-label-sm text-dark-on-surface-variant">Smiytek f room</span>
            <button
              v-if="!showNameEdit"
              type="button"
              class="inline-flex items-center gap-1 text-[11px] font-label text-golden-yellow hover:underline"
              @click="showNameEdit = true; alternateName = profileStore.username"
            >
              <Pencil class="w-3 h-3" /> {{ DARIJA.settings.editName }}
            </button>
          </div>
          <div v-if="!showNameEdit" class="flex items-center gap-2.5">
            <img
              :src="CHARACTERS[profileStore.characterId].image"
              :alt="profileStore.username"
              class="w-9 h-9 rounded-md object-cover object-top border-2"
              :style="{ borderColor: CHARACTERS[profileStore.characterId].colorHex }"
            />
            <span
              class="font-headline text-headline-md"
              :style="{ color: CHARACTERS[profileStore.characterId].colorHex }"
            >
              {{ profileStore.username }}
            </span>
          </div>
          <input
            v-else
            id="join-username"
            v-model="alternateName"
            type="text"
            maxlength="20"
            placeholder="Kteb smiya okhra l had room..."
            class="w-full rounded-md bg-dark-surface-container-high border border-golden-yellow px-3.5 py-2 text-body-md text-cream-white focus:outline-none"
          />
        </div>

        <div>
          <span class="font-label text-label-sm text-dark-on-surface-variant block mb-2">
            Chakhsiya li bghiti ({{ CHARACTERS[profileStore.characterId].name }})
          </span>
          <div class="grid grid-cols-6 gap-2">
            <button
              v-for="char in CHARACTER_LIST"
              :key="char.id"
              type="button"
              :title="char.name"
              class="aspect-square rounded-lg overflow-hidden border-2 transition-transform"
              :class="profileStore.characterId === char.id ? 'border-golden-yellow scale-105' : 'border-dark-outline-variant opacity-75 hover:opacity-100'"
              @click="profileStore.setCharacterId(char.id)"
            >
              <img :src="char.image" :alt="char.name" class="w-full h-full object-cover object-top" />
            </button>
          </div>
        </div>
      </div>

      <button
        type="button"
        :disabled="connecting || roomCode.length < 6"
        class="w-full h-12 rounded-md bg-light-primary text-light-on-primary border-b-4 border-dark-on-primary shadow-xl flex items-center justify-center gap-2 font-headline text-headline-md hover:brightness-110 disabled:opacity-50"
        @click="handleJoin()"
      >
        <Loader2 v-if="connecting" class="w-5 h-5 animate-spin" />
        <LogIn v-else class="w-5 h-5" />
        <span>{{ connecting ? 'Kan-connectiw...' : DARIJA.nav.joinRoom }}</span>
      </button>
    </main>
  </div>
</template>
