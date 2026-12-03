import { reactive } from 'vue'
import type { BoardScene } from '~/rendering/boardScene'
import type { GameState } from '~/types/game'

export interface AnimationPresentationState {
  isAnimating: boolean
  diceRolling: boolean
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
  movingPlayerId: null,
  movingDisplaySpaceId: null,
  remainingSteps: 0,
  highlightedSpaceId: null,
  policeAlert: null,
  bannerToast: null,
})

export interface AnimationContext {
  scene: BoardScene | null
  state: GameState
  durationScale: number
  diceAnimations: boolean
  movementAnimations: boolean
  specialEventAnimations: boolean
  skipCinematics: boolean
  reducedMotion: boolean
  isCancelled: () => boolean
}

export function waitMs(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function animateRaf(
  durationMs: number,
  isCancelled: () => boolean,
  onFrame: (progress: number) => void,
): Promise<void> {
  if (durationMs <= 16 || typeof requestAnimationFrame === 'undefined') {
    if (!isCancelled()) onFrame(1)
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    const start = performance.now()
    const step = (now: number) => {
      if (isCancelled()) {
        onFrame(1)
        resolve()
        return
      }
      const p = Math.min(1, (now - start) / durationMs)
      onFrame(p)
      if (p >= 1) {
        resolve()
      } else {
        requestAnimationFrame(step)
      }
    }
    requestAnimationFrame(step)
  })
}
