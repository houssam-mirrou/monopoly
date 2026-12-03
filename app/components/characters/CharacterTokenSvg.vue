<script setup lang="ts">
import type { CharacterId, TokenId } from '~/types/game'
import { CHARACTERS } from '~/data/characters'
import { TOKENS } from '~/data/tokens'

const props = withDefaults(
  defineProps<{
    characterId?: CharacterId
    tokenId?: TokenId
    size?: 'sm' | 'md' | 'lg'
  }>(),
  { size: 'md' },
)

const resolvedTokenId = computed<TokenId>(() => {
  if (props.tokenId) return props.tokenId
  if (props.characterId && CHARACTERS[props.characterId]) {
    return CHARACTERS[props.characterId].defaultTokenId
  }
  return 'top_hat'
})

const tokenDef = computed(() => TOKENS[resolvedTokenId.value] ?? TOKENS.top_hat)
const ringColor = computed(() => {
  if (props.characterId && CHARACTERS[props.characterId]) {
    return CHARACTERS[props.characterId].ringClass
  }
  return 'border-golden-yellow'
})

const sizeClass = computed(() => {
  if (props.size === 'sm') return 'w-5 h-5'
  if (props.size === 'lg') return 'w-10 h-10'
  return 'w-6 h-6'
})
</script>

<template>
  <div
    :class="[
      'token-3d rounded-full border-2 bg-deep-navy flex items-center justify-center shrink-0 select-none',
      ringColor,
      sizeClass,
    ]"
    :title="tokenDef.name"
  >
    <svg viewBox="0 0 24 24" class="w-3/5 h-3/5" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Top Hat -->
      <g v-if="resolvedTokenId === 'top_hat'">
        <rect x="7" y="4" width="10" height="11" rx="1.5" fill="#F5C451" stroke="#FFF7E6" stroke-width="1.4" />
        <path d="M7 12.5h10" stroke="#EF4444" stroke-width="2" />
        <path d="M3 16h18" stroke="#FFF7E6" stroke-width="2.4" stroke-linecap="round" />
      </g>

      <!-- Wrench -->
      <g v-else-if="resolvedTokenId === 'wrench'">
        <path
          d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"
          fill="#F5C451"
          stroke="#FFF7E6"
          stroke-width="1.5"
        />
      </g>

      <!-- Robot -->
      <g v-else-if="resolvedTokenId === 'robot'">
        <rect x="5" y="7" width="14" height="12" rx="3" fill="#8B5CF6" stroke="#38BDF8" stroke-width="1.5" />
        <path d="M12 3v4" stroke="#F5C451" stroke-width="2" stroke-linecap="round" />
        <circle cx="9.5" cy="12" r="1.5" fill="#38BDF8" />
        <circle cx="14.5" cy="12" r="1.5" fill="#38BDF8" />
        <path d="M9 16h6" stroke="#FFF7E6" stroke-width="1.4" stroke-linecap="round" />
      </g>

      <!-- Bull -->
      <g v-else-if="resolvedTokenId === 'bull'">
        <path d="M4 6c2 4 4 5 8 5s6-1 8-5" stroke="#FFF7E6" stroke-width="2" stroke-linecap="round" />
        <polygon points="6,10 18,10 15,20 9,20" fill="#16A34A" stroke="#F5C451" stroke-width="1.5" />
      </g>

      <!-- Compass -->
      <g v-else-if="resolvedTokenId === 'compass'">
        <circle cx="12" cy="12" r="9" fill="#F97316" stroke="#FFF7E6" stroke-width="1.6" />
        <polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5" fill="#F5C451" stroke="#101827" stroke-width="1" />
      </g>

      <!-- Skyscraper -->
      <g v-else-if="resolvedTokenId === 'skyscraper'">
        <path d="M12 2v3M8 21V9l4-4 4 4v12H8z" fill="#38BDF8" stroke="#FFF7E6" stroke-width="1.5" />
        <path d="M5 21V13h3m8 8V13h3M11 11h2m-2 4h2" stroke="#FFF7E6" stroke-width="1.4" />
      </g>

      <!-- Vintage Sports Car -->
      <g v-else-if="resolvedTokenId === 'sports_car'">
        <path d="M4 14l2-5h11l3 5v3H4v-3z" fill="#EF4444" stroke="#FFF7E6" stroke-width="1.5" />
        <circle cx="7.5" cy="17.5" r="2" fill="#F5C451" />
        <circle cx="16.5" cy="17.5" r="2" fill="#F5C451" />
      </g>

      <!-- Royal Crown -->
      <g v-else-if="resolvedTokenId === 'crown'">
        <path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 18z" fill="#F5C451" stroke="#A855F7" stroke-width="1.4" />
      </g>

      <!-- Battleship / Ship -->
      <g v-else-if="resolvedTokenId === 'ship'">
        <path d="M12 4v10M12 5l6 6h-6" fill="#38BDF8" stroke="#FFF7E6" stroke-width="1.4" />
        <path d="M3 15h18l-2 4H5l-2-4z" fill="#0284C7" stroke="#FFF7E6" stroke-width="1.4" />
      </g>

      <!-- Magic Wand -->
      <g v-else-if="resolvedTokenId === 'wand'">
        <path d="M5 19L16 8" stroke="#EC4899" stroke-width="2.4" stroke-linecap="round" />
        <polygon points="17,3 18.2,6 21,6.5 18.8,8.5 19.3,11.5 17,10 14.7,11.5 15.2,8.5 13,6.5 15.8,6" fill="#F5C451" />
      </g>

      <!-- Chef Hat -->
      <g v-else-if="resolvedTokenId === 'chef_hat'">
        <path d="M6 12a4 4 0 0 1 1-7.8 4.5 4.5 0 0 1 10 0A4 4 0 0 1 18 12v7H6v-7z" fill="#FFF7E6" stroke="#F59E0B" stroke-width="1.5" />
        <path d="M6 16h12" stroke="#F59E0B" stroke-width="1.6" />
      </g>

      <!-- Rocket -->
      <g v-else>
        <path d="M12 2c3.5 3.2 4.5 7.5 4.5 12h-9c0-4.5 1-8.8 4.5-12z" fill="#E2E8F0" stroke="#06B6D4" stroke-width="1.5" />
        <circle cx="12" cy="9.5" r="2" fill="#06B6D4" />
        <path d="M9.5 16l2.5 5 2.5-5" fill="#F97316" />
      </g>
    </svg>
  </div>
</template>
