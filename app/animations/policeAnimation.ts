import {
  animateRaf,
  animationPresentation,
  waitMs,
  type AnimationContext,
} from '~/animations/animationState'
import { getSpaceCenterWorld } from '~/rendering/boardCoordinates'
import { audioService } from '~/services/audio.service'
import type { VisualGameEvent } from '~/types/game'

export async function runPoliceArrestAnimation(
  event: VisualGameEvent,
  ctx: AnimationContext,
): Promise<void> {
  const player = ctx.state.players.find((p) => p.id === event.playerId)
  if (!player) return

  const fromSpaceId = event.fromSpaceId ?? 30
  const jailSpaceId = event.toSpaceId ?? 10
  const startWorld = getSpaceCenterWorld(fromSpaceId)
  const jailWorld = getSpaceCenterWorld(jailSpaceId)

  animationPresentation.policeAlert = {
    active: true,
    playerId: player.id,
    playerName: player.name,
    reason: event.reason ?? 'Bolissi chedk!',
    spaceId: fromSpaceId,
  }
  animationPresentation.bannerToast = {
    id: event.eventId,
    text: `BOLISSI! ${player.name} mcha l7ebs (${event.reason ?? 'Sir l7ebs'})!`,
    tone: 'red',
  }

  if (!ctx.specialEventAnimations || ctx.skipCinematics || ctx.reducedMotion) {
    ctx.scene?.tokenRenderer.clearOverrideTransform(player.id)
    ctx.scene?.effectsManager.highlightTile(jailSpaceId, '#ef4444', 0.9)
    audioService.playSfx('jail_door')
    await waitMs(ctx.reducedMotion ? 80 : 350)
    animationPresentation.policeAlert = null
    return
  }

  audioService.playSfx('siren')
  ctx.scene?.cameraController.triggerShake(0.22, 0.35)
  ctx.scene?.effectsManager.highlightTile(fromSpaceId, '#ef4444', 0.95)
  ctx.scene?.effectsManager.emitBurst(startWorld.x, 0.35, startWorld.z, '#ef4444', 18, 2.8)
  ctx.scene?.effectsManager.emitBurst(startWorld.x, 0.35, startWorld.z, '#3b82f6', 18, 2.8)

  // Phase 1: Cruiser arrives near suspect on arrest tile
  const arrivalMs = Math.max(220, Math.round(450 * ctx.durationScale))
  const cruiserEntryX = startWorld.x * 0.55
  const cruiserEntryZ = startWorld.z * 0.55

  await animateRaf(arrivalMs, ctx.isCancelled, (p) => {
    const cx = cruiserEntryX + (startWorld.x - cruiserEntryX) * p
    const cz = cruiserEntryZ + (startWorld.z - cruiserEntryZ) * p
    const yaw = Math.atan2(startWorld.x - cruiserEntryX, startWorld.z - cruiserEntryZ)
    ctx.scene?.effectsManager.setPoliceScene({
      active: true,
      cruiserX: cx,
      cruiserZ: cz,
      cruiserYaw: yaw,
      officerX: startWorld.x + 0.34,
      officerZ: startWorld.z + 0.25,
      alertSpaceId: fromSpaceId,
    })
  })

  // Phase 2: Escort player straight across Empire City to Jail (Space 10)
  animationPresentation.movingPlayerId = player.id
  animationPresentation.movingDisplaySpaceId = fromSpaceId
  const escortMs = Math.max(300, Math.round(780 * ctx.durationScale))
  const escortYaw = Math.atan2(jailWorld.x - startWorld.x, jailWorld.z - startWorld.z)

  await animateRaf(escortMs, ctx.isCancelled, (p) => {
    const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2
    const x = startWorld.x + (jailWorld.x - startWorld.x) * ease
    const z = startWorld.z + (jailWorld.z - startWorld.z) * ease
    const arc = Math.sin(ease * Math.PI) * 0.5
    ctx.scene?.tokenRenderer.setOverrideTransform(player.id, x, arc, z, escortYaw, true)
    ctx.scene?.effectsManager.setPoliceScene({
      active: true,
      cruiserX: x - 0.36,
      cruiserZ: z + 0.28,
      cruiserYaw: escortYaw,
      officerX: x + 0.26,
      officerZ: z - 0.18,
      alertSpaceId: jailSpaceId,
    })
  })

  audioService.playSfx('jail_door')
  ctx.scene?.cameraController.triggerShake(0.24, 0.25)
  ctx.scene?.effectsManager.emitBurst(jailWorld.x, 0.3, jailWorld.z, '#ef4444', 20, 2.5)
  ctx.scene?.tokenRenderer.clearOverrideTransform(player.id)
  ctx.scene?.tokenRenderer.syncFromState(ctx.state, false)

  await waitMs(Math.max(100, Math.round(280 * ctx.durationScale)))
  ctx.scene?.effectsManager.setPoliceScene({ active: false })
  animationPresentation.movingPlayerId = null
  animationPresentation.movingDisplaySpaceId = null
  animationPresentation.policeAlert = null
}
