import { BOARD_SPACES } from '~/data/board'
import { CHANCE_CARDS } from '~/data/chanceCards'
import { COMMUNITY_CARDS } from '~/data/communityCards'
import type { GameCard, GameState, TurnPhase } from '~/types/game'
import { formatDH } from '~/utils/currency'
import {
  calculateRent,
  canBuildHouseOnSpace,
  canMortgageProperty,
  canSellHouseOnSpace,
  canUnmortgageProperty,
  findNearestSpaceOfType,
} from '~/engine/boardEngine'
import {
  appendLog,
  chargePlayerOrCreateDebt,
  checkForVictory,
  emitVisualEvent,
  getCurrentPlayer,
  getPlayer,
  getPlayerProperties,
} from '~/engine/economyEngine'
import { sendPlayerToJail } from '~/engine/jailEngine'
import { shuffleArray } from '~/utils/random'

const ALL_CARDS_MAP: Record<string, GameCard> = Object.fromEntries(
  [...CHANCE_CARDS, ...COMMUNITY_CARDS].map((c) => [c.id, c]),
)

export function drawCard(state: GameState, deckType: 'chance' | 'chest'): GameCard {
  if (deckType === 'chance') {
    if (state.chanceDeck.length === 0) {
      state.chanceDeck = shuffleArray(CHANCE_CARDS.map((c) => c.id))
    }
    const id = state.chanceDeck.shift()!
    state.chanceDeck.push(id)
    return ALL_CARDS_MAP[id]!
  }

  if (state.chestDeck.length === 0) {
    state.chestDeck = shuffleArray(COMMUNITY_CARDS.map((c) => c.id))
  }
  const id = state.chestDeck.shift()!
  state.chestDeck.push(id)
  return ALL_CARDS_MAP[id]!
}

export function movePlayerToSpace(
  state: GameState,
  playerId: string,
  targetSpaceId: number,
  collectGoIfPassed = true,
): void {
  const player = getPlayer(state, playerId)
  const oldPos = player.position
  const steps = (targetSpaceId - oldPos + 40) % 40
  const path: number[] = []
  for (let step = 1; step <= steps; step++) {
    path.push((oldPos + step) % 40)
  }
  const wrapped = targetSpaceId < oldPos || (targetSpaceId === 0 && oldPos !== 0)
  player.position = targetSpaceId

  if (path.length > 0) {
    emitVisualEvent(state, {
      type: 'PLAYER_MOVEMENT_STARTED',
      playerId,
      fromSpaceId: oldPos,
      toSpaceId: targetSpaceId,
      path,
      reason: 'forward',
    })
  }

  if (collectGoIfPassed && wrapped) {
    const goAmount = targetSpaceId === 0 && state.rules.doubleGoBonus ? 400 : 200
    player.cash += goAmount
    emitVisualEvent(state, {
      type: 'PASSED_GO',
      playerId,
      spaceId: 0,
      amount: goAmount,
    })
    appendLog(state, {
      actorId: playerId,
      icon: 'monetization_on',
      tone: 'gain',
      text: `${player.name}: Dwezti mn départ, khditi ${formatDH(goAmount)}.`,
    })
  }

  if (path.length > 0) {
    emitVisualEvent(state, {
      type: 'PLAYER_MOVEMENT_COMPLETED',
      playerId,
      fromSpaceId: oldPos,
      toSpaceId: targetSpaceId,
      spaceId: targetSpaceId,
    })
  }
}

