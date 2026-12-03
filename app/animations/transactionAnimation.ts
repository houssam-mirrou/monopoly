import { BOARD_SPACES } from '~/data/board'
import { DARIJA } from '~/data/i18n'
import { animationPresentation, type AnimationContext } from '~/animations/animationState'
import { getSpaceCenterWorld } from '~/rendering/boardCoordinates'
import { audioService } from '~/services/audio.service'
import type { VisualGameEvent } from '~/types/game'
import { formatDH } from '~/utils/currency'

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
        text: `${actorName}: ${DARIJA.notifications.passedGo(event.amount ?? 200)}`,
        tone: 'emerald',
      }
      break

    case 'PROPERTY_PURCHASED': {
      const name = BOARD_SPACES[spaceId]?.shortName ?? 'L3a9ar'
      audioService.playSfx('buy')
      ctx.scene?.effectsManager.highlightTile(spaceId, actor?.color ?? '#f5c451', 0.95)
      ctx.scene?.effectsManager.emitBurst(world.x, 0.3, world.z, actor?.color ?? '#f5c451', 20, 2.4)
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `Mabrouk 3lik! ${actorName} chra ${name} (${formatDH(event.amount ?? 0)})`,
        tone: 'gold',
      }
      break
    }

    case 'RENT_PAID': {
      const ownerName =
        ctx.state.players.find((p) => p.id === event.targetPlayerId)?.name ?? 'Mol l3a9ar'
      audioService.playSfx('rent')
      ctx.scene?.effectsManager.emitBurst(world.x, 0.25, world.z, '#f5c451', 12, 2.0)
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${actorName} khless ${formatDH(event.amount ?? 0)} dyal lkra l ${ownerName}`,
        tone: 'blue',
      }
      break
    }

    case 'TAX_PAID':
      audioService.playSfx('rent')
      ctx.scene?.effectsManager.emitBurst(world.x, 0.25, world.z, '#ef4444', 14, 2.2)
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${actorName} khless ${formatDH(event.amount ?? 0)} (${event.reason ?? DARIJA.gameplay.tax})`,
        tone: 'red',
      }
      break

    case 'FREE_PARKING_STOP':
      if ((event.amount ?? 0) > 0) {
        audioService.playSfx('coin')
        ctx.scene?.effectsManager.emitBurst(world.x, 0.35, world.z, '#10b981', 26, 3.0)
        animationPresentation.bannerToast = {
          id: event.eventId,
          text: `${actorName} rbe7 jackpot dyal Parking fabor (+${formatDH(event.amount ?? 0)})!`,
          tone: 'emerald',
        }
      }
      break

    case 'PLAYER_BANKRUPT':
      audioService.playSfx('bankrupt')
      ctx.scene?.cameraController.triggerShake(0.25, 0.3)
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: DARIJA.notifications.bankruptMsg(actorName),
        tone: 'red',
      }
      break

    case 'TRADE_SENT': {
      const targetName =
        ctx.state.players.find((p) => p.id === event.targetPlayerId)?.name ?? 'L3ab'
      audioService.playSfx('ui_notify')
      animationPresentation.bannerToast = {
        id: event.eventId,
        text:
          event.reason === 'counter'
            ? `${actorName} 9tere7 3ard akhor 3la ${targetName}`
            : `${actorName} bgha ytbdel m3a ${targetName}`,
        tone: 'blue',
      }
      break
    }

    case 'TRADE_ACCEPTED': {
      const targetName =
        ctx.state.players.find((p) => p.id === event.targetPlayerId)?.name ?? 'L3ab'
      audioService.playSfx('coin')
      audioService.playSfx('buy')
      ctx.scene?.effectsManager.emitBurst(0, 0.35, 0, '#10b981', 26, 3.2)
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${DARIJA.trading.tradeAccepted}! ${actorName} & ${targetName} tfa9o!`,
        tone: 'emerald',
      }
      break
    }

    case 'TRADE_DECLINED': {
      const declinerName =
        ctx.state.players.find((p) => p.id === event.targetPlayerId)?.name ?? 'L3ab'
      audioService.playSfx('ui_click')
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${declinerName} refed l3ard dyal ${actorName}`,
        tone: 'red',
      }
      break
    }

    case 'TRADE_CANCELLED':
      audioService.playSfx('ui_click')
      animationPresentation.bannerToast = {
        id: event.eventId,
        text: `${actorName} annula l3ard dyal tbdal`,
        tone: 'gold',
      }
      break
  }
}
