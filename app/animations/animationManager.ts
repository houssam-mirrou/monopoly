import { AnimationQueue } from '~/animations/animationQueue'
import {
  animationPresentation,
  type AnimationContext,
} from '~/animations/animationState'
import { runCardAnimation } from '~/animations/cardAnimation'
import { runConstructionAnimation } from '~/animations/constructionAnimation'
import { runDiceAnimation } from '~/animations/diceAnimation'
import { runMovementAnimation } from '~/animations/movementAnimation'
import { runPoliceArrestAnimation } from '~/animations/policeAnimation'
import { runTransactionAnimation } from '~/animations/transactionAnimation'
import { runVictoryAnimation } from '~/animations/victoryAnimation'
import type { BoardScene } from '~/rendering/boardScene'
import type { GameState, VisualGameEvent } from '~/types/game'

export interface AnimationPlaybackOptions {
  durationScale: number
  diceAnimations: boolean
  movementAnimations: boolean
  specialEventAnimations: boolean
  skipCinematics: boolean
  reducedMotion: boolean
}

class CentralizedAnimationManager {
  private queue = new AnimationQueue()
  private scene: BoardScene | null = null
  private processing = false
  private cancelFlag = false
  private latestState: GameState | null = null
  private latestOpts: AnimationPlaybackOptions = {
    durationScale: 1,
    diceAnimations: true,
    movementAnimations: true,
    specialEventAnimations: true,
    skipCinematics: false,
    reducedMotion: false,
  }
  private onQueueDrained?: () => void

  public attachScene(scene: BoardScene | null): void {
    this.scene = scene
  }

  public setOnQueueDrained(cb: (() => void) | undefined): void {
    this.onQueueDrained = cb
  }

  public seedInitialState(state: GameState): void {
    this.latestState = state
    this.queue.seedSeen(state.visualEvents)
    this.scene?.syncState(state)
    if (state.lastDice) {
      this.scene?.diceRenderer.setDiceInstant(
        state.lastDice.die1 as 1 | 2 | 3 | 4 | 5 | 6,
        state.lastDice.die2 as 1 | 2 | 3 | 4 | 5 | 6,
      )
    }
  }

  public syncAndEnqueue(state: GameState, opts: AnimationPlaybackOptions): void {
    this.latestState = state
    this.latestOpts = { ...opts }

    // Always keep non-moving buildings synced
    this.scene?.effectsManager.syncBuildingsFromState(state)

    if (typeof document !== 'undefined' && document.hidden) {
      this.queue.seedSeen(state.visualEvents)
      this.scene?.tokenRenderer.syncFromState(state, false)
      return
    }

    const added = this.queue.enqueue(state.visualEvents)
    if (added > 0) {
      this.pump()
    } else if (!this.processing) {
      this.scene?.tokenRenderer.syncFromState(state, true)
    }
  }

  public skipAll(): void {
    this.cancelFlag = true
    this.queue.clear()
    animationPresentation.isAnimating = false
    animationPresentation.diceRolling = false
    animationPresentation.movingPlayerId = null
    animationPresentation.movingDisplaySpaceId = null
    animationPresentation.remainingSteps = 0
    animationPresentation.policeAlert = null
    this.scene?.effectsManager.setPoliceScene({ active: false })
    if (this.latestState) {
      for (const p of this.latestState.players) {
        this.scene?.tokenRenderer.clearOverrideTransform(p.id)
      }
      this.scene?.tokenRenderer.syncFromState(this.latestState, false)
      this.scene?.tokenRenderer.snapAllToTargets()
    }
    this.onQueueDrained?.()
  }

  public recoverFromHiddenTab(wasHiddenDurationMs: number): void {
    if (!this.latestState) return
    const hadPending = this.processing || this.queue.length > 0 || wasHiddenDurationMs >= 1500
    if (!hadPending) return
    this.skipAll()
    animationPresentation.bannerToast = {
      id: `tab_recover_${Date.now()}`,
      text: 'Rje3ti? L3ba rah t7eynat. Dakchi li fatek ma ghadi nchghlohch mn jdid.',
      tone: 'blue',
    }
  }

  public reset(): void {
    this.cancelFlag = true
    this.processing = false
    this.queue.reset()
    this.latestState = null
    animationPresentation.isAnimating = false
    animationPresentation.diceRolling = false
    animationPresentation.movingPlayerId = null
    animationPresentation.movingDisplaySpaceId = null
    animationPresentation.remainingSteps = 0
    animationPresentation.highlightedSpaceId = null
    animationPresentation.policeAlert = null
    animationPresentation.bannerToast = null
  }

  private async pump(): Promise<void> {
    if (this.processing) return
    this.processing = true
    this.cancelFlag = false
    animationPresentation.isAnimating = true

    try {
      while (this.queue.length > 0 && !this.cancelFlag) {
        const event = this.queue.shift()
        if (!event || !this.latestState) continue
        await this.runSingleEvent(event)
      }
    } finally {
      this.processing = false
      animationPresentation.isAnimating = false
      if (this.latestState) {
        this.scene?.tokenRenderer.syncFromState(this.latestState, false)
      }
      this.onQueueDrained?.()
    }
  }

  private async runSingleEvent(event: VisualGameEvent): Promise<void> {
    if (!this.latestState) return
    const ctx: AnimationContext = {
      scene: this.scene,
      state: this.latestState,
      ...this.latestOpts,
      isCancelled: () => this.cancelFlag,
    }

    switch (event.type) {
      case 'DICE_ROLLED':
        await runDiceAnimation(event, ctx)
        break
      case 'PLAYER_MOVEMENT_STARTED':
        await runMovementAnimation(event, ctx)
        break
      case 'PLAYER_MOVEMENT_COMPLETED':
        this.scene?.tokenRenderer.syncFromState(this.latestState, false)
        break
      case 'PLAYER_ARRESTED':
        await runPoliceArrestAnimation(event, ctx)
        break
      case 'PLAYER_SENT_TO_JAIL':
        this.scene?.tokenRenderer.syncFromState(this.latestState, false)
        break
      case 'HOUSE_BUILT':
      case 'HOTEL_BUILT':
        await runConstructionAnimation(event, ctx)
        break
      case 'CARD_DRAWN':
        await runCardAnimation(event, ctx)
        break
      case 'PASSED_GO':
      case 'PROPERTY_PURCHASED':
      case 'RENT_PAID':
      case 'TAX_PAID':
      case 'FREE_PARKING_STOP':
      case 'PLAYER_BANKRUPT':
      case 'TRADE_SENT':
      case 'TRADE_ACCEPTED':
      case 'TRADE_DECLINED':
      case 'TRADE_CANCELLED':
        await runTransactionAnimation(event, ctx)
        break
      case 'GAME_WON':
        await runVictoryAnimation(event, ctx)
        break
    }
  }
}

export const animationManager = new CentralizedAnimationManager()
