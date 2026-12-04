import {
  animateRaf,
  animationPresentation,
  waitMs,
  type AnimationContext,
} from '~/animations/animationState'
import {
  getSpaceCenterWorld,
  getTokenFacingYaw,
  getTokenSlotWorldPosition,
} from '~/rendering/boardCoordinates'
import { audioService } from '~/services/audio.service'
import type { VisualGameEvent } from '~/types/game'

function lerpAngle(a: number, b: number, t: number): number {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a))
  return a + diff * t
}

export async function runMovementAnimation(
  event: VisualGameEvent,
  ctx: AnimationContext,
): Promise<void> {
  const player = ctx.state.players.find((p) => p.id === event.playerId)
  const path = event.path ?? []
  if (!player || path.length === 0) return

  const direction = event.reason === 'move_back' ? 'backward' : 'forward'
  const currentVisual = animationPresentation.visualPositions[player.id]
  const fromSpaceId = event.fromSpaceId ?? currentVisual?.position ?? player.position
  const finalSpaceId = path[path.length - 1]!
  // A board walk always lands outside the cell. Only an arrest enters it.
  const finalVisualInJail = false

  // Compute exact slot on finalSpaceId using players visually/currently occupying that landing state
  const sameSlotPlayers = ctx.state.players.filter((p) => {
    if (p.bankrupt) return false
    if (p.id === player.id) return true
    const vp = animationPresentation.visualPositions[p.id]
    const pPos = vp ? vp.position : p.position
    const pJail = vp ? vp.inJail : p.inJail
    return pPos === finalSpaceId && pJail === finalVisualInJail
  })
  const slotIdx = Math.max(0, sameSlotPlayers.findIndex((p) => p.id === player.id))
  const finalSlotPos = getTokenSlotWorldPosition(
    finalSpaceId,
    slotIdx,
    Math.max(1, sameSlotPlayers.length),
    finalVisualInJail,
  )

  if (!ctx.movementAnimations || ctx.reducedMotion || ctx.skipCinematics) {
    animationPresentation.movingPlayerId = player.id
    animationPresentation.movingDisplaySpaceId = finalSpaceId
    animationPresentation.highlightedSpaceId = finalSpaceId
    animationPresentation.remainingSteps = 0
    ctx.setVisualLocation?.(player.id, finalSpaceId, finalVisualInJail)
    ctx.scene?.effectsManager.highlightTile(finalSpaceId, player.color, 0.9)
    ctx.syncVisualState?.(true)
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

  const perStepMs = Math.max(95, Math.round(195 * ctx.durationScale))
  const currentWorld = ctx.scene?.tokenRenderer.getTokenWorldPosition(player.id)
  let prevPoint = currentWorld
    ? { x: currentWorld.x, z: currentWorld.z }
    : { x: getSpaceCenterWorld(fromSpaceId).x, z: getSpaceCenterWorld(fromSpaceId).z }
  let prevYaw = getTokenFacingYaw(fromSpaceId, direction)

  for (let i = 0; i < path.length; i++) {
    if (ctx.isCancelled()) break
    const isLastStep = i === path.length - 1
    const nextSpaceId = path[i]!
    const nextCenter = getSpaceCenterWorld(nextSpaceId)
    const endPoint = isLastStep
      ? { x: finalSlotPos.x, z: finalSlotPos.z }
      : { x: nextCenter.x, z: nextCenter.z }
    const nextYaw = getTokenFacingYaw(nextSpaceId, direction)

    animationPresentation.movingDisplaySpaceId = nextSpaceId
    animationPresentation.highlightedSpaceId = nextSpaceId
    animationPresentation.remainingSteps = path.length - 1 - i

    ctx.scene?.effectsManager.highlightTile(nextSpaceId, player.color, 0.85)
    audioService.playSfx('move')

    await animateRaf(perStepMs, ctx.isCancelled, (p) => {
      if (!ctx.scene) return
      // Smooth ease-in-out per tile & smooth corner yaw interpolation
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * p)
      const yawEase = 1 - Math.pow(1 - p, 2.2)
      const x = prevPoint.x + (endPoint.x - prevPoint.x) * ease
      const z = prevPoint.z + (endPoint.z - prevPoint.z) * ease
      const yaw = lerpAngle(prevYaw, nextYaw, yawEase)
      const arc = Math.sin(p * Math.PI)
      const hopHeight =
        player.tokenId === 'sports_car' || player.tokenId === 'ship' || player.tokenId === 'compass'
          ? arc * 0.06
          : player.tokenId === 'rocket'
            ? 0.09 + arc * 0.2
            : arc * 0.24
      ctx.scene.tokenRenderer.setOverrideTransform(player.id, x, hopHeight, z, yaw, p < 1)
    }, ctx.onCancel)

    if (!ctx.isCancelled()) {
      ctx.setVisualLocation?.(player.id, nextSpaceId, isLastStep ? finalVisualInJail : false)
      if (nextSpaceId === 0 && direction === 'forward') {
        ctx.scene?.effectsManager.emitBurst(nextCenter.x, 0.3, nextCenter.z, '#10b981', 18, 2.6)
        audioService.playSfx('coin')
      }
    }

    prevPoint = endPoint
    prevYaw = nextYaw
  }

  if (!ctx.isCancelled()) {
    ctx.setVisualLocation?.(player.id, finalSpaceId, finalVisualInJail)
    // IMPORTANT: Update TokenRenderer targets BEFORE clearing override so zero 1-frame snap happens!
    ctx.syncVisualState?.(true)
    ctx.scene?.tokenRenderer.clearOverrideTransform(player.id)
    ctx.scene?.tokenRenderer.triggerLandingPulse(player.id)
    await waitMs(Math.max(40, Math.round(110 * ctx.durationScale)), ctx.isCancelled, ctx.onCancel)
  }

  if (ctx.isCancelled()) return
  animationPresentation.movingPlayerId = null
  animationPresentation.movingDisplaySpaceId = null
  animationPresentation.remainingSteps = 0
}
