import { BOARD_SPACES } from '~/data/board'
import { CHANCE_CARDS } from '~/data/chanceCards'
import { CHARACTERS } from '~/data/characters'
import { COMMUNITY_CARDS } from '~/data/communityCards'
import type {
  AIDifficulty,
  ActionValidationResult,
  CharacterId,
  GameAction,
  GameMode,
  GameState,
  HouseRules,
  PlayerState,
  TokenId,
} from '~/types/game'
import { finalizeAuction, passAuction, placeAuctionBid, startAuction } from '~/engine/auctionEngine'
import {
  canBuildHouseOnSpace,
  canMortgageProperty,
  canSellHouseOnSpace,
  canUnmortgageProperty,
  createInitialProperties,
} from '~/engine/boardEngine'
import {
  appendLog,
  emitVisualEvent,
  executeBankruptcy,
  getCurrentPlayer,
  getPlayer,
} from '~/engine/economyEngine'
import {
  handleForcedBailOnThirdTurn,
  payJailBail,
  releaseFromJail,
  sendPlayerToJail,
  useJailFreeCard,
} from '~/engine/jailEngine'
import { executeTrade, proposeTrade, validateTradeOffer } from '~/engine/tradeEngine'
import {
  advanceTurn,
  applyDrawnCard,
  movePlayerToSpace,
  resolveLandedSpace,
} from '~/engine/turnEngine'
import { generateSecureId, rollCryptoDice, shuffleArray } from '~/utils/random'

export interface CreateGamePlayerInput {
  id?: string
  name: string
  characterId: CharacterId
  tokenId?: TokenId
  isAI: boolean
  aiDifficulty?: AIDifficulty
  connected?: boolean
}

export function createNewGame(params: {
  gameId?: string
  mode: GameMode
  players: CreateGamePlayerInput[]
  rules?: Partial<HouseRules>
}): GameState {
  if (params.players.length < 2 || params.players.length > 8) {
    throw new Error('Empire City requires between 2 and 8 players.')
  }

  const rules: HouseRules = {
    startingCash: params.rules?.startingCash ?? 1500,
    pace: params.rules?.pace ?? 'classic',
    freeParkingJackpot: params.rules?.freeParkingJackpot ?? false,
    doubleGoBonus: params.rules?.doubleGoBonus ?? false,
    auctionOnDecline: params.rules?.auctionOnDecline ?? true,
  }

  const players: PlayerState[] = params.players.map((p, index) => ({
    id: p.id ?? generateSecureId('player'),
    name: p.name.trim().slice(0, 20) || `Player ${index + 1}`,
    characterId: p.characterId,
    tokenId: p.tokenId ?? CHARACTERS[p.characterId].defaultTokenId,
    color: CHARACTERS[p.characterId].colorHex,
    isAI: p.isAI,
    aiDifficulty: p.aiDifficulty,
    cash: rules.startingCash,
    position: 0,
    inJail: false,
    jailTurns: 0,
    jailFreeCards: 0,
    consecutiveDoubles: 0,
    bankrupt: false,
    connected: p.connected ?? true,
    seatIndex: index,
  }))

  const state: GameState = {
    version: 2,
    gameId: params.gameId ?? generateSecureId('game'),
    mode: params.mode,
    phase: 'AWAITING_ROLL',
    stateVersion: 1,
    round: 1,
    turnNumber: 1,
    currentPlayerIndex: 0,
    players,
    properties: createInitialProperties(),
    bankHouses: 32,
    bankHotels: 12,
    freeParkingPot: 0,
    chanceDeck: shuffleArray(CHANCE_CARDS.map((c) => c.id)),
    chestDeck: shuffleArray(COMMUNITY_CARDS.map((c) => c.id)),
    activeCard: null,
    lastDice: null,
    hasRolledThisTurn: false,
    canRollAgain: false,
    pendingDebt: null,
    auction: null,
    activeTrade: null,
    winnerId: null,
    startedAt: Date.now(),
    endedAt: null,
    rules,
    logs: [],
    visualEvents: [],
    processedActionIds: [],
  }

  appendLog(state, {
    actorId: players[0]?.id,
    icon: 'flag',
    tone: 'info',
    text: `Match started! ${players[0]?.name} rolls first.`,
  })

  return state
}

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState
}

