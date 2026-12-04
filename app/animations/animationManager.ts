import { AnimationQueue } from '~/animations/animationQueue'
import {
  animationPresentation,
  setVisualPlayerLocation,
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

function isPositionVisualEvent(ev: VisualGameEvent): boolean {
  return (
    ev.type === 'PLAYER_MOVEMENT_STARTED' ||
    ev.type === 'PLAYER_ARRESTED' ||
    ev.type === 'PLAYER_RELEASED_FROM_JAIL'
  )
}

export class CentralizedAnimationManager {
  private queue = new AnimationQueue()
  private scene: BoardScene | null = null
  private activePumpEpoch: number | null = null
  private cancelFlag = false
  private epoch = 0
  private cancelListeners = new Set<() => void>()
  private activeEvent: VisualGameEvent | null = null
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
    if (!scene && this.scene && this.activePumpEpoch !== null) this.skipAll()
    this.scene = scene
    if (scene && this.latestState) {
      const visualState = this.buildVisualState(this.latestState)
      scene.syncState(visualState)
      if (!animationPresentation.isAnimating) {
        scene.tokenRenderer.snapAllToTargets()
      }
      const diceToShow = animationPresentation.displayedDice ?? this.latestState.lastDice
      if (diceToShow && !animationPresentation.diceRolling) {
        scene.diceRenderer.setDiceInstant(
          diceToShow.die1 as 1 | 2 | 3 | 4 | 5 | 6,
          diceToShow.die2 as 1 | 2 | 3 | 4 | 5 | 6,
        )
      }
    }
  }

  public setOnQueueDrained(cb: (() => void) | undefined): void {
    this.onQueueDrained = cb
  }

  public buildVisualState(state: GameState): GameState {
    const vp = animationPresentation.visualPositions
    const hasCustom = Object.keys(vp).length > 0
    if (!hasCustom) return state
    return {
      ...state,
      players: state.players.map((p) => {
        const visual = vp[p.id]
        if (!visual) return p
        return {
          ...p,
          position: visual.position,
          inJail: visual.inJail,
        }
      }),
    }
  }

  private hasPendingPositionEventsFor(playerId: string): boolean {
    if (
      this.activeEvent &&
      this.activeEvent.playerId === playerId &&
      isPositionVisualEvent(this.activeEvent)
    ) {
      return true
    }
    return this.queue
      .peekAll()
      .some((ev) => ev.playerId === playerId && isPositionVisualEvent(ev))
  }

  private hasPendingDiceEvent(): boolean {
    if (this.activeEvent?.type === 'DICE_ROLLED') return true
    return this.queue.peekAll().some((ev) => ev.type === 'DICE_ROLLED')
  }

  private syncAllVisualPositionsToAuthoritative(state: GameState): void {
    const nextMap: Record<string, { position: number; inJail: boolean }> = {}
    for (const p of state.players) {
      nextMap[p.id] = { position: p.position, inJail: p.inJail }
    }
    animationPresentation.visualPositions = nextMap
    animationPresentation.displayedDice = state.lastDice
      ? { die1: state.lastDice.die1, die2: state.lastDice.die2 }
      : null
  }

  public syncVisualStateToScene(instant = false): void {
    if (!this.latestState || !this.scene) return
    const visualState = this.buildVisualState(this.latestState)
    this.scene.tokenRenderer.syncFromState(visualState)
    if (instant) {
      this.scene.tokenRenderer.snapAllToTargets()
    }
  }

  public seedInitialState(state: GameState): void {
    this.epoch++
    this.cancelFlag = false
    this.activeEvent = null
    this.latestState = state
    this.queue.seedSeen(state.visualEvents)
    this.syncAllVisualPositionsToAuthoritative(state)
    this.scene?.syncState(state)
    this.scene?.tokenRenderer.snapAllToTargets()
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

    // Always keep buildings synced with authoritative state
    if (typeof document !== 'undefined' && document.hidden) {
      this.queue.seedSeen(state.visualEvents)
      this.skipAll()
      return
    }

    this.scene?.effectsManager.syncBuildingsFromState(
      state, opts.specialEventAnimations && !opts.reducedMotion && !opts.skipCinematics,
    )
    const added = this.queue.enqueue(state.visualEvents)

    // Keep visual position locked on the pre-movement tile whenever a movement/arrest is active or queued!
    for (const player of state.players) {
      if (!this.hasPendingPositionEventsFor(player.id)) {
        setVisualPlayerLocation(player.id, player.position, player.inJail)
      } else if (!animationPresentation.visualPositions[player.id]) {
        const firstEv = this.queue
          .peekAll()
          .find((ev) => ev.playerId === player.id && isPositionVisualEvent(ev))
        setVisualPlayerLocation(
          player.id,
          firstEv?.fromSpaceId ?? player.position,
          false,
        )
      }
    }

    // Hold 2D sidebar dice display until 3D dice settle when dice animation is enabled
    const shouldAnimateDice = opts.diceAnimations && !opts.reducedMotion && !opts.skipCinematics
    if (!shouldAnimateDice || !this.hasPendingDiceEvent()) {
      animationPresentation.displayedDice = state.lastDice
        ? { die1: state.lastDice.die1, die2: state.lastDice.die2 }
        : null
    }

    // Always sync TokenRenderer using the VISUAL state (never raw authoritative destination while moving/rolling!)
    this.syncVisualStateToScene(false)

    if (added.length > 0) {
      this.pump()
    }
  }

  private notifyCancelListeners(): void {
    const listeners = Array.from(this.cancelListeners)
    this.cancelListeners.clear()
    for (const cb of listeners) {
      try {
        cb()
      } catch {
        // ignore
      }
    }
  }

  public skipAll(): void {
    this.epoch++
    this.cancelFlag = true
    this.activePumpEpoch = null
    this.activeEvent = null
    this.queue.clear()
    this.notifyCancelListeners()
    animationPresentation.isAnimating = false
    animationPresentation.diceRolling = false
    animationPresentation.movingPlayerId = null
    animationPresentation.movingDisplaySpaceId = null
    animationPresentation.remainingSteps = 0
    animationPresentation.policeAlert = null
    animationPresentation.bannerToast = null
    this.scene?.effectsManager.setPoliceScene({ active: false })
    if (this.latestState) {
      this.syncAllVisualPositionsToAuthoritative(this.latestState)
      this.scene?.effectsManager.syncBuildingsFromState(this.latestState, false)
      this.scene?.tokenRenderer.syncFromState(this.latestState, false)
      for (const p of this.latestState.players) {
        this.scene?.tokenRenderer.clearOverrideTransform(p.id)
      }
      this.scene?.tokenRenderer.snapAllToTargets()
      if (this.latestState.lastDice) {
        this.scene?.diceRenderer.setDiceInstant(
          this.latestState.lastDice.die1 as 1 | 2 | 3 | 4 | 5 | 6,
          this.latestState.lastDice.die2 as 1 | 2 | 3 | 4 | 5 | 6,
        )
      }
    }
    this.onQueueDrained?.()
  }

  public recoverFromHiddenTab(wasHiddenDurationMs: number): void {
    if (!this.latestState) return
    const hadPending = this.activePumpEpoch !== null || this.queue.length > 0 || wasHiddenDurationMs >= 1500
    if (!hadPending) return
    this.skipAll()
    animationPresentation.bannerToast = {
      id: `tab_recover_${Date.now()}`,
      text: 'Rje3ti? L3ba rah t7eynat. Dakchi li fatek ma ghadi nchghlohch mn jdid.',
      tone: 'blue',
    }
  }

  public reset(): void {
    this.epoch++
    this.cancelFlag = true
    this.activePumpEpoch = null
    this.activeEvent = null
    this.queue.reset()
    this.notifyCancelListeners()
    this.scene?.diceRenderer.clearDice()
    this.scene?.effectsManager.setPoliceScene({ active: false })
    for (const p of this.latestState?.players ?? []) {
      this.scene?.tokenRenderer.clearOverrideTransform(p.id)
    }
    this.latestState = null
    animationPresentation.isAnimating = false
    animationPresentation.diceRolling = false
    animationPresentation.displayedDice = null
    animationPresentation.visualPositions = {}
    animationPresentation.movingPlayerId = null
    animationPresentation.movingDisplaySpaceId = null
    animationPresentation.remainingSteps = 0
    animationPresentation.highlightedSpaceId = null
    animationPresentation.policeAlert = null
    animationPresentation.bannerToast = null
  }

  private async pump(): Promise<void> {
    if (this.activePumpEpoch === this.epoch) return
    this.cancelFlag = false
    const runEpoch = this.epoch
    this.activePumpEpoch = runEpoch
    animationPresentation.isAnimating = true

    try {
      while (this.queue.length > 0 && !this.cancelFlag && runEpoch === this.epoch) {
        const event = this.queue.shift()
        if (!event || !this.latestState) continue
        this.activeEvent = event
        await this.runSingleEvent(event, runEpoch)
        if (runEpoch === this.epoch) {
          this.activeEvent = null
        }
      }
    } finally {
      if (runEpoch === this.epoch) {
        this.activePumpEpoch = null
        this.activeEvent = null
        animationPresentation.isAnimating = false
        animationPresentation.diceRolling = false
        if (this.latestState) {
          this.syncAllVisualPositionsToAuthoritative(this.latestState)
          this.scene?.tokenRenderer.syncFromState(this.latestState, false)
          this.scene?.tokenRenderer.snapAllToTargets()
        }
        this.onQueueDrained?.()
      }
    }
  }

  private async runSingleEvent(event: VisualGameEvent, runEpoch: number): Promise<void> {
    if (!this.latestState) return
    const isCancelled = () => this.cancelFlag || runEpoch !== this.epoch
    const ctx: AnimationContext = {
      scene: this.scene,
      state: this.latestState,
      ...this.latestOpts,
      setVisualLocation: (playerId, position, inJail) => {
        if (isCancelled()) return
        setVisualPlayerLocation(playerId, position, inJail)
      },
      syncVisualState: (instant = false) => {
        if (isCancelled()) return
        this.syncVisualStateToScene(instant)
      },
      onCancel: (cb) => {
        if (isCancelled()) {
          cb()
          return () => {}
        }
        this.cancelListeners.add(cb)
        return () => {
          this.cancelListeners.delete(cb)
        }
      },
      isCancelled,
    }

    switch (event.type) {
      case 'DICE_ROLLED':
        await runDiceAnimation(event, ctx)
        break
      case 'PLAYER_MOVEMENT_STARTED':
        await runMovementAnimation(event, ctx)
        break
      case 'PLAYER_ARRESTED':
        await runPoliceArrestAnimation(event, ctx)
        break
      case 'PLAYER_RELEASED_FROM_JAIL':
        if (event.playerId && event.fromSpaceId !== undefined) {
          ctx.setVisualLocation?.(event.playerId, event.fromSpaceId, false)
          ctx.syncVisualState?.(!ctx.movementAnimations || ctx.skipCinematics || ctx.reducedMotion)
          animationPresentation.bannerToast = {
            id: event.eventId,
            text: 'Khrjti mn l7ebs!',
            tone: 'emerald',
          }
        }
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
