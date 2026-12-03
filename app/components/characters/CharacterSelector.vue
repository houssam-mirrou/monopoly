<script setup lang="ts">
import { CHARACTERS, CHARACTER_LIST } from '~/data/characters'
import { TOKENS, TOKEN_LIST } from '~/data/tokens'
import { audioService } from '~/services/audio.service'
import type { CharacterId, TokenId } from '~/types/game'
import CharacterTokenSvg from '~/components/characters/CharacterTokenSvg.vue'
import TokenPreview3D from '~/components/characters/TokenPreview3D.vue'
import { CheckCircle2, Sparkles, Zap, Frown, Smile } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    modelValue: CharacterId
    tokenId?: TokenId
    takenCharacters?: CharacterId[]
    takenTokens?: TokenId[]
    badgeText?: string
    compact?: boolean
    allowIndependentToken?: boolean
  }>(),
  {
    tokenId: undefined,
    takenCharacters: () => [],
    takenTokens: () => [],
    badgeText: 'SELECTED',
    compact: false,
    allowIndependentToken: true,
  },
)

const emit = defineEmits<{
  'update:modelValue': [CharacterId]
  'update:tokenId': [TokenId]
}>()

const reaction = ref<'normal' | 'happy' | 'sad' | 'surprised' | 'victory'>('victory')

const selectedChar = computed(() => CHARACTERS[props.modelValue])
const activeTokenId = computed<TokenId>(() => props.tokenId ?? selectedChar.value.defaultTokenId)
const activeToken = computed(() => TOKENS[activeTokenId.value] ?? TOKENS.top_hat)

const originalCast = computed(() => CHARACTER_LIST.slice(0, 6))
const expandedCast = computed(() => CHARACTER_LIST.slice(6, 12))

function selectCharacter(id: CharacterId) {
  if (props.takenCharacters.includes(id) && id !== props.modelValue) return
  audioService.playSfx('ui_select')
  emit('update:modelValue', id)
  // Auto-sync matching signature token if available and not explicitly taken
  const defToken = CHARACTERS[id].defaultTokenId
  if (!props.takenTokens.includes(defToken) || defToken === activeTokenId.value) {
    emit('update:tokenId', defToken)
  }
}

function selectToken(id: TokenId) {
  if (props.takenTokens.includes(id) && id !== activeTokenId.value) return
  audioService.playSfx('ui_click')
  emit('update:tokenId', id)
}
</script>

