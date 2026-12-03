import { BOARD_SPACES } from '~/data/board'
import type { GameState, TradeOffer } from '~/types/game'
import { groupHasAnyBuildings } from '~/engine/boardEngine'
import { appendLog, emitVisualEvent, getPlayer } from '~/engine/economyEngine'
import { formatDH } from '~/utils/currency'
import { generateSecureId } from '~/utils/random'

export function validateTradeOffer(
  state: GameState,
  offer: Omit<TradeOffer, 'id' | 'status'>,
): { valid: boolean; reason?: string } {
  if (offer.fromPlayerId === offer.toPlayerId) {
    return { valid: false, reason: 'Ma ymkench tbdl m3a rassek.' }
  }

  const fromPlayer = state.players.find((p) => p.id === offer.fromPlayerId)
  const toPlayer = state.players.find((p) => p.id === offer.toPlayerId)

  if (!fromPlayer || !toPlayer || fromPlayer.bankrupt || toPlayer.bankrupt) {
    return { valid: false, reason: 'L3aba b jouj khasshom ykouno mazal f l3ba.' }
  }

  if (offer.offerCash < 0 || offer.requestCash < 0) {
    return { valid: false, reason: 'Lflouss ma ymkench tkoun na9ssa.' }
  }
  if (offer.offerCash > fromPlayer.cash) {
    return { valid: false, reason: 'Ma 3ndekch flouss kafiin l had l3ard.' }
  }
  if (offer.requestCash > toPlayer.cash) {
    return { valid: false, reason: `${toPlayer.name} ma 3ndouch ${formatDH(offer.requestCash)}.` }
  }

  if (offer.offerJailCards < 0 || offer.offerJailCards > fromPlayer.jailFreeCards) {
    return { valid: false, reason: 'Wra9 l7ebs li 3titi ma s7a7ch.' }
  }
  if (offer.requestJailCards < 0 || offer.requestJailCards > toPlayer.jailFreeCards) {
    return { valid: false, reason: 'Wra9 l7ebs li tlebti ma s7a7ch.' }
  }

  const hasContent =
    offer.offerCash > 0 ||
    offer.requestCash > 0 ||
    offer.offerPropertyIds.length > 0 ||
    offer.requestPropertyIds.length > 0 ||
    offer.offerJailCards > 0 ||
    offer.requestJailCards > 0

  if (!hasContent) {
    return { valid: false, reason: 'L3ard khawi — zid chi 3a9ar wla flouss.' }
  }

  for (const spaceId of offer.offerPropertyIds) {
    const prop = state.properties[spaceId]
    const space = BOARD_SPACES[spaceId]
    if (!prop || !space || prop.ownerId !== fromPlayer.id) {
      return { valid: false, reason: `Ma 3ndekch ${space?.name ?? 'had l3a9ar'}.` }
    }
    if (space.colorGroup && groupHasAnyBuildings(state, space.colorGroup)) {
      return { valid: false, reason: `Bi3 dyor li f loun dyal ${space.name} 9bel tbdal.` }
    }
  }

  for (const spaceId of offer.requestPropertyIds) {
    const prop = state.properties[spaceId]
    const space = BOARD_SPACES[spaceId]
    if (!prop || !space || prop.ownerId !== toPlayer.id) {
      return { valid: false, reason: `${toPlayer.name} ma 3ndouch ${space?.name ?? 'had l3a9ar'}.` }
    }
    if (space.colorGroup && groupHasAnyBuildings(state, space.colorGroup)) {
      return { valid: false, reason: `${toPlayer.name} khasso ybi3 dyor li f loun dyal ${space.name} lawel.` }
    }
  }

  return { valid: true }
}

export function proposeTrade(
  state: GameState,
  offerInput: Omit<TradeOffer, 'id' | 'status'>,
): { ok: boolean; reason?: string; trade?: TradeOffer } {
  const check = validateTradeOffer(state, offerInput)
  if (!check.valid) {
    return { ok: false, reason: check.reason }
  }

  const trade: TradeOffer = {
    ...offerInput,
    id: generateSecureId('trade'),
    status: 'pending',
  }
  state.activeTrade = trade

  const fromPlayer = getPlayer(state, trade.fromPlayerId)
  const toPlayer = getPlayer(state, trade.toPlayerId)
  emitVisualEvent(state, {
    type: 'TRADE_SENT',
    playerId: fromPlayer.id,
    targetPlayerId: toPlayer.id,
    reason: trade.isCounter ? 'counter' : 'propose',
  })
  appendLog(state, {
    actorId: fromPlayer.id,
    icon: 'swap_horiz',
    tone: 'info',
    text: `${fromPlayer.name} ${trade.isCounter ? '9tere7 3ard akhor l' : 'sift 3ard dyal tbdal l'} ${toPlayer.name}.`,
  })

  return { ok: true, trade }
}

export function executeTrade(state: GameState, trade: TradeOffer): { ok: boolean; reason?: string } {
  const check = validateTradeOffer(state, trade)
  if (!check.valid) {
    state.activeTrade = null
    return { ok: false, reason: check.reason }
  }

  const fromPlayer = getPlayer(state, trade.fromPlayerId)
  const toPlayer = getPlayer(state, trade.toPlayerId)

  fromPlayer.cash -= trade.offerCash
  toPlayer.cash += trade.offerCash

  toPlayer.cash -= trade.requestCash
  fromPlayer.cash += trade.requestCash

  fromPlayer.jailFreeCards -= trade.offerJailCards
  toPlayer.jailFreeCards += trade.offerJailCards

  toPlayer.jailFreeCards -= trade.requestJailCards
  fromPlayer.jailFreeCards += trade.requestJailCards

  for (const spaceId of trade.offerPropertyIds) {
    if (state.properties[spaceId]) {
      state.properties[spaceId]!.ownerId = toPlayer.id
    }
  }

  for (const spaceId of trade.requestPropertyIds) {
    if (state.properties[spaceId]) {
      state.properties[spaceId]!.ownerId = fromPlayer.id
    }
  }

  trade.status = 'accepted'
  state.activeTrade = null

  emitVisualEvent(state, {
    type: 'TRADE_ACCEPTED',
    playerId: fromPlayer.id,
    targetPlayerId: toPlayer.id,
  })
  appendLog(state, {
    actorId: toPlayer.id,
    icon: 'handshake',
    tone: 'gain',
    text: `${fromPlayer.name} o ${toPlayer.name} tfa9o — tbdal t9bel!`,
  })

  return { ok: true }
}
