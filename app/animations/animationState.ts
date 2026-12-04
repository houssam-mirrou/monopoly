import { reactive } from 'vue'
import type { BoardScene } from '~/rendering/boardScene'
import type { GameState } from '~/types/game'

export interface VisualPlayerLocation {
  position: number
  inJail: boolean
}

export interface AnimationPresentationState {
  isAnimating: boolean
  diceRolling: boolean
  displayedDice: { die1: number; die2: number } | null
  visualPositions: Record<string, VisualPlayerLocation>
  movingPlayerId: string | null
  movingDisplaySpaceId: number | null
  remainingSteps: number
  highlightedSpaceId: number | null
  policeAlert: {
    active: boolean
    playerId: string
    playerName: string
    reason: string
    spaceId: number
  } | null
  bannerToast: {
    id: string
    text: string
    tone: 'gold' | 'emerald' | 'red' | 'blue'
  } | null
}

export const animationPresentation = reactive<AnimationPresentationState>({
  isAnimating: false,
  diceRolling: false,
  displayedDice: null,
  visualPositions: {},
  movingPlayerId: null,
  movingDisplaySpaceId: null,
  remainingSteps: 0,
  highlightedSpaceId: null,
  policeAlert: null,
  bannerToast: null,
})

export function setVisualPlayerLocation(
  playerId: string,
  position: number,
  inJail: boolean,
): void {
  animationPresentation.visualPositions[playerId] = { position, inJail }
}

export interface AnimationContext {
  scene: BoardScene | null
  state: GameState
  durationScale: number
  diceAnimations: boolean
  movementAnimations: boolean
  specialEventAnimations: boolean
  skipCinematics: boolean
  reducedMotion: boolean
  setVisualLocation?: (playerId: string, position: number, inJail: boolean) => void
  syncVisualState?: (instant?: boolean) => void
  onCancel?: (cb: () => void) => () => void
  isCancelled: () => boolean
}

export function waitMs(
  ms: number,
  isCancelled?: () => boolean,
  onCancel?: (cb: () => void) => () => void,
): Promise<void> {
  if (ms <= 0 || isCancelled?.()) return Promise.resolve()
  if (!isCancelled && !onCancel) {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }
  return new Promise((resolve) => {
    let settled = false
    let timer: ReturnType<typeof setTimeout> | null = null
    let unsub: (() => void) | undefined
    const finish = () => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      unsub?.()
      resolve()
    }
    if (onCancel) {
      unsub = onCancel(finish)
    }
    if (isCancelled?.()) {
      finish()
      return
    }
    timer = setTimeout(finish, ms)
  })
}

export function animateRaf(
  durationMs: number,
  isCancelled: () => boolean,
  onFrame: (progress: number) => void,
  onCancel?: (cb: () => void) => () => void,
): Promise<void> {
  if (isCancelled()) return Promise.resolve()
  if (durationMs <= 16 || typeof requestAnimationFrame === 'undefined') {
    onFrame(1)
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    let settled = false
    let rafId: number | null = null
    let unsub: (() => void) | undefined
    const finish = () => {
      if (settled) return
      settled = true
      if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(rafId)
      }
      unsub?.()
      resolve()
    }
    if (onCancel) {
      unsub = onCancel(finish)
    }
    const start = performance.now()
    const step = (now: number) => {
      if (settled || isCancelled()) {
        finish()
        return
      }
      const p = Math.min(1, (now - start) / durationMs)
      onFrame(p)
      if (p >= 1) {
        finish()
      } else {
        rafId = requestAnimationFrame(step)
      }
    }
    rafId = requestAnimationFrame(step)
  })
}