<template>
  <div :class="compact ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start' : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'">
    <!-- Spotlight Preview + 3D Token Pedestal -->
    <section class="lg:col-span-5 rounded-xl bg-dark-surface-container/95 backdrop-blur-md border-2 border-golden-yellow p-4 sm:p-5 shadow-2xl flex flex-col gap-3">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-tertiary text-light-on-tertiary font-label text-label-sm">
          {{ badgeText }}
        </span>
        <div class="flex items-center gap-2 px-3 py-1 rounded-full bg-dark-surface-container-high border border-dark-outline-variant">
          <CharacterTokenSvg :character-id="modelValue" :token-id="activeTokenId" size="sm" />
          <span class="font-label text-label-sm text-cream-white">{{ activeToken.name }}</span>
        </div>
      </div>

      <!-- Character Portrait + Interactive 3D Token Pedestal Split -->
      <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
        <div class="sm:col-span-7 relative rounded-lg overflow-hidden bg-dark-surface-container-lowest border border-dark-outline-variant aspect-[4/3] sm:aspect-auto sm:min-h-[210px]">
          <img
            :src="selectedChar.image"
            :alt="selectedChar.name"
            class="w-full h-full object-cover object-top transition-transform duration-300"
            :class="{
              'scale-105': reaction === 'victory',
              '-rotate-1 scale-[1.03]': reaction === 'happy',
              'scale-[1.04] rotate-1': reaction === 'surprised',
              'grayscale-[25%] scale-95': reaction === 'sad',
            }"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-deep-navy/95 via-transparent to-transparent" />
          <div class="absolute bottom-2.5 left-3 right-3">
            <h2 class="font-headline text-headline-lg text-cream-white leading-tight">
              {{ selectedChar.name }}
            </h2>
            <p class="font-body text-body-sm text-dark-on-surface-variant line-clamp-2">
              {{ selectedChar.description }}
            </p>
          </div>
        </div>

        <div class="sm:col-span-5 rounded-lg bg-dark-surface-container-lowest/90 border border-dark-outline-variant p-2.5 flex flex-col items-center justify-center gap-1.5 text-center">
          <TokenPreview3D :token-id="activeTokenId" size="md" show-controls />
          <span class="font-label text-[11px] text-golden-yellow">{{ activeToken.name }}</span>
          <span class="font-body text-[10px] text-dark-on-surface-variant leading-tight">
            {{ activeToken.materialSummary }}
          </span>
        </div>
      </div>

      <!-- Reactions -->
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="font-label text-label-sm text-dark-on-surface-variant">Reactions:</span>
        <div class="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label-sm font-label border transition-colors"
            :class="reaction === 'happy' ? 'bg-emerald-green text-white border-emerald-green' : 'bg-dark-surface-container-high text-dark-primary border-dark-primary/40'"
            @click="reaction = 'happy'"
          >
            <Smile class="w-3.5 h-3.5" /> Happy
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label-sm font-label border transition-colors"
            :class="reaction === 'surprised' ? 'bg-royal-blue text-white border-royal-blue' : 'bg-dark-surface-container-high text-royal-blue border-royal-blue/40'"
            @click="reaction = 'surprised'"
          >
            <Zap class="w-3.5 h-3.5" /> Surprised
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label-sm font-label border transition-colors"
            :class="reaction === 'sad' ? 'bg-vibrant-red text-white border-vibrant-red' : 'bg-dark-surface-container-high text-dark-error border-dark-error/40'"
            @click="reaction = 'sad'"
          >
            <Frown class="w-3.5 h-3.5" /> Sad
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label-sm font-label border transition-colors"
            :class="reaction === 'victory' ? 'bg-golden-yellow text-dark-on-secondary border-golden-yellow' : 'bg-dark-surface-container-high text-golden-yellow border-golden-yellow/40'"
            @click="reaction = 'victory'"
          >
            <Sparkles class="w-3.5 h-3.5" /> Victory
          </button>
        </div>
      </div>

      <p class="font-body text-body-md text-golden-yellow italic bg-dark-surface-container-high rounded-md px-3.5 py-2 border border-dark-outline-variant">
        {{ selectedChar.quotes[reaction] }}
      </p>

      <!-- Optional Independent 3D Token Picker -->
      <div v-if="allowIndependentToken" class="pt-2 border-t border-dark-outline-variant/70 flex flex-col gap-2">
        <div class="flex items-center justify-between">
          <span class="font-label text-label-sm text-cream-white">Choose 3D Game Piece</span>
          <span class="font-label text-[10px] text-dark-on-surface-variant">12 Exclusive Tokens</span>
        </div>
        <div class="grid grid-cols-6 gap-1.5" aria-label="3D Game Pieces">
          <button
            v-for="tok in TOKEN_LIST"
            :key="tok.id"
            type="button"
            :disabled="takenTokens.includes(tok.id) && tok.id !== activeTokenId"
            :title="tok.name"
            class="p-1.5 rounded-lg flex flex-col items-center justify-center border transition-all"
            :class="[
              tok.id === activeTokenId
                ? 'bg-dark-surface-container-high border-2 border-golden-yellow shadow-md'
                : takenTokens.includes(tok.id)
                  ? 'bg-dark-surface-container-low border-dark-outline-variant opacity-35 cursor-not-allowed'
                  : 'bg-dark-surface-container-low border-dark-outline-variant hover:border-golden-yellow/60',
            ]"
            @click="selectToken(tok.id)"
          >
            <CharacterTokenSvg :token-id="tok.id" size="sm" />
          </button>
        </div>
      </div>
    </section>

    <!-- 12 Character Roster Grid in 2 Groups -->
    <section class="lg:col-span-7 flex flex-col gap-4" aria-label="Playable characters">
      <div>
        <h3 class="font-label text-label-sm text-golden-yellow uppercase tracking-wider mb-2">
          Empire Legends (Original 6)
        </h3>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <button
            v-for="char in originalCast"
            :key="char.id"
            type="button"
            :disabled="takenCharacters.includes(char.id) && char.id !== modelValue"
            class="text-left rounded-lg bg-dark-surface-container-high p-2.5 shadow-lg transition-transform duration-state-change ease-state-change flex flex-col gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-golden-yellow"
            :class="[
              char.id === modelValue
                ? 'border-2 border-golden-yellow -translate-y-0.5'
                : takenCharacters.includes(char.id)
                  ? 'border border-dark-outline-variant opacity-45 cursor-not-allowed'
                  : 'border border-dark-outline-variant hover:-translate-y-1 hover:border-golden-yellow/60 cursor-pointer',
            ]"
            @click="selectCharacter(char.id)"
          >
            <div class="relative rounded-md overflow-hidden aspect-[4/3] bg-dark-surface-container-lowest w-full">
              <img :src="char.image" :alt="char.name" class="w-full h-full object-cover object-top" />
              <span
                v-if="char.id === modelValue"
                class="absolute top-1.5 right-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-golden-yellow text-dark-on-secondary font-label text-[10px]"
              >
                <CheckCircle2 class="w-3 h-3" /> YOU
              </span>
              <span
                v-else-if="takenCharacters.includes(char.id)"
                class="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-deep-navy/90 text-dark-on-surface-variant font-label text-[10px]"
              >
                TAKEN
              </span>
            </div>
            <div class="flex items-center justify-between gap-1">
              <h4 class="font-headline text-headline-sm text-cream-white leading-tight truncate">
                {{ char.name }}
              </h4>
              <span class="w-2.5 h-2.5 rounded-full shrink-0" :style="{ backgroundColor: char.colorHex }" />
            </div>
            <p class="font-body text-[11px] text-dark-on-surface-variant truncate">
              {{ char.title }} · {{ char.tokenName }}
            </p>
          </button>
        </div>
      </div>

      <div>
        <h3 class="font-label text-label-sm text-dark-primary uppercase tracking-wider mb-2">
          Stage Wildcards (New 6 Challengers)
        </h3>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <button
            v-for="char in expandedCast"
            :key="char.id"
            type="button"
            :disabled="takenCharacters.includes(char.id) && char.id !== modelValue"
            class="text-left rounded-lg bg-dark-surface-container-high p-2.5 shadow-lg transition-transform duration-state-change ease-state-change flex flex-col gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-golden-yellow"
            :class="[
              char.id === modelValue
                ? 'border-2 border-golden-yellow -translate-y-0.5'
                : takenCharacters.includes(char.id)
                  ? 'border border-dark-outline-variant opacity-45 cursor-not-allowed'
                  : 'border border-dark-outline-variant hover:-translate-y-1 hover:border-golden-yellow/60 cursor-pointer',
            ]"
            @click="selectCharacter(char.id)"
          >
            <div class="relative rounded-md overflow-hidden aspect-[4/3] bg-dark-surface-container-lowest w-full">
              <img :src="char.image" :alt="char.name" class="w-full h-full object-cover object-top" />
              <span
                v-if="char.id === modelValue"
                class="absolute top-1.5 right-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-golden-yellow text-dark-on-secondary font-label text-[10px]"
              >
                <CheckCircle2 class="w-3 h-3" /> YOU
              </span>
              <span
                v-else-if="takenCharacters.includes(char.id)"
                class="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-deep-navy/90 text-dark-on-surface-variant font-label text-[10px]"
              >
                TAKEN
              </span>
            </div>
            <div class="flex items-center justify-between gap-1">
              <h4 class="font-headline text-headline-sm text-cream-white leading-tight truncate">
                {{ char.name }}
              </h4>
              <span class="w-2.5 h-2.5 rounded-full shrink-0" :style="{ backgroundColor: char.colorHex }" />
            </div>
            <p class="font-body text-[11px] text-dark-on-surface-variant truncate">
              {{ char.title }} · {{ char.tokenName }}
            </p>
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
