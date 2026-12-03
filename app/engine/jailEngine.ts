import type { GameState } from '~/types/game'
import {
  appendLog,
  chargePlayerOrCreateDebt,
  emitVisualEvent,
  getPlayer,
} from '~/engine/economyEngine'

export const JAIL_SPACE_ID = 10
export const JAIL_BAIL_AMOUNT = 50

export function sendPlayerToJail(state: GameState, playerId: string, reason: string): void {
  const player = getPlayer(state, playerId)
  const fromSpaceId = player.position
  player.position = JAIL_SPACE_ID
  player.inJail = true
  player.jailTurns = 0
  player.consecutiveDoubles = 0
  state.canRollAgain = false

  emitVisualEvent(state, {
    type: 'PLAYER_ARRESTED',
    playerId,
    fromSpaceId,
    toSpaceId: JAIL_SPACE_ID,
    spaceId: JAIL_SPACE_ID,
    reason,
  })
  emitVisualEvent(state, {
    type: 'PLAYER_SENT_TO_JAIL',
    playerId,
    fromSpaceId,
    toSpaceId: JAIL_SPACE_ID,
    spaceId: JAIL_SPACE_ID,
    reason,
  })

  appendLog(state, {
    actorId: playerId,
    icon: 'lock',
    tone: 'alert',
    text: `${player.name} was sent to Empire Jail (${reason}).`,
  })
}

export function releaseFromJail(state: GameState, playerId: string): void {
  const player = getPlayer(state, playerId)
  player.inJail = false
  player.jailTurns = 0
}

export function payJailBail(state: GameState, playerId: string): boolean {
  const player = getPlayer(state, playerId)
  if (player.cash < JAIL_BAIL_AMOUNT) {
    return false
  }
  player.cash -= JAIL_BAIL_AMOUNT
  if (state.rules.freeParkingJackpot) {
    state.freeParkingPot += JAIL_BAIL_AMOUNT
  }
  releaseFromJail(state, playerId)
  appendLog(state, {
    actorId: playerId,
    icon: 'payments',
    tone: 'info',
    text: `${player.name} paid $${JAIL_BAIL_AMOUNT} bail to leave Empire Jail.`,
  })
  return true
}

export function useJailFreeCard(state: GameState, playerId: string): boolean {
  const player = getPlayer(state, playerId)
  if (player.jailFreeCards <= 0) {
    return false
  }
  player.jailFreeCards -= 1
  releaseFromJail(state, playerId)
  appendLog(state, {
    actorId: playerId,
    icon: 'key',
    tone: 'gain',
    text: `${player.name} used a Get Out of Jail Free card!`,
  })
  return true
}

export function handleForcedBailOnThirdTurn(state: GameState, playerId: string): boolean {
  const player = getPlayer(state, playerId)
  releaseFromJail(state, playerId)
  return chargePlayerOrCreateDebt(state, player.id, 'bank', JAIL_BAIL_AMOUNT, 'Mandatory 3rd-turn Jail bail')
}
