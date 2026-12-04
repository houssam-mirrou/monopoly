import { BOARD_SPACES } from '~/data/board'
import { animationPresentation, type AnimationContext } from '~/animations/animationState'
import { getHousePlotWorldPosition } from '~/rendering/boardCoordinates'
import { audioService } from '~/services/audio.service'
import type { VisualGameEvent } from '~/types/game'

export async function runConstructionAnimation(
  event: VisualGameEvent,
  ctx: AnimationContext,
): Promise<void> {
  const spaceId = event.spaceId ?? 0
  const spaceName = BOARD_SPACES[spaceId]?.shortName ?? 'Property'
  const isHotel = event.type === 'HOTEL_BUILT'
  const prop = ctx.state.properties[spaceId]
  const idx = isHotel ? 0 : Math.max(0, (prop?.houses ?? 1) - 1)
  const plot = getHousePlotWorldPosition(spaceId, idx, isHotel)

  if (ctx.specialEventAnimations && !ctx.reducedMotion && !ctx.skipCinematics) {
    ctx.scene?.effectsManager.emitBurst(
      plot.x, 0.18, plot.z, isHotel ? '#f5c875' : '#75d8ad', isHotel ? 10 : 6, 0.8,
    )
  }

  audioService.playSfx(isHotel ? 'hotel' : 'build')

  animationPresentation.bannerToast = {
    id: event.eventId,
    text: `${isHotel ? 'Mabrouk 3lik lhotel' : 'Chriti dar jdida'} f ${spaceName}!`,
    tone: 'emerald',
  }
}
