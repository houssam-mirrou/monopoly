import { animationPresentation, waitMs, type AnimationContext } from '~/animations/animationState'
import type { DieValue } from '~/rendering/diceRenderer'
import { audioService } from '~/services/audio.service'
import type { VisualGameEvent } from '~/types/game'

export async function runDiceAnimation(
  event: VisualGameEvent,
  ctx: AnimationContext,
): Promise<void> {
  const [d1, d2] = event.dice ?? [1, 1]
  const v1 = Math.max(1, Math.min(6, d1)) as DieValue
  const v2 = Math.max(1, Math.min(6, d2)) as DieValue

  if (!ctx.diceAnimations || ctx.reducedMotion || ctx.skipCinematics) {
    ctx.scene?.diceRenderer.setDiceInstant(v1, v2)
    animationPresentation.displayedDice = { die1: v1, die2: v2 }
    audioService.playSfx('dice')
    return
  }

  animationPresentation.diceRolling = true
  const rollMs = Math.max(240, Math.round(760 * ctx.durationScale))
  const revealPauseMs = Math.max(70, Math.round(160 * ctx.durationScale))
  audioService.playSfx('dice')

  if (ctx.scene) {
    ctx.scene.diceRenderer.triggerRoll(v1, v2, rollMs / 1000, () => {
      audioService.playSfx('dice_bounce')
    })
  }

  await waitMs(rollMs, ctx.isCancelled, ctx.onCancel)
  if (!ctx.isCancelled()) {
    ctx.scene?.diceRenderer.setDiceInstant(v1, v2)
    animationPresentation.displayedDice = { die1: v1, die2: v2 }
    animationPresentation.diceRolling = false

    if (event.isDouble) {
      const actorName = ctx.state.players.find((p) => p.id === event.playerId)?.name ?? 'L3ab'
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `Wa zher hada! ${actorName} jab double (${v1} + ${v2})!`,
        tone: 'gold',
      }
      ctx.scene?.effectsManager.emitBurst(0, 0.3, 1.5, '#f5c451', 14, 2.2)
    }

    // Hold a brief clean beat so settled dice values read clearly before movement begins
    await waitMs(revealPauseMs, ctx.isCancelled, ctx.onCancel)
  }
}
