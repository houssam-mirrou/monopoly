import { BOARD_SPACES, COLOR_GROUP_META } from '~/data/board'
import type { AIDifficulty, GameAction, GameState, PlayerState, TradeOffer } from '~/types/game'
import {
  canBuildHouseOnSpace,
  canMortgageProperty,
  canSellHouseOnSpace,
  canUnmortgageProperty,
  playerOwnsColorGroup,
} from '~/engine/boardEngine'
import { getCurrentPlayer, getPlayerProperties } from '~/engine/economyEngine'
import { generateSecureId } from '~/utils/random'

function makeAction(state: GameState, playerId: string, payload: GameAction['payload']): GameAction {
  return {
    actionId: generateSecureId('ai_act'),
    playerId,
    gameId: state.gameId,
    expectedStateVersion: state.stateVersion,
    payload,
  }
}

function getCashReserve(difficulty: AIDifficulty): number {
  if (difficulty === 'easy') return 50
  if (difficulty === 'normal') return 180
  return 300
}

function wouldCompleteColorGroup(state: GameState, playerId: string, spaceId: number): boolean {
  const space = BOARD_SPACES[spaceId]
  if (!space?.colorGroup) return false
  const ids = COLOR_GROUP_META[space.colorGroup].spaceIds
  const ownedOther = ids.filter((id) => id !== spaceId && state.properties[id]?.ownerId === playerId)
  return ownedOther.length === ids.length - 1
}

function evaluatePropertyDesire(
  state: GameState,
  player: PlayerState,
  spaceId: number,
  difficulty: AIDifficulty,
): number {
  const space = BOARD_SPACES[spaceId]
  if (!space?.price) return 0
  let value = space.price

  if (difficulty === 'easy') {
    return value * 0.85
  }

  if (wouldCompleteColorGroup(state, player.id, spaceId)) {
    value *= difficulty === 'hard' ? 1.55 : 1.35
  } else if (space.colorGroup === 'orange' || space.colorGroup === 'red' || space.colorGroup === 'indigo') {
    if (difficulty === 'hard') value *= 1.18
  } else if (space.type === 'railroad') {
    const ownedRails = [5, 15, 25, 35].filter(
      (id) => state.properties[id]?.ownerId === player.id,
    ).length
    if (ownedRails >= 1) value *= 1.25
  }

  return Math.round(value)
}

