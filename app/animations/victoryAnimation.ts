import { animationPresentation, type AnimationContext } from '~/animations/animationState'
import { audioService } from '~/services/audio.service'
import type { VisualGameEvent } from '~/types/game'

export async function runVictoryAnimation(
  event: VisualGameEvent,
  ctx: AnimationContext,
): Promise<void> {
  const winner = ctx.state.players.find((p) => p.id === event.playerId)
  audioService.playSfx('victory')
  audioService.setMusicTrack('victory')

  if (ctx.scene) {
    ctx.scene.effectsManager.emitBurst(0, 0.5, 0, '#f5c451', 36, 4.2)
    ctx.scene.effectsManager.emitBurst(-2, 0.5, -1, '#10b981', 24, 3.8)
    ctx.scene.effectsManager.emitBurst(2, 0.5, 1, '#3b82f6', 24, 3.8)
  }

  animationPresentation.bannerToast = {
    id: event.eventId,
    text: `${winner?.name ?? 'L-Batal'} rbe7 l3ba! Nta howa mol lmdina!`,
    tone: 'gold',
  }
}