export function resolveLandedSpace(
  state: GameState,
  playerId: string,
  diceTotal: number,
  rentMultiplier = 1,
): void {
  const player = getPlayer(state, playerId)
  const space = BOARD_SPACES[player.position]!

  if (space.type === 'go') {
    state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
    return
  }

  if (space.type === 'jail') {
    appendLog(state, {
      actorId: playerId,
      icon: 'visibility',
      tone: 'info',
      text: `${player.name} ghir f ziyara f L7ebs.`,
    })
    state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
    return
  }

  if (space.type === 'parking') {
    if (state.rules.freeParkingJackpot && state.freeParkingPot > 0) {
      const pot = state.freeParkingPot
      player.cash += pot
      state.freeParkingPot = 0
      emitVisualEvent(state, {
        type: 'FREE_PARKING_STOP',
        playerId,
        spaceId: space.id,
        amount: pot,
      })
      appendLog(state, {
        actorId: playerId,
        icon: 'celebration',
        tone: 'gain',
        text: `${player.name} rbe7 l-jackpot dyal Parking fabor (+${formatDH(pot)})!`,
      })
    } else {
      emitVisualEvent(state, {
        type: 'FREE_PARKING_STOP',
        playerId,
        spaceId: space.id,
        amount: 0,
      })
      appendLog(state, {
        actorId: playerId,
        icon: 'local_parking',
        tone: 'info',
        text: `${player.name} rta7 f Parking fabor.`,
      })
    }
    state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
    return
  }

  if (space.type === 'goto_jail') {
    sendPlayerToJail(state, playerId, 'W9ef f Sir l7ebs')
    state.phase = 'MANAGEMENT'
    return
  }

  if (space.type === 'tax') {
    const tax = space.taxAmount ?? 100
    const paid = chargePlayerOrCreateDebt(state, playerId, 'bank', tax, space.name)
    emitVisualEvent(state, {
      type: 'TAX_PAID',
      playerId,
      spaceId: space.id,
      amount: tax,
      reason: space.name,
    })
    if (paid) {
      appendLog(state, {
        actorId: playerId,
        icon: 'receipt_long',
        tone: 'loss',
        text: `${player.name} khless ${formatDH(tax)} dyal ${space.name}.`,
      })
      state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
    }
    return
  }

  if (space.type === 'chance' || space.type === 'chest') {
    const card = drawCard(state, space.type)
    state.activeCard = { card, playerId }
    state.phase = 'CARD_REVEAL'
    emitVisualEvent(state, {
      type: 'CARD_DRAWN',
      playerId,
      spaceId: space.id,
      cardDeck: space.type,
      cardTitle: card.title,
      cardTone: card.tone,
    })
    appendLog(state, {
      actorId: playerId,
      icon: 'style',
      tone: 'info',
      text: `${player.name} jbed ${space.type === 'chance' ? 'Zher' : 'Sando9 lmfaja2at'}: "${card.title}".`,
    })
    return
  }

  // Property, Railroad, or Utility
  const prop = state.properties[space.id]
  if (!prop) {
    state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
    return
  }

  if (!prop.ownerId) {
    state.phase = 'PROPERTY_DECISION'
    return
  }

  if (prop.ownerId === playerId) {
    state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
    return
  }

  if (prop.mortgaged) {
    appendLog(state, {
      actorId: playerId,
      icon: 'domain',
      tone: 'info',
      text: `${space.name} mrhoun — bsa7tek ma tkhless walo!`,
    })
    state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
    return
  }

  const owner = getPlayer(state, prop.ownerId)
  const rent = calculateRent(state, space.id, diceTotal, rentMultiplier)
  const paid = chargePlayerOrCreateDebt(state, playerId, owner.id, rent, `Kra dyal ${space.name}`)
  if (paid) {
    emitVisualEvent(state, {
      type: 'RENT_PAID',
      playerId,
      targetPlayerId: owner.id,
      spaceId: space.id,
      amount: rent,
    })
    appendLog(state, {
      actorId: playerId,
      icon: 'payments',
      tone: 'loss',
      text: `${player.name} khless ${formatDH(rent)} dyal lkra l ${owner.name} (${space.name}).`,
    })
    state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
  }
}