export function decideNextAIAction(state: GameState): GameAction | null {
  if (state.phase === 'GAME_OVER') return null

  // 1. Check pending trade addressed to an AI player
  if (state.activeTrade && state.activeTrade.status === 'pending') {
    const recipient = state.players.find((p) => p.id === state.activeTrade!.toPlayerId)
    if (recipient?.isAI && !recipient.bankrupt) {
      const accept = evaluateIncomingTrade(state, recipient, state.activeTrade)
      return makeAction(state, recipient.id, {
        type: 'RESPOND_TRADE',
        tradeId: state.activeTrade.id,
        decision: accept ? 'accept' : 'decline',
      })
    }
    return null
  }

  // 2. Check auction turn for AI bidders
  if (state.phase === 'AUCTION' && state.auction) {
    const auction = state.auction
    const aiBidders = auction.activeBidderIds
      .map((id) => state.players.find((p) => p.id === id))
      .filter((p): p is PlayerState => Boolean(p && p.isAI && !p.bankrupt && p.id !== auction.highestBidderId))

    const bidder = aiBidders[0]
    if (!bidder) return null

    const diff = bidder.aiDifficulty ?? 'normal'
    const minBid = auction.currentBid === 0 ? 10 : auction.currentBid + 10
    const maxWilling = Math.min(
      bidder.cash - (diff === 'easy' ? 20 : 80),
      evaluatePropertyDesire(state, bidder, auction.spaceId, diff),
    )

    if (minBid <= maxWilling && bidder.cash >= minBid) {
      const step = diff === 'hard' && minBid + 20 <= maxWilling ? minBid + 10 : minBid
      return makeAction(state, bidder.id, { type: 'PLACE_BID', amount: step })
    }
    return makeAction(state, bidder.id, { type: 'PASS_AUCTION' })
  }

  // 3. Check debt resolution
  if (state.phase === 'DEBT_RESOLUTION' && state.pendingDebt) {
    const debtor = state.players.find((p) => p.id === state.pendingDebt!.debtorId)
    if (!debtor?.isAI) return null

    if (debtor.cash >= state.pendingDebt.amount) {
      return makeAction(state, debtor.id, { type: 'PAY_DEBT' })
    }

    const props = getPlayerProperties(state, debtor.id)
    for (const p of props) {
      if (canSellHouseOnSpace(state, debtor.id, p.spaceId).allowed) {
        return makeAction(state, debtor.id, { type: 'SELL_HOUSE', spaceId: p.spaceId })
      }
    }
    for (const p of props) {
      if (canMortgageProperty(state, debtor.id, p.spaceId).allowed) {
        return makeAction(state, debtor.id, { type: 'MORTGAGE_PROPERTY', spaceId: p.spaceId })
      }
    }

    return makeAction(state, debtor.id, { type: 'DECLARE_BANKRUPTCY' })
  }

  // 4. Current turn AI player
  const current = getCurrentPlayer(state)
  if (!current.isAI || current.bankrupt) return null
  const diff = current.aiDifficulty ?? 'normal'
  const reserve = getCashReserve(diff)

  if (state.phase === 'JAIL_DECISION') {
    if (current.jailFreeCards > 0) {
      return makeAction(state, current.id, { type: 'JAIL_USE_CARD' })
    }
    if (diff !== 'easy' && current.cash >= 250 && current.jailTurns >= 1) {
      return makeAction(state, current.id, { type: 'JAIL_PAY_BAIL' })
    }
    return makeAction(state, current.id, { type: 'JAIL_ROLL' })
  }

  if (state.phase === 'AWAITING_ROLL') {
    return makeAction(state, current.id, { type: 'ROLL_DICE' })
  }

  if (state.phase === 'CARD_REVEAL') {
    return makeAction(state, current.id, { type: 'ACKNOWLEDGE_CARD' })
  }

  if (state.phase === 'PROPERTY_DECISION') {
    const space = BOARD_SPACES[current.position]
    if (!space?.price) {
      return makeAction(state, current.id, { type: 'DECLINE_PROPERTY', spaceId: current.position })
    }
    const minCashAfter = diff === 'easy' ? 0 : diff === 'normal' ? 100 : 80
    const shouldBuy =
      current.cash >= space.price &&
      (current.cash - space.price >= minCashAfter || wouldCompleteColorGroup(state, current.id, space.id))

    return makeAction(state, current.id, {
      type: shouldBuy ? 'BUY_PROPERTY' : 'DECLINE_PROPERTY',
      spaceId: space.id,
    })
  }

  if (state.phase === 'MANAGEMENT') {
    const owned = getPlayerProperties(state, current.id)

    // Unmortgage if plenty of reserve cash
    for (const p of owned) {
      const unm = canUnmortgageProperty(state, current.id, p.spaceId)
      if (unm.allowed && unm.cost && current.cash - unm.cost >= reserve) {
        return makeAction(state, current.id, { type: 'UNMORTGAGE_PROPERTY', spaceId: p.spaceId })
      }
    }

    // Build houses on monopolies (Hard prioritizes higher-rent groups first)
    const buildCandidates = owned
      .filter((p) => {
        const check = canBuildHouseOnSpace(state, current.id, p.spaceId)
        return check.allowed && check.cost && current.cash - check.cost >= reserve
      })
      .sort((a, b) => (BOARD_SPACES[b.spaceId]?.price ?? 0) - (BOARD_SPACES[a.spaceId]?.price ?? 0))

    if (buildCandidates.length > 0 && (diff !== 'easy' || current.cash >= 400)) {
      return makeAction(state, current.id, {
        type: 'BUILD_HOUSE',
        spaceId: buildCandidates[0]!.spaceId,
      })
    }

    return makeAction(state, current.id, { type: 'END_TURN' })
  }

  return null
}

function evaluateIncomingTrade(state: GameState, ai: PlayerState, offer: TradeOffer): boolean {
  const diff = ai.aiDifficulty ?? 'normal'
  let incomingValue = offer.offerCash + offer.offerJailCards * 50
  let outgoingValue = offer.requestCash + offer.requestJailCards * 50

  for (const id of offer.offerPropertyIds) {
    const base = BOARD_SPACES[id]?.price ?? 0
    incomingValue += wouldCompleteColorGroup(state, ai.id, id) ? base * 1.6 : base
  }
  for (const id of offer.requestPropertyIds) {
    const space = BOARD_SPACES[id]
    const base = space?.price ?? 0
    if (space?.colorGroup && playerOwnsColorGroup(state, ai.id, space.colorGroup)) {
      outgoingValue += base * 2.5
    } else if (wouldCompleteColorGroup(state, offer.fromPlayerId, id)) {
      outgoingValue += diff === 'hard' ? base * 1.8 : base * 1.3
    } else {
      outgoingValue += base
    }
  }

  const requiredRatio = diff === 'easy' ? 0.85 : diff === 'normal' ? 1.05 : 1.2
  return incomingValue >= outgoingValue * requiredRatio
}