export function validateAction(state: GameState, action: GameAction): ActionValidationResult {
  if (action.gameId !== state.gameId) {
    return { valid: false, reason: 'Mismatched gameId.' }
  }
  if (state.processedActionIds.includes(action.actionId)) {
    return { valid: false, reason: 'Duplicate action ignored.' }
  }
  if (
    action.expectedStateVersion !== undefined &&
    action.expectedStateVersion !== state.stateVersion
  ) {
    return { valid: false, reason: 'Stale game state version; resyncing.' }
  }
  if (state.phase === 'GAME_OVER') {
    return { valid: false, reason: 'Game is already over.' }
  }

  const actor = state.players.find((p) => p.id === action.playerId)
  if (!actor || actor.bankrupt) {
    return { valid: false, reason: 'Invalid or bankrupt player.' }
  }

  const current = getCurrentPlayer(state)
  const { payload } = action

  // Auction actions can be sent by any active bidder
  if (payload.type === 'PLACE_BID' || payload.type === 'PASS_AUCTION') {
    if (state.phase !== 'AUCTION' || !state.auction) {
      return { valid: false, reason: 'No active auction.' }
    }
    if (!state.auction.activeBidderIds.includes(actor.id)) {
      return { valid: false, reason: 'You are not an active bidder.' }
    }
    return { valid: true }
  }

  if (payload.type === 'RESOLVE_AUCTION_TIMEOUT') {
    if (state.phase !== 'AUCTION' || !state.auction) {
      return { valid: false, reason: 'No active auction.' }
    }
    return { valid: true }
  }

  // Trade response or cancellation can be sent outside regular turn order
  if (payload.type === 'CANCEL_TRADE') {
    if (!state.activeTrade || state.activeTrade.id !== payload.tradeId || state.activeTrade.status !== 'pending') {
      return { valid: false, reason: 'Pending trade offer not found.' }
    }
    if (state.activeTrade.fromPlayerId !== actor.id) {
      return { valid: false, reason: 'Only the sender can cancel this trade.' }
    }
    return { valid: true }
  }

  if (payload.type === 'RESPOND_TRADE') {
    if (!state.activeTrade || state.activeTrade.id !== payload.tradeId) {
      return { valid: false, reason: 'Trade offer not found.' }
    }
    if (state.activeTrade.toPlayerId !== actor.id) {
      return { valid: false, reason: 'Only the trade recipient can respond.' }
    }
    if (payload.decision === 'counter') {
      if (!payload.counterOffer || payload.counterOffer.fromPlayerId !== actor.id) {
        return { valid: false, reason: 'Counteroffer payload is invalid.' }
      }
      const check = validateTradeOffer(state, payload.counterOffer)
      if (!check.valid) return { valid: false, reason: check.reason }
    }
    return { valid: true }
  }

  // Debt actions belong to debtor
  if (state.phase === 'DEBT_RESOLUTION' && state.pendingDebt) {
    if (actor.id !== state.pendingDebt.debtorId) {
      return { valid: false, reason: 'Waiting for debtor to resolve debt.' }
    }
    const allowedInDebt = ['PAY_DEBT', 'DECLARE_BANKRUPTCY', 'SELL_HOUSE', 'MORTGAGE_PROPERTY', 'PROPOSE_TRADE']
    if (!allowedInDebt.includes(payload.type)) {
      return { valid: false, reason: 'Resolve your debt before taking other actions.' }
    }
    if (payload.type === 'PAY_DEBT' && actor.cash < state.pendingDebt.amount) {
      return { valid: false, reason: `Need $${state.pendingDebt.amount} to pay debt.` }
    }
    if (payload.type === 'SELL_HOUSE') {
      const check = canSellHouseOnSpace(state, actor.id, payload.spaceId)
      return check.allowed ? { valid: true } : { valid: false, reason: check.reason }
    }
    if (payload.type === 'MORTGAGE_PROPERTY') {
      const check = canMortgageProperty(state, actor.id, payload.spaceId)
      return check.allowed ? { valid: true } : { valid: false, reason: check.reason }
    }
    if (payload.type === 'PROPOSE_TRADE') {
      if (state.activeTrade) {
        return { valid: false, reason: 'Another trade is already pending.' }
      }
      if (payload.offer.fromPlayerId !== actor.id) {
        return { valid: false, reason: 'Trade offer sender mismatch.' }
      }
      const check = validateTradeOffer(state, payload.offer)
      return check.valid ? { valid: true } : { valid: false, reason: check.reason }
    }
    return { valid: true }
  }

  // All other actions require it to be the actor's turn
  if (current.id !== actor.id) {
    return { valid: false, reason: `It is ${current.name}'s turn.` }
  }

  switch (payload.type) {
    case 'ROLL_DICE':
      if (state.phase !== 'AWAITING_ROLL') {
        return { valid: false, reason: 'Cannot roll dice in current phase.' }
      }
      return { valid: true }

    case 'JAIL_ROLL':
    case 'JAIL_PAY_BAIL':
    case 'JAIL_USE_CARD':
      if (state.phase !== 'JAIL_DECISION' || !actor.inJail) {
        return { valid: false, reason: 'Player is not in Jail decision phase.' }
      }
      if (payload.type === 'JAIL_PAY_BAIL' && actor.cash < 50) {
        return { valid: false, reason: 'Insufficient cash for $50 bail.' }
      }
      if (payload.type === 'JAIL_USE_CARD' && actor.jailFreeCards <= 0) {
        return { valid: false, reason: 'No Get Out of Jail Free cards.' }
      }
      return { valid: true }

    case 'BUY_PROPERTY': {
      if (state.phase !== 'PROPERTY_DECISION') {
        return { valid: false, reason: 'Not in property decision phase.' }
      }
      if (payload.spaceId !== actor.position) {
        return { valid: false, reason: 'You can only buy the property you landed on.' }
      }
      const space = BOARD_SPACES[payload.spaceId]
      const prop = state.properties[payload.spaceId]
      if (!space?.price || !prop || prop.ownerId !== null) {
        return { valid: false, reason: 'Property is not available for purchase.' }
      }
      if (actor.cash < space.price) {
        return { valid: false, reason: 'Insufficient cash to buy this property.' }
      }
      return { valid: true }
    }

    case 'DECLINE_PROPERTY':
      if (state.phase !== 'PROPERTY_DECISION' || payload.spaceId !== actor.position) {
        return { valid: false, reason: 'Not in property decision phase.' }
      }
      return { valid: true }

    case 'ACKNOWLEDGE_CARD':
      if (state.phase !== 'CARD_REVEAL' || !state.activeCard) {
        return { valid: false, reason: 'No card to acknowledge.' }
      }
      return { valid: true }

    case 'BUILD_HOUSE': {
      if (state.phase !== 'AWAITING_ROLL' && state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Cannot build during this phase.' }
      }
      const check = canBuildHouseOnSpace(state, actor.id, payload.spaceId)
      return check.allowed ? { valid: true } : { valid: false, reason: check.reason }
    }

    case 'SELL_HOUSE': {
      if (state.phase !== 'AWAITING_ROLL' && state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Cannot sell houses during this phase.' }
      }
      const check = canSellHouseOnSpace(state, actor.id, payload.spaceId)
      return check.allowed ? { valid: true } : { valid: false, reason: check.reason }
    }

    case 'MORTGAGE_PROPERTY': {
      if (state.phase !== 'AWAITING_ROLL' && state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Cannot mortgage during this phase.' }
      }
      const check = canMortgageProperty(state, actor.id, payload.spaceId)
      return check.allowed ? { valid: true } : { valid: false, reason: check.reason }
    }

    case 'UNMORTGAGE_PROPERTY': {
      if (state.phase !== 'AWAITING_ROLL' && state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Cannot unmortgage during this phase.' }
      }
      const check = canUnmortgageProperty(state, actor.id, payload.spaceId)
      return check.allowed ? { valid: true } : { valid: false, reason: check.reason }
    }

    case 'PROPOSE_TRADE': {
      if (state.phase !== 'AWAITING_ROLL' && state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Cannot propose a trade right now.' }
      }
      if (state.activeTrade) {
        return { valid: false, reason: 'Another trade is already pending.' }
      }
      if (payload.offer.fromPlayerId !== actor.id) {
        return { valid: false, reason: 'Trade offer sender mismatch.' }
      }
      const check = validateTradeOffer(state, payload.offer)
      return check.valid ? { valid: true } : { valid: false, reason: check.reason }
    }

    case 'END_TURN':
      if (state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Finish resolving actions before ending your turn.' }
      }
      if (state.pendingDebt) {
        return { valid: false, reason: 'Resolve debt before ending your turn.' }
      }
      return { valid: true }

    default:
      return { valid: false, reason: 'Unsupported action.' }
  }
}

