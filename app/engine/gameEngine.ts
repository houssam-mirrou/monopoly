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
import { formatDH } from '~/utils/currency'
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
    throw new Error('L3ba khassha bin 2 o 8 l3aba.')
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
    text: `Bdat l3ba! ${players[0]?.name} ghadi yrmi zher lawel.`,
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
    return { valid: false, reason: 'Action deja tsajjlat.' }
  }
  if (
    action.expectedStateVersion !== undefined &&
    action.expectedStateVersion !== state.stateVersion
  ) {
    return { valid: false, reason: 'Kan3awdo nsynchrow l7ala dyal l3ba.' }
  }
  if (state.phase === 'GAME_OVER') {
    return { valid: false, reason: 'Salat l3ba deja.' }
  }

  const actor = state.players.find((p) => p.id === action.playerId)
  if (!actor || actor.bankrupt) {
    return { valid: false, reason: 'Had l3ab ma b9ach f l3ba.' }
  }

  const current = getCurrentPlayer(state)
  const { payload } = action

  // Auction actions can be sent by any active bidder
  if (payload.type === 'PLACE_BID' || payload.type === 'PASS_AUCTION') {
    if (state.phase !== 'AUCTION' || !state.auction) {
      return { valid: false, reason: 'Ma kayna ta chi dlala daba.' }
    }
    if (!state.auction.activeBidderIds.includes(actor.id)) {
      return { valid: false, reason: 'Nta ma mcharekch f had dlala.' }
    }
    return { valid: true }
  }

  if (payload.type === 'RESOLVE_AUCTION_TIMEOUT') {
    if (state.phase !== 'AUCTION' || !state.auction) {
      return { valid: false, reason: 'Ma kayna ta chi dlala daba.' }
    }
    return { valid: true }
  }

  // Trade response or cancellation can be sent outside regular turn order
  if (payload.type === 'CANCEL_TRADE') {
    if (!state.activeTrade || state.activeTrade.id !== payload.tradeId || state.activeTrade.status !== 'pending') {
      return { valid: false, reason: 'Ma kaynch had l3ard dyal tbdal.' }
    }
    if (state.activeTrade.fromPlayerId !== actor.id) {
      return { valid: false, reason: 'Ghir li sift l3ard li y9der y-annulih.' }
    }
    return { valid: true }
  }

  if (payload.type === 'RESPOND_TRADE') {
    if (!state.activeTrade || state.activeTrade.id !== payload.tradeId) {
      return { valid: false, reason: 'Ma kaynch had l3ard dyal tbdal.' }
    }
    if (state.activeTrade.toPlayerId !== actor.id) {
      return { valid: false, reason: 'Ghir li jaah l3ard li y9der yjawb.' }
    }
    if (payload.decision === 'counter') {
      if (!payload.counterOffer || payload.counterOffer.fromPlayerId !== actor.id) {
        return { valid: false, reason: 'L3ard l-mo9tara7 ma s7i7ch.' }
      }
      const check = validateTradeOffer(state, payload.counterOffer)
      if (!check.valid) return { valid: false, reason: check.reason }
    }
    return { valid: true }
  }

  // Debt actions belong to debtor
  if (state.phase === 'DEBT_RESOLUTION' && state.pendingDebt) {
    if (actor.id !== state.pendingDebt.debtorId) {
      return { valid: false, reason: 'Kantsenaw l3ab ykhless din dyalo.' }
    }
    const allowedInDebt = ['PAY_DEBT', 'DECLARE_BANKRUPTCY', 'SELL_HOUSE', 'MORTGAGE_PROPERTY', 'PROPOSE_TRADE']
    if (!allowedInDebt.includes(payload.type)) {
      return { valid: false, reason: 'Khless din li 3lik 9bel ma tdir chi 7aja okhra.' }
    }
    if (payload.type === 'PAY_DEBT' && actor.cash < state.pendingDebt.amount) {
      return { valid: false, reason: `Khassk ${formatDH(state.pendingDebt.amount)} bach tkhless din.` }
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
        return { valid: false, reason: 'Kayn 3ard akhor dyal tbdal kaytsenna.' }
      }
      if (payload.offer.fromPlayerId !== actor.id) {
        return { valid: false, reason: 'Mochkil f mol l3ard.' }
      }
      const check = validateTradeOffer(state, payload.offer)
      return check.valid ? { valid: true } : { valid: false, reason: check.reason }
    }
    return { valid: true }
  }

  // All other actions require it to be the actor's turn
  if (current.id !== actor.id) {
    return { valid: false, reason: `Daba nobet ${current.name}.` }
  }

  switch (payload.type) {
    case 'ROLL_DICE':
      if (state.phase !== 'AWAITING_ROLL') {
        return { valid: false, reason: 'Ma ymkench trmi zher daba.' }
      }
      return { valid: true }

    case 'JAIL_ROLL':
    case 'JAIL_PAY_BAIL':
    case 'JAIL_USE_CARD':
      if (state.phase !== 'JAIL_DECISION' || !actor.inJail) {
        return { valid: false, reason: 'L3ab machi f l7ebs.' }
      }
      if (payload.type === 'JAIL_PAY_BAIL' && actor.cash < 50) {
        return { valid: false, reason: 'Ma 3ndekch 50 DH dyal l-kafala.' }
      }
      if (payload.type === 'JAIL_USE_CARD' && actor.jailFreeCards <= 0) {
        return { valid: false, reason: 'Ma 3ndekch wer9a dyal l5roj mn l7ebs.' }
      }
      return { valid: true }

    case 'BUY_PROPERTY': {
      if (state.phase !== 'PROPERTY_DECISION') {
        return { valid: false, reason: 'Machi wa9t chra dyal l3a9ar.' }
      }
      if (payload.spaceId !== actor.position) {
        return { valid: false, reason: 'T9der tchri ghir l3a9ar li w9efti fih.' }
      }
      const space = BOARD_SPACES[payload.spaceId]
      const prop = state.properties[payload.spaceId]
      if (!space?.price || !prop || prop.ownerId !== null) {
        return { valid: false, reason: 'Had l3a9ar ma mtloubch l lbi3.' }
      }
      if (actor.cash < space.price) {
        return { valid: false, reason: 'Ma 3ndekch flouss kafiin.' }
      }
      return { valid: true }
    }

    case 'DECLINE_PROPERTY':
      if (state.phase !== 'PROPERTY_DECISION' || payload.spaceId !== actor.position) {
        return { valid: false, reason: 'Machi wa9t chra dyal l3a9ar.' }
      }
      return { valid: true }

    case 'ACKNOWLEDGE_CARD':
      if (state.phase !== 'CARD_REVEAL' || !state.activeCard) {
        return { valid: false, reason: 'Ma kayna ta chi wer9a.' }
      }
      return { valid: true }

    case 'BUILD_HOUSE': {
      if (state.phase !== 'AWAITING_ROLL' && state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Ma ymkench tbni f had lmar7ala.' }
      }
      const check = canBuildHouseOnSpace(state, actor.id, payload.spaceId)
      return check.allowed ? { valid: true } : { valid: false, reason: check.reason }
    }

    case 'SELL_HOUSE': {
      if (state.phase !== 'AWAITING_ROLL' && state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Ma ymkench tbi3 f had lmar7ala.' }
      }
      const check = canSellHouseOnSpace(state, actor.id, payload.spaceId)
      return check.allowed ? { valid: true } : { valid: false, reason: check.reason }
    }

    case 'MORTGAGE_PROPERTY': {
      if (state.phase !== 'AWAITING_ROLL' && state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Ma ymkench trhen f had lmar7ala.' }
      }
      const check = canMortgageProperty(state, actor.id, payload.spaceId)
      return check.allowed ? { valid: true } : { valid: false, reason: check.reason }
    }

    case 'UNMORTGAGE_PROPERTY': {
      if (state.phase !== 'AWAITING_ROLL' && state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Ma ymkench tfekk rhen f had lmar7ala.' }
      }
      const check = canUnmortgageProperty(state, actor.id, payload.spaceId)
      return check.allowed ? { valid: true } : { valid: false, reason: check.reason }
    }

    case 'PROPOSE_TRADE': {
      if (state.phase !== 'AWAITING_ROLL' && state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Ma ymkench tsift 3ard tbdal daba.' }
      }
      if (state.activeTrade) {
        return { valid: false, reason: 'Kayn 3ard akhor dyal tbdal kaytsenna.' }
      }
      if (payload.offer.fromPlayerId !== actor.id) {
        return { valid: false, reason: 'Mochkil f mol l3ard.' }
      }
      const check = validateTradeOffer(state, payload.offer)
      return check.valid ? { valid: true } : { valid: false, reason: check.reason }
    }

    case 'END_TURN':
      if (state.phase !== 'MANAGEMENT') {
        return { valid: false, reason: 'Kemmel li f ydek 9bel ma tsali nobtek.' }
      }
      if (state.pendingDebt) {
        return { valid: false, reason: 'Khless din 9bel ma tsali nobtek.' }
      }
      return { valid: true }

    default:
      return { valid: false, reason: '7araka ma m3roufach.' }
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
            text: `${actor.name} jabo ${d1}+${d2} — 3 doubles mora b3dhom! Bolissi chedk!`,
          })
          sendPlayerToJail(state, actor.id, '3 doubles mora b3dhom')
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
        text: `${actor.name} rma zher ${total} (${d1} + ${d2})${isDouble ? ' — Wa zher hada! Jbek double!' : ''} o wsel l ${BOARD_SPACES[newPos]?.name}.`,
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
          text: `${actor.name} jab double (${d1}+${d2}) o khrej mn l7ebs!`,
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
            text: `${actor.name} ma jabch double (${d1}+${d2}) — khasso ykhless 50 DH dyal l-kafala.`,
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
            text: `${actor.name} jab ${d1}+${d2} (bla double). B9a f l7ebs (${actor.jailTurns}/3).`,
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
        text: `Mabrouk 3lik! ${actor.name} chra ${space.name} b ${formatDH(space.price!)}!`,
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
        text: `${actor.name} ma bghach ychri ${space.name}.`,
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
          text: `Mabrouk 3lik lhotel! ${actor.name} bna hotel f ${space.name} (${formatDH(-check.cost, { signed: true })}).`,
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
          text: `Chriti dar jdida! ${actor.name} bna dar #${prop.houses} f ${space.name} (${formatDH(-check.cost, { signed: true })}).`,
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
        text: `${actor.name} ba3 ${check.fromHotel ? 'hotel' : 'dar'} f ${space.name} (${formatDH(check.refund, { signed: true })}).`,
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
        text: `${actor.name} rhen ${space.name} o khda ${formatDH(check.payout, { signed: true })}.`,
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
        text: `${actor.name} fekk rhen dyal ${space.name} (${formatDH(-check.cost, { signed: true })}).`,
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
          text: `${actor.name}: Tbdal trefed.`,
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
        text: `${actor.name} annula l3ard dyal tbdal.`,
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
        text: `${actor.name} khless din dyal ${formatDH(debt.amount)} (${debt.reason}).`,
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
