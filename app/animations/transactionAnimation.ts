import { BOARD_SPACES } from '~/data/board'
import { animationPresentation, type AnimationContext } from '~/animations/animationState'
import { getSpaceCenterWorld } from '~/rendering/boardCoordinates'
import { audioService } from '~/services/audio.service'
import type { VisualGameEvent } from '~/types/game'

export async function runTransactionAnimation(
  event: VisualGameEvent,
  ctx: AnimationContext,
): Promise<void> {
  const actor = ctx.state.players.find((p) => p.id === event.playerId)
  const actorName = actor?.name ?? 'Player'
  const spaceId = event.spaceId ?? actor?.position ?? 0
  const world = getSpaceCenterWorld(spaceId)

  switch (event.type) {
    case 'PASSED_GO':
      audioService.playSfx('coin')
      ctx.scene?.effectsManager.emitBurst(world.x, 0.3, world.z, '#f5c451', 22, 3.0)
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${actorName} collected +$${event.amount ?? 200} at GO!`,
        tone: 'emerald',
      }
      break

    case 'PROPERTY_PURCHASED': {
      const name = BOARD_SPACES[spaceId]?.shortName ?? 'Property'
      audioService.playSfx('buy')
      ctx.scene?.effectsManager.highlightTile(spaceId, actor?.color ?? '#f5c451', 0.95)
      ctx.scene?.effectsManager.emitBurst(world.x, 0.3, world.z, actor?.color ?? '#f5c451', 20, 2.4)
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${actorName} acquired ${name} for $${event.amount ?? 0}!`,
        tone: 'gold',
      }
      break
    }

    case 'RENT_PAID': {
      const ownerName =
        ctx.state.players.find((p) => p.id === event.targetPlayerId)?.name ?? 'Owner'
      audioService.playSfx('rent')
      ctx.scene?.effectsManager.emitBurst(world.x, 0.25, world.z, '#f5c451', 12, 2.0)
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${actorName} paid $${event.amount ?? 0} rent to ${ownerName}`,
        tone: 'blue',
      }
      break
    }

    case 'TAX_PAID':
      audioService.playSfx('rent')
      ctx.scene?.effectsManager.emitBurst(world.x, 0.25, world.z, '#ef4444', 14, 2.2)
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${actorName} paid $${event.amount ?? 0} ${event.reason ?? 'Tax'}`,
        tone: 'red',
      }
      break

    case 'FREE_PARKING_STOP':
      if ((event.amount ?? 0) > 0) {
        audioService.playSfx('coin')
        ctx.scene?.effectsManager.emitBurst(world.x, 0.35, world.z, '#10b981', 26, 3.0)
        animationPresentation.bannerToast = {
          id: event.eventId,
          text: `${actorName} won Free Parking Jackpot (+$${event.amount})!`,
          tone: 'emerald',
        }
      }
      break

    case 'PLAYER_BANKRUPT':
      audioService.playSfx('bankrupt')
      ctx.scene?.cameraController.triggerShake(0.25, 0.3)
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${actorName} declared bankruptcy!`,
        tone: 'red',
      }
      break

    case 'TRADE_SENT': {
      const targetName =
        ctx.state.players.find((p) => p.id === event.targetPlayerId)?.name ?? 'Player'
      audioService.playSfx('ui_notify')
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${actorName} ${event.reason === 'counter' ? 'sent a counteroffer to' : 'proposed a deal to'} ${targetName}`,
        tone: 'blue',
      }
      break
    }

    case 'TRADE_ACCEPTED': {
      const targetName =
        ctx.state.players.find((p) => p.id === event.targetPlayerId)?.name ?? 'Player'
      audioService.playSfx('coin')
      audioService.playSfx('buy')
      ctx.scene?.effectsManager.emitBurst(0, 0.35, 0, '#10b981', 26, 3.2)
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `Deal Accepted! ${actorName} & ${targetName} exchanged assets!`,
        tone: 'emerald',
      }
      break
    }

    case 'TRADE_DECLINED': {
      const declinerName =
        ctx.state.players.find((p) => p.id === event.targetPlayerId)?.name ?? 'Player'
      audioService.playSfx('ui_click')
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${declinerName} declined ${actorName}'s trade offer`,
        tone: 'red',
      }
      break
    }

    case 'TRADE_CANCELLED':
      audioService.playSfx('ui_click')
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${actorName} cancelled the trade offer`,
        tone: 'gold',
      }
      break
  }
}