export function applyDrawnCard(state: GameState): void {
  const active = state.activeCard
  if (!active) return
  const { card, playerId } = active
  const player = getPlayer(state, playerId)
  state.activeCard = null

  const diceTotal = state.lastDice?.total ?? 7

  switch (card.kind) {
    case 'gain': {
      const amount = card.amount ?? 0
      player.cash += amount
      appendLog(state, {
        actorId: playerId,
        icon: 'monetization_on',
        tone: 'gain',
        text: `${player.name} rbe7 ${formatDH(amount, { signed: true })} (${card.title}).`,
      })
      state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
      break
    }
    case 'pay': {
      const amount = card.amount ?? 0
      const paid = chargePlayerOrCreateDebt(state, playerId, 'bank', amount, card.title)
      if (paid) {
        appendLog(state, {
          actorId: playerId,
          icon: 'payments',
          tone: 'loss',
          text: `${player.name} khless ${formatDH(amount)} (${card.title}).`,
        })
        state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
      }
      break
    }
    case 'jail_free': {
      player.jailFreeCards += 1
      appendLog(state, {
        actorId: playerId,
        icon: 'key',
        tone: 'gain',
        text: `${player.name} khda wer9a dyal l5roj mn l7ebs!`,
      })
      state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
      break
    }
    case 'jail': {
      sendPlayerToJail(state, playerId, card.title)
      state.phase = 'MANAGEMENT'
      break
    }
    case 'move': {
      const target = card.targetSpaceId ?? 0
      movePlayerToSpace(state, playerId, target, true)
      resolveLandedSpace(state, playerId, diceTotal)
      break
    }
    case 'move_back': {
      const steps = card.amount ?? 3
      const oldPos = player.position
      const path: number[] = []
      for (let step = 1; step <= steps; step++) {
        path.push((oldPos - step + 40) % 40)
      }
      const target = (oldPos - steps + 40) % 40
      player.position = target
      if (path.length > 0) {
        emitVisualEvent(state, {
          type: 'PLAYER_MOVEMENT_STARTED',
          playerId,
          fromSpaceId: oldPos,
          toSpaceId: target,
          path,
          reason: 'move_back',
        })
        emitVisualEvent(state, {
          type: 'PLAYER_MOVEMENT_COMPLETED',
          playerId,
          fromSpaceId: oldPos,
          toSpaceId: target,
          spaceId: target,
        })
      }
      appendLog(state, {
        actorId: playerId,
        icon: 'directions_walk',
        tone: 'info',
        text: `${player.name} rje3 ${steps} khatawat l lor l ${BOARD_SPACES[target]?.name}.`,
      })
      resolveLandedSpace(state, playerId, diceTotal)
      break
    }
    case 'move_nearest': {
      const nearestType = card.nearestType ?? 'railroad'
      const target = findNearestSpaceOfType(player.position, nearestType)
      movePlayerToSpace(state, playerId, target, true)
      const mult = nearestType === 'railroad' ? 2 : 1
      resolveLandedSpace(state, playerId, diceTotal, mult)
      break
    }
    case 'repairs': {
      const props = getPlayerProperties(state, playerId)
      let total = 0
      for (const p of props) {
        if (p.hasHotel) total += card.hotelCost ?? 100
        else total += p.houses * (card.houseCost ?? 25)
      }
      if (total > 0) {
        const paid = chargePlayerOrCreateDebt(state, playerId, 'bank', total, card.title)
        if (paid) {
          appendLog(state, {
            actorId: playerId,
            icon: 'construction',
            tone: 'loss',
            text: `${player.name} khless ${formatDH(total)} dyal isla7at.`,
          })
          state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
        }
      } else {
        appendLog(state, {
          actorId: playerId,
          icon: 'construction',
          tone: 'info',
          text: `${player.name} ma 3ndouch dyor — 0 DH dyal l-isla7at!`,
        })
        state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
      }
      break
    }
    case 'collect_all': {
      const amount = card.amount ?? 25
      let total = 0
      for (const other of state.players) {
        if (other.id === playerId || other.bankrupt) continue
        const pay = Math.min(other.cash, amount)
        other.cash -= pay
        total += pay
      }
      player.cash += total
      appendLog(state, {
        actorId: playerId,
        icon: 'celebration',
        tone: 'gain',
        text: `${player.name} jme3 ${formatDH(total)} mn s7abo (${card.title}).`,
      })
      state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
      break
    }
    case 'pay_all': {
      const amount = card.amount ?? 50
      const rivals = state.players.filter((p) => p.id !== playerId && !p.bankrupt)
      const total = rivals.length * amount
      if (player.cash >= total) {
        player.cash -= total
        for (const r of rivals) r.cash += amount
        appendLog(state, {
          actorId: playerId,
          icon: 'payments',
          tone: 'loss',
          text: `${player.name} 3ta ${formatDH(amount)} l kol wa7ed (${formatDH(total)} f lmjmou3).`,
        })
        state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
      } else {
        const paid = chargePlayerOrCreateDebt(state, playerId, 'bank', total, card.title)
        if (paid) {
          state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
        }
      }
      break
    }
  }
}

