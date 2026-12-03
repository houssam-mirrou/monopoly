import { BOARD_SPACES } from '~/data/board'
import type { GameState } from '~/types/game'
import { appendLog, emitVisualEvent, getPlayer } from '~/engine/economyEngine'

export const AUCTION_DURATION_MS = 12000

export function startAuction(state: GameState, spaceId: number): void {
  const space = BOARD_SPACES[spaceId]
  const activeBidderIds = state.players.filter((p) => !p.bankrupt).map((p) => p.id)

  if (!space || activeBidderIds.length === 0) {
    state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
    return
  }

  const now = Date.now()
  state.auction = {
    spaceId,
    currentBid: 0,
    highestBidderId: null,
    activeBidderIds,
    passedPlayerIds: [],
    currentBidderIndex: 0,
    startedAt: now,
    deadlineAt: now + AUCTION_DURATION_MS,
  }
  state.phase = 'AUCTION'

  appendLog(state, {
    icon: 'gavel',
    tone: 'info',
    text: `Live auction started for ${space.name}!`,
  })
}

export function placeAuctionBid(
  state: GameState,
  playerId: string,
  amount: number,
): { ok: boolean; reason?: string } {
  const auction = state.auction
  if (!auction || state.phase !== 'AUCTION') {
    return { ok: false, reason: 'No active auction.' }
  }
  const player = getPlayer(state, playerId)
  if (player.bankrupt || !auction.activeBidderIds.includes(playerId)) {
    return { ok: false, reason: 'You are not an active bidder in this auction.' }
  }

  const minBid = auction.currentBid === 0 ? 10 : auction.currentBid + 10
  if (!Number.isInteger(amount) || amount < minBid) {
    return { ok: false, reason: `Bid must be at least $${minBid}.` }
  }
  if (player.cash < amount) {
    return { ok: false, reason: 'You do not have enough cash for that bid.' }
  }

  auction.currentBid = amount
  auction.highestBidderId = playerId
  auction.deadlineAt = Date.now() + AUCTION_DURATION_MS

  appendLog(state, {
    actorId: playerId,
    icon: 'gavel',
    tone: 'info',
    text: `${player.name} bid $${amount} for ${BOARD_SPACES[auction.spaceId]?.name}.`,
  })

  // If everyone else already passed, settle immediately
  if (auction.activeBidderIds.length === 1) {
    finalizeAuction(state)
  }

  return { ok: true }
}

export function passAuction(
  state: GameState,
  playerId: string,
): { ok: boolean; reason?: string } {
  const auction = state.auction
  if (!auction || state.phase !== 'AUCTION') {
    return { ok: false, reason: 'No active auction.' }
  }
  if (!auction.activeBidderIds.includes(playerId)) {
    return { ok: false, reason: 'You have already passed.' }
  }

  auction.activeBidderIds = auction.activeBidderIds.filter((id) => id !== playerId)
  if (!auction.passedPlayerIds.includes(playerId)) {
    auction.passedPlayerIds.push(playerId)
  }

  const player = getPlayer(state, playerId)
  appendLog(state, {
    actorId: playerId,
    icon: 'close',
    tone: 'info',
    text: `${player.name} passed on the auction.`,
  })

  if (
    auction.activeBidderIds.length === 0 ||
    (auction.activeBidderIds.length === 1 && auction.highestBidderId === auction.activeBidderIds[0])
  ) {
    finalizeAuction(state)
  }

  return { ok: true }
}

export function finalizeAuction(state: GameState): void {
  const auction = state.auction
  if (!auction) return

  const space = BOARD_SPACES[auction.spaceId]
  const prop = state.properties[auction.spaceId]

  if (auction.highestBidderId && auction.currentBid > 0 && prop && space) {
    const winner = getPlayer(state, auction.highestBidderId)
    winner.cash -= auction.currentBid
    prop.ownerId = winner.id

    emitVisualEvent(state, {
      type: 'PROPERTY_PURCHASED',
      playerId: winner.id,
      spaceId: auction.spaceId,
      amount: auction.currentBid,
    })

    appendLog(state, {
      actorId: winner.id,
      icon: 'emoji_events',
      tone: 'gain',
      text: `${winner.name} won ${space.name} at auction for $${auction.currentBid}!`,
    })
  } else if (space) {
    appendLog(state, {
      icon: 'gavel',
      tone: 'info',
      text: `Auction for ${space.name} ended with no bids.`,
    })
  }

  state.auction = null
  state.phase = state.canRollAgain ? 'AWAITING_ROLL' : 'MANAGEMENT'
}
