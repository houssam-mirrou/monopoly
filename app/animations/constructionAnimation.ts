import { BOARD_SPACES } from '~/data/board'
import { animationPresentation, type AnimationContext } from '~/animations/animationState'
import { getSpaceCenterWorld } from '~/rendering/boardCoordinates'
import { audioService } from '~/services/audio.service'
import type { VisualGameEvent } from '~/types/game'

export async function runConstructionAnimation(
  event: VisualGameEvent,
  ctx: AnimationContext,
): Promise<void> {
  const spaceId = event.spaceId ?? 0
  const spaceName = BOARD_SPACES[spaceId]?.shortName ?? 'Property'
  const isHotel = event.type === 'HOTEL_BUILT'
  const world = getSpaceCenterWorld(spaceId)

  ctx.scene?.effectsManager.syncBuildingsFromState(ctx.state)
  ctx.scene?.effectsManager.highlightTile(spaceId, isHotel ? '#ef4444' : '#16a34a', 0.9)
  ctx.scene?.effectsManager.emitBurst(
    world.x,
    0.35,
    world.z,
    isHotel ? '#f5c451' : '#10b981',
    isHotel ? 28 : 16,
    2.6,
  )

  audioService.playSfx(isHotel ? 'hotel' : 'build')
  if (isHotel) {
    ctx.scene?.cameraController.triggerShake(0.16, 0.22)
  }

  animationPresentation.bannerToast = {
    id: event.eventId,
    text: `${isHotel ? 'Mabrouk 3lik lhotel' : 'Chriti dar jdida'} f ${spaceName}!`,
    tone: 'emerald',
  }
}