export function advanceTurn(state: GameState): void {
  if (checkForVictory(state)) return

  const count = state.players.length
  let nextIdx = state.currentPlayerIndex
  let wrappedRound = false

  for (let i = 1; i <= count; i++) {
    const idx = (state.currentPlayerIndex + i) % count
    if (idx <= state.currentPlayerIndex) {
      wrappedRound = true
    }
    if (!state.players[idx]!.bankrupt) {
      nextIdx = idx
      break
    }
  }

  if (wrappedRound) {
    state.round += 1
    if (checkForVictory(state)) return
  }

  state.currentPlayerIndex = nextIdx
  state.turnNumber += 1
  state.hasRolledThisTurn = false
  state.canRollAgain = false
  state.activeTrade = null

  const nextPlayer = getCurrentPlayer(state)
  nextPlayer.consecutiveDoubles = 0
  state.phase = nextPlayer.inJail ? 'JAIL_DECISION' : 'AWAITING_ROLL'

  appendLog(state, {
    actorId: nextPlayer.id,
    icon: 'arrow_forward',
    tone: 'info',
    text: `Dawra ${state.round}: Daba nobet ${nextPlayer.name}!`,
  })
}

export function getValidActions(state: GameState, playerId: string): string[] {
  if (state.phase === 'GAME_OVER') return []

  const valid: string[] = []
  const current = getCurrentPlayer(state)

  if (state.phase === 'AUCTION' && state.auction) {
    if (state.auction.activeBidderIds.includes(playerId)) {
      const player = getPlayer(state, playerId)
      const minBid = state.auction.currentBid === 0 ? 10 : state.auction.currentBid + 10
      if (player.cash >= minBid) valid.push('PLACE_BID')
      valid.push('PASS_AUCTION')
    }
    return valid
  }

  if (state.activeTrade && state.activeTrade.toPlayerId === playerId && state.activeTrade.status === 'pending') {
    valid.push('RESPOND_TRADE')
  }

  if (state.phase === 'DEBT_RESOLUTION' && state.pendingDebt) {
    if (state.pendingDebt.debtorId !== playerId) return valid
    const debtor = getPlayer(state, playerId)
    if (debtor.cash >= state.pendingDebt.amount) valid.push('PAY_DEBT')
    valid.push('DECLARE_BANKRUPTCY')
    for (const p of getPlayerProperties(state, playerId)) {
      if (canSellHouseOnSpace(state, playerId, p.spaceId).allowed) valid.push('SELL_HOUSE')
      if (canMortgageProperty(state, playerId, p.spaceId).allowed) valid.push('MORTGAGE_PROPERTY')
    }
    return [...new Set(valid)]
  }

  if (current.id !== playerId) return valid

  const canManageHere =
    state.phase === 'AWAITING_ROLL' || state.phase === 'MANAGEMENT' || state.phase === 'JAIL_DECISION'

  if (state.phase === 'JAIL_DECISION') {
    valid.push('JAIL_ROLL')
    if (current.cash >= 50) valid.push('JAIL_PAY_BAIL')
    if (current.jailFreeCards > 0) valid.push('JAIL_USE_CARD')
  } else if (state.phase === 'AWAITING_ROLL') {
    valid.push('ROLL_DICE')
  } else if (state.phase === 'PROPERTY_DECISION') {
    const space = BOARD_SPACES[current.position]
    if (space?.price && current.cash >= space.price) valid.push('BUY_PROPERTY')
    valid.push('DECLINE_PROPERTY')
  } else if (state.phase === 'CARD_REVEAL') {
    valid.push('ACKNOWLEDGE_CARD')
  } else if (state.phase === 'MANAGEMENT') {
    valid.push('END_TURN')
  }

  if (canManageHere && !state.activeTrade) {
    valid.push('PROPOSE_TRADE')
    for (const p of getPlayerProperties(state, playerId)) {
      if (canBuildHouseOnSpace(state, playerId, p.spaceId).allowed) valid.push('BUILD_HOUSE')
      if (canSellHouseOnSpace(state, playerId, p.spaceId).allowed) valid.push('SELL_HOUSE')
      if (canMortgageProperty(state, playerId, p.spaceId).allowed) valid.push('MORTGAGE_PROPERTY')
      if (canUnmortgageProperty(state, playerId, p.spaceId).allowed) valid.push('UNMORTGAGE_PROPERTY')
    }
  }

  return [...new Set(valid)]
}

export const NON_BLOCKING_PHASES: TurnPhase[] = ['AWAITING_ROLL', 'MANAGEMENT']
