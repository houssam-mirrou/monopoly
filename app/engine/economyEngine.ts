import { BOARD_SPACES } from '~/data/board'
import type { GameState, PlayerState, VisualGameEvent } from '~/types/game'
import { formatDH } from '~/utils/currency'
import { generateSecureId } from '~/utils/random'

export function emitVisualEvent(
  state: GameState,
  event: Omit<VisualGameEvent, 'eventId' | 'stateVersion' | 'timestamp'>,
): VisualGameEvent {
  if (!state.visualEvents) {
    state.visualEvents = []
  }
  const fullEvent: VisualGameEvent = {
    eventId: generateSecureId('vis'),
    stateVersion: state.stateVersion + 1,
    timestamp: Date.now(),
    ...event,
  }
  state.visualEvents = [...state.visualEvents, fullEvent].slice(-40)
  return fullEvent
}

export function appendLog(
  state: GameState,
  entry: {
    actorId?: string
    icon: string
    tone: 'info' | 'gain' | 'loss' | 'alert' | 'build'
    text: string
  },
): void {
  state.logs = [
    {
      id: generateSecureId('log'),
      timestamp: Date.now(),
      round: state.round,
      ...entry,
    },
    ...state.logs,
  ].slice(0, 120)
}

export function getPlayer(state: GameState, playerId: string): PlayerState {
  const player = state.players.find((p) => p.id === playerId)
  if (!player) {
    throw new Error(`Player not found: ${playerId}`)
  }
  return player
}

export function getCurrentPlayer(state: GameState): PlayerState {
  const player = state.players[state.currentPlayerIndex]
  if (!player) {
    throw new Error(`Invalid currentPlayerIndex: ${state.currentPlayerIndex}`)
  }
  return player
}

export function getPlayerProperties(state: GameState, playerId: string) {
  return Object.values(state.properties).filter((p) => p.ownerId === playerId)
}

export function calculatePlayerNetWorth(state: GameState, playerId: string): number {
  const player = state.players.find((p) => p.id === playerId)
  if (!player || player.bankrupt) return 0

  let total = player.cash
  for (const prop of getPlayerProperties(state, playerId)) {
    const space = BOARD_SPACES[prop.spaceId]
    if (!space) continue
    if (prop.mortgaged) {
      total += space.mortgageValue ?? 0
    } else {
      total += space.price ?? 0
    }
    if (space.houseCost) {
      if (prop.hasHotel) {
        total += space.houseCost * 5
      } else {
        total += space.houseCost * prop.houses
      }
    }
  }
  return total
}

export function calculateMaxLiquidationCash(state: GameState, playerId: string): number {
  const player = getPlayer(state, playerId)
  let total = player.cash
  for (const prop of getPlayerProperties(state, playerId)) {
    const space = BOARD_SPACES[prop.spaceId]
    if (!space) continue
    if (space.houseCost) {
      const levels = prop.hasHotel ? 5 : prop.houses
      total += levels * Math.floor(space.houseCost / 2)
    }
    if (!prop.mortgaged && space.mortgageValue) {
      total += space.mortgageValue
    }
  }
  return total
}

export function chargePlayerOrCreateDebt(
  state: GameState,
  debtorId: string,
  creditorId: string | 'bank',
  amount: number,
  reason: string,
): boolean {
  if (amount <= 0) return true
  const debtor = getPlayer(state, debtorId)

  if (debtor.cash >= amount) {
    debtor.cash -= amount
    if (creditorId === 'bank') {
      if (state.rules.freeParkingJackpot) {
        state.freeParkingPot += amount
      }
    } else {
      const creditor = getPlayer(state, creditorId)
      creditor.cash += amount
    }
    return true
  }

  state.pendingDebt = {
    debtorId,
    creditorId,
    amount,
    reason,
  }
  state.phase = 'DEBT_RESOLUTION'
  appendLog(state, {
    actorId: debtorId,
    icon: 'warning',
    tone: 'alert',
    text: `${debtor.name} 3lih din dyal ${formatDH(amount)} (${reason}) — khasso yjm3 flouss wla y3len l-iflss.`,
  })
  return false
}

