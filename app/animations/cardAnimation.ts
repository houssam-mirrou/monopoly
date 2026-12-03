import { animationPresentation, type AnimationContext } from '~/animations/animationState'
import { getSpaceCenterWorld } from '~/rendering/boardCoordinates'
import { audioService } from '~/services/audio.service'
import type { VisualGameEvent } from '~/types/game'

export async function runCardAnimation(
  event: VisualGameEvent,
  ctx: AnimationContext,
): Promise<void> {
  const spaceId = event.spaceId ?? 0
  const world = getSpaceCenterWorld(spaceId)
  const isChance = event.cardDeck === 'chance'
  audioService.playSfx('card')

  ctx.scene?.effectsManager.highlightTile(spaceId, isChance ? '#ef4444' : '#3b82f6', 0.9)
  ctx.scene?.effectsManager.emitBurst(
    world.x,
    0.35,
    world.z,
    isChance ? '#f5c451' : '#38bdf8',
    18,
    2.5,
  )

  animationPresentation.bannerToast = {
    id: event.eventId,
    text: `${isChance ? 'Zher' : 'Sando9 lmfaja2at'}: ${event.cardTitle ?? 'Wer9a jdida'}`,
    tone: event.cardTone === 'penalty' ? 'red' : event.cardTone === 'reward' ? 'emerald' : 'blue',
  }
}
