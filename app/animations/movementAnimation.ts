import {
  animateRaf,
  animationPresentation,
  type AnimationContext,
} from '~/animations/animationState'
import {
  getSpaceCenterWorld,
  getTokenFacingYaw,
} from '~/rendering/boardCoordinates'
import { audioService } from '~/services/audio.service'
import type { VisualGameEvent } from '~/types/game'

export async function runMovementAnimation(
  event: VisualGameEvent,
  ctx: AnimationContext,
): Promise<void> {
  const player = ctx.state.players.find((p) => p.id === event.playerId)
  const path = event.path ?? []
  if (!player || path.length === 0) return

  const direction = event.reason === 'move_back' ? 'backward' : 'forward'
  const fromSpaceId = event.fromSpaceId ?? player.position

  if (!ctx.movementAnimations || ctx.reducedMotion) {
    const finalSpace = path[path.length - 1]!
    animationPresentation.movingPlayerId = player.id
    animationPresentation.movingDisplaySpaceId = finalSpace
    animationPresentation.highlightedSpaceId = finalSpace
    animationPresentation.remainingSteps = 0
    ctx.scene?.effectsManager.highlightTile(finalSpace, player.color, 0.9)
    ctx.scene?.tokenRenderer.clearOverrideTransform(player.id)
    audioService.playSfx(player.tokenId === 'sports_car' ? 'car' : 'move')
    animationPresentation.movingPlayerId = null
    animationPresentation.movingDisplaySpaceId = null
    return
  }

  animationPresentation.movingPlayerId = player.id
  animationPresentation.movingDisplaySpaceId = fromSpaceId
  animationPresentation.remainingSteps = path.length

  if (player.tokenId === 'sports_car') {
    audioService.playSfx('car')
  }

  const perStepMs = Math.max(90, Math.round(210 * ctx.durationScale))
  let prevSpaceId = fromSpaceId

  for (let i = 0; i < path.length; i++) {
    if (ctx.isCancelled()) break
    const nextSpaceId = path[i]!
    const startWorld = getSpaceCenterWorld(prevSpaceId)
    const endWorld = getSpaceCenterWorld(nextSpaceId)
    const yaw = getTokenFacingYaw(nextSpaceId, direction)

    animationPresentation.movingDisplaySpaceId = nextSpaceId
    animationPresentation.highlightedSpaceId = nextSpaceId
    animationPresentation.remainingSteps = path.length - 1 - i

    ctx.scene?.effectsManager.highlightTile(nextSpaceId, player.color, 0.85)
    audioService.playSfx('move')

    await animateRaf(perStepMs, ctx.isCancelled, (p) => {
      if (!ctx.scene) return
      const x = startWorld.x + (endWorld.x - startWorld.x) * p
      const z = startWorld.z + (endWorld.z - startWorld.z) * p
      const hopHeight =
        player.tokenId === 'sports_car'
          ? Math.sin(p * Math.PI) * 0.08
          : player.tokenId === 'rocket'
            ? 0.14 + Math.sin(p * Math.PI) * 0.28
            : Math.sin(p * Math.PI) * 0.36
      ctx.scene.tokenRenderer.setOverrideTransform(player.id, x, hopHeight, z, yaw, p < 1)
    })

    if (nextSpaceId === 0 && direction === 'forward') {
      ctx.scene?.effectsManager.emitBurst(endWorld.x, 0.3, endWorld.z, '#10b981', 20, 3.0)
      audioService.playSfx('coin')
    }

    prevSpaceId = nextSpaceId
  }

  ctx.scene?.tokenRenderer.clearOverrideTransform(player.id)
  ctx.scene?.tokenRenderer.syncFromState(ctx.state, false)
  animationPresentation.movingPlayerId = null
  animationPresentation.movingDisplaySpaceId = null
  animationPresentation.remainingSteps = 0
}