export function executeBankruptcy(state: GameState, debtorId: string): void {
  const debtor = getPlayer(state, debtorId)
  const creditorId =
    state.pendingDebt?.debtorId === debtorId ? state.pendingDebt.creditorId : 'bank'

  // Liquidate all buildings back to bank inventory first
  let buildingProceeds = 0
  for (const prop of getPlayerProperties(state, debtorId)) {
    const space = BOARD_SPACES[prop.spaceId]
    if (prop.hasHotel) {
      state.bankHotels += 1
      prop.hasHotel = false
      prop.houses = 0
      if (space?.houseCost) buildingProceeds += Math.floor((space.houseCost * 5) / 2)
    } else if (prop.houses > 0) {
      state.bankHouses += prop.houses
      if (space?.houseCost) buildingProceeds += prop.houses * Math.floor(space.houseCost / 2)
      prop.houses = 0
    }
  }

  const totalCashToTransfer = debtor.cash + buildingProceeds

  if (creditorId === 'bank') {
    for (const prop of getPlayerProperties(state, debtorId)) {
      prop.ownerId = null
      prop.mortgaged = false
      prop.houses = 0
      prop.hasHotel = false
    }
  } else {
    const creditor = getPlayer(state, creditorId)
    creditor.cash += totalCashToTransfer
    creditor.jailFreeCards += debtor.jailFreeCards
    for (const prop of getPlayerProperties(state, debtorId)) {
      prop.ownerId = creditor.id
    }
  }

  debtor.cash = 0
  debtor.jailFreeCards = 0
  debtor.bankrupt = true
  debtor.bankruptRound = state.round
  debtor.inJail = false
  debtor.consecutiveDoubles = 0
  state.pendingDebt = null
  state.canRollAgain = false
  if (
    state.activeTrade &&
    (state.activeTrade.fromPlayerId === debtorId || state.activeTrade.toPlayerId === debtorId)
  ) {
    state.activeTrade = null
  }

  appendLog(state, {
    actorId: debtorId,
    icon: 'gavel',
    tone: 'loss',
    text: `A sat, ${debtor.name} fless!${creditorId === 'bank' ? ' Kolchi rj3 l Banka.' : ` Kolchi dazo l ${getPlayer(state, creditorId).name}.`}`,
  })

  emitVisualEvent(state, {
    type: 'PLAYER_BANKRUPT',
    playerId: debtorId,
    targetPlayerId: creditorId === 'bank' ? undefined : creditorId,
  })

  checkForVictory(state)
}

export function checkForVictory(state: GameState): boolean {
  const activePlayers = state.players.filter((p) => !p.bankrupt)
  if (activePlayers.length <= 1) {
    state.winnerId = activePlayers[0]?.id ?? null
    state.phase = 'GAME_OVER'
    state.endedAt = Date.now()
    if (activePlayers[0]) {
      appendLog(state, {
        actorId: activePlayers[0].id,
        icon: 'emoji_events',
        tone: 'gain',
        text: `${activePlayers[0].name} rbe7 l3ba! Nta howa mol lmdina!`,
      })
      emitVisualEvent(state, {
        type: 'GAME_WON',
        playerId: activePlayers[0].id,
      })
    }
    return true
  }

  // Quick mode: max 25 rounds, highest net worth wins
  if (state.rules.pace === 'quick' && state.round > 25) {
    const sorted = [...activePlayers].sort(
      (a, b) => calculatePlayerNetWorth(state, b.id) - calculatePlayerNetWorth(state, a.id),
    )
    const winner = sorted[0]
    if (winner) {
      state.winnerId = winner.id
      state.phase = 'GAME_OVER'
      state.endedAt = Date.now()
      appendLog(state, {
        actorId: winner.id,
        icon: 'emoji_events',
        tone: 'gain',
        text: `Salat l3ba sri3a! ${winner.name} rbe7 b ${formatDH(calculatePlayerNetWorth(state, winner.id))}!`,
      })
      emitVisualEvent(state, {
        type: 'GAME_WON',
        playerId: winner.id,
      })
      return true
    }
  }

  return false
}