export function applyAction(
  prevState: GameState,
  action: GameAction,
): { state: GameState; accepted: boolean; reason?: string } {
  const validation = validateAction(prevState, action)
  if (!validation.valid) {
    return { state: prevState, accepted: false, reason: validation.reason }
  }

  const state = cloneState(prevState)
  const actor = getPlayer(state, action.playerId)
  const { payload } = action

  state.processedActionIds = [action.actionId, ...state.processedActionIds].slice(0, 200)

  switch (payload.type) {
    case 'ROLL_DICE': {
      const [d1, d2] = payload.dice ?? rollCryptoDice()
      const total = d1 + d2
      const isDouble = d1 === d2
      state.lastDice = { die1: d1, die2: d2, total, isDouble }
      state.hasRolledThisTurn = true

      emitVisualEvent(state, {
        type: 'DICE_ROLLED',
        playerId: actor.id,
        dice: [d1, d2],
        isDouble,
      })

      if (isDouble) {
        actor.consecutiveDoubles += 1
        if (actor.consecutiveDoubles >= 3) {
          state.canRollAgain = false
          appendLog(state, {
            actorId: actor.id,
            icon: 'casino',
            tone: 'alert',
            text: `${actor.name} rolled ${d1}+${d2} — 3rd consecutive double!`,
          })
          sendPlayerToJail(state, actor.id, 'Three consecutive doubles')
          state.phase = 'MANAGEMENT'
          break
        }
        state.canRollAgain = true
      } else {
        actor.consecutiveDoubles = 0
        state.canRollAgain = false
      }

      const newPos = (actor.position + total) % 40
      appendLog(state, {
        actorId: actor.id,
        icon: 'casino',
        tone: 'info',
        text: `${actor.name} rolled ${total} (${d1} + ${d2})${isDouble ? ' — DOUBLES!' : ''} and moved to ${BOARD_SPACES[newPos]?.name}.`,
      })
      movePlayerToSpace(state, actor.id, newPos, true)
      resolveLandedSpace(state, actor.id, total)
      break
    }

    case 'JAIL_ROLL': {
      const [d1, d2] = payload.dice ?? rollCryptoDice()
      const total = d1 + d2
      const isDouble = d1 === d2
      state.lastDice = { die1: d1, die2: d2, total, isDouble }
      state.hasRolledThisTurn = true

      emitVisualEvent(state, {
        type: 'DICE_ROLLED',
        playerId: actor.id,
        dice: [d1, d2],
        isDouble,
      })

      if (isDouble) {
        releaseFromJail(state, actor.id)
        state.canRollAgain = false
        appendLog(state, {
          actorId: actor.id,
          icon: 'lock_open',
          tone: 'gain',
          text: `${actor.name} rolled doubles (${d1}+${d2}) and escaped Empire Jail!`,
        })
        movePlayerToSpace(state, actor.id, (actor.position + total) % 40, true)
        resolveLandedSpace(state, actor.id, total)
      } else {
        actor.jailTurns += 1
        if (actor.jailTurns >= 3) {
          appendLog(state, {
            actorId: actor.id,
            icon: 'payments',
            tone: 'alert',
            text: `${actor.name} failed 3rd jail roll (${d1}+${d2}) and must pay $50 bail.`,
          })
          const paid = handleForcedBailOnThirdTurn(state, actor.id)
          if (paid) {
            movePlayerToSpace(state, actor.id, (actor.position + total) % 40, true)
            resolveLandedSpace(state, actor.id, total)
          }
        } else {
          appendLog(state, {
            actorId: actor.id,
            icon: 'lock',
            tone: 'info',
            text: `${actor.name} rolled ${d1}+${d2} (no doubles). Stays in Jail (${actor.jailTurns}/3).`,
          })
          state.phase = 'MANAGEMENT'
        }
      }
      break
    }

    case 'JAIL_PAY_BAIL': {
      payJailBail(state, actor.id)
      state.phase = 'AWAITING_ROLL'
      break
    }

    case 'JAIL_USE_CARD': {
      useJailFreeCard(state, actor.id)
      state.phase = 'AWAITING_ROLL'
      break
    }

    case 'BUY_PROPERTY': {
      const space = BOARD_SPACES[payload.spaceId]!
      const prop = state.properties[payload.spaceId]!
      actor.cash -= space.price!
      prop.ownerId = actor.id
      emitVisualEvent(state, {
        type: 'PROPERTY_PURCHASED',
        playerId: actor.id,
        spaceId: payload.spaceId,
        amount: space.price!,
      })
      appendLog(state, {
        actorId: actor.id,
        icon: 'real_estate_agent',
        tone: 'gain',
        text: `${actor.name} bought ${space.name} for $${space.price}!`,
      })
      state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
      break
    }

    case 'DECLINE_PROPERTY': {
      const space = BOARD_SPACES[payload.spaceId]!
      appendLog(state, {
        actorId: actor.id,
        icon: 'gavel',
        tone: 'info',
        text: `${actor.name} declined to buy ${space.name}.`,
      })
      if (state.rules.auctionOnDecline) {
        startAuction(state, payload.spaceId)
      } else {
        state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
      }
      break
    }

    case 'PLACE_BID': {
      const res = placeAuctionBid(state, actor.id, payload.amount)
      if (!res.ok) return { state: prevState, accepted: false, reason: res.reason }
      break
    }

    case 'PASS_AUCTION': {
      const res = passAuction(state, actor.id)
      if (!res.ok) return { state: prevState, accepted: false, reason: res.reason }
      break
    }

    case 'RESOLVE_AUCTION_TIMEOUT': {
      finalizeAuction(state)
      break
    }

    case 'ACKNOWLEDGE_CARD': {
      applyDrawnCard(state)
      break
    }

    case 'BUILD_HOUSE': {
      const check = canBuildHouseOnSpace(state, actor.id, payload.spaceId)
      if (!check.allowed || !check.cost) {
        return { state: prevState, accepted: false, reason: check.reason }
      }
      const prop = state.properties[payload.spaceId]!
      const space = BOARD_SPACES[payload.spaceId]!
      actor.cash -= check.cost
      if (check.isHotelUpgrade) {
        prop.houses = 0
        prop.hasHotel = true
        state.bankHouses += 4
        state.bankHotels -= 1
        emitVisualEvent(state, {
          type: 'HOTEL_BUILT',
          playerId: actor.id,
          spaceId: payload.spaceId,
          amount: check.cost,
        })
        appendLog(state, {
          actorId: actor.id,
          icon: 'apartment',
          tone: 'build',
          text: `${actor.name} built a Hotel on ${space.name} (-$${check.cost}).`,
        })
      } else {
        prop.houses += 1
        state.bankHouses -= 1
        emitVisualEvent(state, {
          type: 'HOUSE_BUILT',
          playerId: actor.id,
          spaceId: payload.spaceId,
          amount: check.cost,
        })
        appendLog(state, {
          actorId: actor.id,
          icon: 'home_work',
          tone: 'build',
          text: `${actor.name} built House #${prop.houses} on ${space.name} (-$${check.cost}).`,
        })
      }
      break
    }

    case 'SELL_HOUSE': {
      const check = canSellHouseOnSpace(state, actor.id, payload.spaceId)
      if (!check.allowed || !check.refund) {
        return { state: prevState, accepted: false, reason: check.reason }
      }
      const prop = state.properties[payload.spaceId]!
      const space = BOARD_SPACES[payload.spaceId]!
      actor.cash += check.refund
      if (check.fromHotel) {
        prop.hasHotel = false
        prop.houses = 4
        state.bankHotels += 1
        state.bankHouses -= 4
      } else {
        prop.houses -= 1
        state.bankHouses += 1
      }
      appendLog(state, {
        actorId: actor.id,
        icon: 'sell',
        tone: 'info',
        text: `${actor.name} sold a building on ${space.name} (+$${check.refund}).`,
      })
      break
    }

    case 'MORTGAGE_PROPERTY': {
      const check = canMortgageProperty(state, actor.id, payload.spaceId)
      if (!check.allowed || !check.payout) {
        return { state: prevState, accepted: false, reason: check.reason }
      }
      const prop = state.properties[payload.spaceId]!
      const space = BOARD_SPACES[payload.spaceId]!
      prop.mortgaged = true
      actor.cash += check.payout
      appendLog(state, {
        actorId: actor.id,
        icon: 'account_balance',
        tone: 'info',
        text: `${actor.name} mortgaged ${space.name} for +$${check.payout}.`,
      })
      break
    }

    case 'UNMORTGAGE_PROPERTY': {
      const check = canUnmortgageProperty(state, actor.id, payload.spaceId)
      if (!check.allowed || !check.cost) {
        return { state: prevState, accepted: false, reason: check.reason }
      }
      const prop = state.properties[payload.spaceId]!
      const space = BOARD_SPACES[payload.spaceId]!
      prop.mortgaged = false
      actor.cash -= check.cost
      appendLog(state, {
        actorId: actor.id,
        icon: 'domain_verification',
        tone: 'info',
        text: `${actor.name} unmortgaged ${space.name} (-$${check.cost}).`,
      })
      break
    }

    case 'PROPOSE_TRADE': {
      const res = proposeTrade(state, payload.offer)
      if (!res.ok) return { state: prevState, accepted: false, reason: res.reason }
      break
    }

    case 'RESPOND_TRADE': {
      const trade = state.activeTrade!
      if (payload.decision === 'accept') {
        const res = executeTrade(state, trade)
        if (!res.ok) return { state: prevState, accepted: false, reason: res.reason }
      } else if (payload.decision === 'decline') {
        trade.status = 'declined'
        state.activeTrade = null
        emitVisualEvent(state, {
          type: 'TRADE_DECLINED',
          playerId: trade.fromPlayerId,
          targetPlayerId: actor.id,
        })
        appendLog(state, {
          actorId: actor.id,
          icon: 'close',
          tone: 'info',
          text: `${actor.name} declined the trade offer.`,
        })
      } else if (payload.decision === 'counter' && payload.counterOffer) {
        trade.status = 'countered'
        state.activeTrade = null
        const res = proposeTrade(state, { ...payload.counterOffer, isCounter: true })
        if (!res.ok) return { state: prevState, accepted: false, reason: res.reason }
      }
      break
    }

    case 'CANCEL_TRADE': {
      const trade = state.activeTrade!
      trade.status = 'cancelled'
      state.activeTrade = null
      emitVisualEvent(state, {
        type: 'TRADE_CANCELLED',
        playerId: actor.id,
        targetPlayerId: trade.toPlayerId,
      })
      appendLog(state, {
        actorId: actor.id,
        icon: 'close',
        tone: 'info',
        text: `${actor.name} cancelled the pending trade offer.`,
      })
      break
    }

    case 'PAY_DEBT': {
      const debt = state.pendingDebt!
      actor.cash -= debt.amount
      if (debt.creditorId === 'bank') {
        if (state.rules.freeParkingJackpot) {
          state.freeParkingPot += debt.amount
        }
      } else {
        const creditor = getPlayer(state, debt.creditorId)
        creditor.cash += debt.amount
        emitVisualEvent(state, {
          type: 'RENT_PAID',
          playerId: actor.id,
          targetPlayerId: debt.creditorId,
          amount: debt.amount,
          reason: debt.reason,
        })
      }
      appendLog(state, {
        actorId: actor.id,
        icon: 'check_circle',
        tone: 'info',
        text: `${actor.name} paid $${debt.amount} debt (${debt.reason}).`,
      })
      state.pendingDebt = null
      state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
      break
    }

    case 'DECLARE_BANKRUPTCY': {
      executeBankruptcy(state, actor.id)
      if (state.phase !== 'GAME_OVER') {
        advanceTurn(state)
      }
      break
    }

    case 'END_TURN': {
      advanceTurn(state)
      break
    }
  }

  state.stateVersion += 1
  return { state, accepted: true }
}
