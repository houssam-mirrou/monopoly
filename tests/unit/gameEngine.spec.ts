import { describe, expect, it } from 'vitest'
import { BOARD_SPACES } from '~/data/board'
import { calculateRent, canBuildHouseOnSpace } from '~/engine/boardEngine'
import { applyAction, createNewGame } from '~/engine/gameEngine'
import type { GameAction, GameState } from '~/types/game'

function makeAction(
  state: GameState,
  playerId: string,
  payload: GameAction['payload'],
  idSuffix = Math.random().toString(36).slice(2),
): GameAction {
  return {
    actionId: `act_${idSuffix}`,
    playerId,
    gameId: state.gameId,
    expectedStateVersion: state.stateVersion,
    payload,
  }
}

function setupTwoPlayerGame(startingCash: 1000 | 1500 | 2000 = 1500) {
  return createNewGame({
    gameId: 'test_game_1',
    mode: 'local',
    players: [
      { id: 'p1', name: 'Alex', characterId: 'businessman', isAI: false },
      { id: 'p2', name: 'Maya', characterId: 'engineer', isAI: false },
    ],
    rules: { startingCash },
  })
}

describe('Core Monopoly Game Engine', () => {
  it('creates a 40-space board and initializes bank inventory', () => {
    expect(BOARD_SPACES).toHaveLength(40)
    const state = setupTwoPlayerGame()
    expect(state.bankHouses).toBe(32)
    expect(state.bankHotels).toBe(12)
    expect(state.players[0]!.cash).toBe(1500)
    expect(state.phase).toBe('AWAITING_ROLL')
  })

  it('moves player on dice roll and awards +$200 when passing GO', () => {
    let state = setupTwoPlayerGame()
    state.players[0]!.position = 37
    const r = applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [2, 4] }))
    expect(r.accepted).toBe(true)
    state = r.state
    expect(state.players[0]!.position).toBe(3) // 37 + 6 = 43 % 40 = 3 (Harbor Row)
    expect(state.players[0]!.cash).toBe(1700)
    expect(state.phase).toBe('PROPERTY_DECISION')
  })

  it('purchases unowned property and prevents buying owned property', () => {
    let state = setupTwoPlayerGame()
    state = applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [1, 2] })).state
    expect(state.players[0]!.position).toBe(3)
    const buyRes = applyAction(state, makeAction(state, 'p1', { type: 'BUY_PROPERTY', spaceId: 3 }))
    expect(buyRes.accepted).toBe(true)
    state = buyRes.state
    expect(state.properties[3]!.ownerId).toBe('p1')
    expect(state.players[0]!.cash).toBe(1440)
    expect(state.phase).toBe('MANAGEMENT')

    // Ending turn and landing on owned property cannot re-buy
    state = applyAction(state, makeAction(state, 'p1', { type: 'END_TURN' })).state
    state = applyAction(state, makeAction(state, 'p2', { type: 'ROLL_DICE', dice: [1, 2] })).state
    expect(state.players[1]!.cash).toBe(1496) // Paid $4 rent on Harbor Row
    const badBuy = applyAction(state, makeAction(state, 'p2', { type: 'BUY_PROPERTY', spaceId: 3 }))
    expect(badBuy.accepted).toBe(false)
  })

  it('starts an auction when property is declined and resolves highest bidder', () => {
    let state = setupTwoPlayerGame()
    state = applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [2, 4] })).state // space 6 Skyline Ave
    state = applyAction(state, makeAction(state, 'p1', { type: 'DECLINE_PROPERTY', spaceId: 6 })).state
    expect(state.phase).toBe('AUCTION')

    state = applyAction(state, makeAction(state, 'p2', { type: 'PLACE_BID', amount: 80 })).state
    state = applyAction(state, makeAction(state, 'p1', { type: 'PASS_AUCTION' })).state

    expect(state.phase).toBe('MANAGEMENT')
    expect(state.properties[6]!.ownerId).toBe('p2')
    expect(state.players[1]!.cash).toBe(1420)
  })

  it('handles double rolls and sends player to Jail on 3 consecutive doubles', () => {
    let state = setupTwoPlayerGame()
    // 1st double: 1+1 = 2 (Chest) -> ack -> still p1 AWAITING_ROLL
    state = applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [1, 1] })).state
    if (state.phase === 'CARD_REVEAL') {
      state = applyAction(state, makeAction(state, 'p1', { type: 'ACKNOWLEDGE_CARD' })).state
    }
    state.players[0]!.inJail = false
    state.players[0]!.consecutiveDoubles = 1
    state.players[0]!.position = 2
    state.phase = 'AWAITING_ROLL'
    state.canRollAgain = true

    // 2nd double: 2+2 = 4 -> position 6 (Skyline Ave), buy it -> still p1 AWAITING_ROLL
    state = applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [2, 2] })).state
    expect(state.canRollAgain).toBe(true)
    state = applyAction(state, makeAction(state, 'p1', { type: 'BUY_PROPERTY', spaceId: 6 })).state
    expect(state.phase).toBe('AWAITING_ROLL')

    // 3rd double: 3+3 -> immediately sent to Jail!
    state = applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [3, 3] })).state
    expect(state.players[0]!.inJail).toBe(true)
    expect(state.players[0]!.position).toBe(10)
    expect(state.canRollAgain).toBe(false)
    expect(state.phase).toBe('MANAGEMENT')
  })

  it('supports Jail bail, Get Out of Jail Free card, and 3rd failed roll forced bail', () => {
    let state = setupTwoPlayerGame()
    state.players[0]!.inJail = true
    state.players[0]!.position = 10
    state.phase = 'JAIL_DECISION'

    // Pay bail
    const bailRes = applyAction(state, makeAction(state, 'p1', { type: 'JAIL_PAY_BAIL' }))
    expect(bailRes.accepted).toBe(true)
    expect(bailRes.state.players[0]!.inJail).toBe(false)
    expect(bailRes.state.players[0]!.cash).toBe(1450)
    expect(bailRes.state.phase).toBe('AWAITING_ROLL')

    // Use card
    let state2 = setupTwoPlayerGame()
    state2.players[0]!.inJail = true
    state2.players[0]!.position = 10
    state2.players[0]!.jailFreeCards = 1
    state2.phase = 'JAIL_DECISION'
    state2 = applyAction(state2, makeAction(state2, 'p1', { type: 'JAIL_USE_CARD' })).state
    expect(state2.players[0]!.inJail).toBe(false)
    expect(state2.players[0]!.jailFreeCards).toBe(0)

    // 3rd failed roll forces $50 bail and moves player
    let state3 = setupTwoPlayerGame()
    state3.players[0]!.inJail = true
    state3.players[0]!.position = 10
    state3.players[0]!.jailTurns = 2
    state3.phase = 'JAIL_DECISION'
    state3 = applyAction(state3, makeAction(state3, 'p1', { type: 'JAIL_ROLL', dice: [2, 3] })).state
    expect(state3.players[0]!.inJail).toBe(false)
    expect(state3.players[0]!.cash).toBe(1450)
    expect(state3.players[0]!.position).toBe(15)
  })

  it('enforces monopoly detection, even-building rules, hotels, and rent calculation', () => {
    let state = setupTwoPlayerGame(2000)
    // Give p1 brown monopoly (1: Old Dock, 3: Harbor Row)
    state.properties[1]!.ownerId = 'p1'
    state.properties[3]!.ownerId = 'p1'

    // Unimproved monopoly doubles base rent ($2 -> $4, $4 -> $8)
    expect(calculateRent(state, 1, 7)).toBe(4)
    expect(calculateRent(state, 3, 7)).toBe(8)

    // Build 1st house on space 1
    state = applyAction(state, makeAction(state, 'p1', { type: 'BUILD_HOUSE', spaceId: 1 })).state
    expect(state.properties[1]!.houses).toBe(1)
    expect(state.bankHouses).toBe(31)
    expect(calculateRent(state, 1, 7)).toBe(10)

    // Even-building rule: cannot build 2nd house on space 1 while space 3 has 0 houses
    expect(canBuildHouseOnSpace(state, 'p1', 1).allowed).toBe(false)
    const uneven = applyAction(state, makeAction(state, 'p1', { type: 'BUILD_HOUSE', spaceId: 1 }))
    expect(uneven.accepted).toBe(false)

    // Build on space 3 -> allowed, then bring both to 4 houses and upgrade to Hotel
    for (let i = 0; i < 4; i++) {
      state = applyAction(state, makeAction(state, 'p1', { type: 'BUILD_HOUSE', spaceId: 3 })).state
      if (i < 3) {
        state = applyAction(state, makeAction(state, 'p1', { type: 'BUILD_HOUSE', spaceId: 1 })).state
      }
    }
    expect(state.properties[1]!.houses).toBe(4)
    expect(state.properties[3]!.houses).toBe(4)
    state = applyAction(state, makeAction(state, 'p1', { type: 'BUILD_HOUSE', spaceId: 1 })).state
    expect(state.properties[1]!.hasHotel).toBe(true)
    expect(state.properties[1]!.houses).toBe(0)
    expect(state.bankHotels).toBe(11)
    expect(calculateRent(state, 1, 7)).toBe(250)
  })

  it('handles mortgages, prevents rent on mortgaged tiles, and blocks building on mortgaged groups', () => {
    let state = setupTwoPlayerGame()
    state.properties[1]!.ownerId = 'p1'
    state.properties[3]!.ownerId = 'p1'

    state = applyAction(state, makeAction(state, 'p1', { type: 'MORTGAGE_PROPERTY', spaceId: 1 })).state
    expect(state.properties[1]!.mortgaged).toBe(true)
    expect(state.players[0]!.cash).toBe(1530)
    expect(calculateRent(state, 1, 7)).toBe(0)
    expect(canBuildHouseOnSpace(state, 'p1', 3).allowed).toBe(false)

    state = applyAction(state, makeAction(state, 'p1', { type: 'UNMORTGAGE_PROPERTY', spaceId: 1 })).state
    expect(state.properties[1]!.mortgaged).toBe(false)
    expect(state.players[0]!.cash).toBe(1530 - 33) // $30 + 10% = $33
  })

  it('validates and executes player-to-player trades', () => {
    let state = setupTwoPlayerGame()
    state.properties[6]!.ownerId = 'p1'
    state.properties[11]!.ownerId = 'p2'

    state = applyAction(
      state,
      makeAction(state, 'p1', {
        type: 'PROPOSE_TRADE',
        offer: {
          fromPlayerId: 'p1',
          toPlayerId: 'p2',
          offerCash: 100,
          offerPropertyIds: [6],
          offerJailCards: 0,
          requestCash: 0,
          requestPropertyIds: [11],
          requestJailCards: 0,
        },
      }),
    ).state

    expect(state.activeTrade).not.toBeNull()
    const tradeId = state.activeTrade!.id
    state = applyAction(
      state,
      makeAction(state, 'p2', { type: 'RESPOND_TRADE', tradeId, decision: 'accept' }),
    ).state

    expect(state.activeTrade).toBeNull()
    expect(state.properties[6]!.ownerId).toBe('p2')
    expect(state.properties[11]!.ownerId).toBe('p1')
    expect(state.players[0]!.cash).toBe(1400)
    expect(state.players[1]!.cash).toBe(1600)
  })

  it('prevents invalid actions (rolling twice, acting out of turn, ending turn with debt)', () => {
    let state = setupTwoPlayerGame()

    // p2 cannot roll during p1's turn
    expect(applyAction(state, makeAction(state, 'p2', { type: 'ROLL_DICE', dice: [1, 2] })).accepted).toBe(false)

    // p1 rolls non-double and moves to space 4 (City Tax -$200)
    state = applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [1, 3] })).state
    expect(state.phase).toBe('MANAGEMENT')

    // p1 cannot roll again in MANAGEMENT
    expect(applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [2, 3] })).accepted).toBe(false)

    // Unresolved debt blocks END_TURN
    state.players[0]!.cash = 50
    state.pendingDebt = { debtorId: 'p1', creditorId: 'bank', amount: 200, reason: 'Tax' }
    state.phase = 'DEBT_RESOLUTION'
    expect(applyAction(state, makeAction(state, 'p1', { type: 'END_TURN' })).accepted).toBe(false)
  })

  it('handles bankruptcy and detects victory for the last solvent player', () => {
    let state = setupTwoPlayerGame()
    state.properties[39]!.ownerId = 'p2'
    state.properties[37]!.ownerId = 'p2'
    state.properties[39]!.hasHotel = true
    state.players[0]!.cash = 100
    state.players[0]!.position = 37

    state = applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [1, 1] })).state // lands on Empire Tower ($2000 hotel rent!)
    expect(state.phase).toBe('DEBT_RESOLUTION')
    expect(state.pendingDebt?.amount).toBe(2000)

    state = applyAction(state, makeAction(state, 'p1', { type: 'DECLARE_BANKRUPTCY' })).state
    expect(state.players[0]!.bankrupt).toBe(true)
    expect(state.phase).toBe('GAME_OVER')
    expect(state.winnerId).toBe('p2')
  })

  it('calculates Railroad and Utility rents accurately and handles Free Parking Jackpot + Double GO', () => {
    let state = createNewGame({
      gameId: 'test_rules',
      mode: 'local',
      players: [
        { id: 'p1', name: 'Alex', characterId: 'businessman', isAI: false },
        { id: 'p2', name: 'Maya', characterId: 'engineer', isAI: false },
      ],
      rules: { freeParkingJackpot: true, doubleGoBonus: true },
    })

    // Railroad scaling: 1 -> 25, 2 -> 50, 3 -> 100, 4 -> 200
    state.properties[5]!.ownerId = 'p2'
    expect(calculateRent(state, 5, 7)).toBe(25)
    state.properties[15]!.ownerId = 'p2'
    expect(calculateRent(state, 5, 7)).toBe(50)
    state.properties[25]!.ownerId = 'p2'
    expect(calculateRent(state, 5, 7)).toBe(100)
    state.properties[35]!.ownerId = 'p2'
    expect(calculateRent(state, 5, 7)).toBe(200)

    // Utility scaling: 1 -> 4x dice, 2 -> 10x dice
    state.properties[12]!.ownerId = 'p2'
    expect(calculateRent(state, 12, 8)).toBe(32)
    state.properties[28]!.ownerId = 'p2'
    expect(calculateRent(state, 12, 8)).toBe(80)

    // City Tax ($200) fills Free Parking Pot, then landing on Free Parking (20) collects it
    state = applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [1, 3] })).state
    expect(state.freeParkingPot).toBe(200)
    state.players[0]!.position = 16
    state.phase = 'AWAITING_ROLL'
    state = applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [1, 3] })).state // lands on 20
    expect(state.freeParkingPot).toBe(0)
    expect(state.players[0]!.cash).toBe(1500) // -200 tax + 200 pot

    // Double GO bonus on exact landing on space 0
    state.players[0]!.position = 36
    state.phase = 'AWAITING_ROLL'
    state = applyAction(state, makeAction(state, 'p1', { type: 'ROLL_DICE', dice: [1, 3] })).state // lands on 0
    expect(state.players[0]!.cash).toBe(1900)
  })

  it('supports debt liquidation by mortgaging/selling houses, trade counteroffers, and duplicate/stale rejection', () => {
    let state = setupTwoPlayerGame()
    state.properties[6]!.ownerId = 'p1'
    state.properties[11]!.ownerId = 'p2'

    // Propose trade and counteroffer
    state = applyAction(
      state,
      makeAction(state, 'p1', {
        type: 'PROPOSE_TRADE',
        offer: {
          fromPlayerId: 'p1',
          toPlayerId: 'p2',
          offerCash: 20,
          offerPropertyIds: [6],
          offerJailCards: 0,
          requestCash: 0,
          requestPropertyIds: [11],
          requestJailCards: 0,
        },
      }),
    ).state

    const tradeId = state.activeTrade!.id
    state = applyAction(
      state,
      makeAction(state, 'p2', {
        type: 'RESPOND_TRADE',
        tradeId,
        decision: 'counter',
        counterOffer: {
          fromPlayerId: 'p2',
          toPlayerId: 'p1',
          offerCash: 0,
          offerPropertyIds: [11],
          offerJailCards: 0,
          requestCash: 50,
          requestPropertyIds: [6],
          requestJailCards: 0,
        },
      }),
    ).state

    expect(state.activeTrade?.fromPlayerId).toBe('p2')
    expect(state.activeTrade?.requestCash).toBe(50)
    state = applyAction(
      state,
      makeAction(state, 'p1', { type: 'RESPOND_TRADE', tradeId: state.activeTrade!.id, decision: 'accept' }),
    ).state
    expect(state.properties[11]!.ownerId).toBe('p1')
    expect(state.properties[6]!.ownerId).toBe('p2')

    // Debt resolution via mortgage
    state.players[0]!.cash = 10
    state.pendingDebt = { debtorId: 'p1', creditorId: 'bank', amount: 60, reason: 'Repair bill' }
    state.phase = 'DEBT_RESOLUTION'
    // Cannot pay debt yet
    expect(applyAction(state, makeAction(state, 'p1', { type: 'PAY_DEBT' })).accepted).toBe(false)
    // Mortgage property 11 (+70) -> cash becomes 80 -> Pay debt succeeds!
    state = applyAction(state, makeAction(state, 'p1', { type: 'MORTGAGE_PROPERTY', spaceId: 11 })).state
    expect(state.players[0]!.cash).toBe(80)
    const payAction = makeAction(state, 'p1', { type: 'PAY_DEBT' }, 'dup_check')
    state = applyAction(state, payAction).state
    expect(state.pendingDebt).toBeNull()
    expect(state.players[0]!.cash).toBe(20)

    // Duplicate actionId & stale stateVersion rejection
    expect(applyAction(state, payAction).accepted).toBe(false)
    const staleAction: GameAction = {
      actionId: 'stale_1',
      playerId: 'p1',
      gameId: state.gameId,
      expectedStateVersion: state.stateVersion - 1,
      payload: { type: 'END_TURN' },
    }
    expect(applyAction(state, staleAction).accepted).toBe(false)
  })

  it('plays a complete Quick Mode game to a valid victory conclusion', () => {
    let state = createNewGame({
      gameId: 'quick_finish',
      mode: 'solo',
      players: [
        { id: 'p1', name: 'BotA', characterId: 'businessman', isAI: true, aiDifficulty: 'hard' },
        { id: 'p2', name: 'BotB', characterId: 'investor', isAI: true, aiDifficulty: 'normal' },
      ],
      rules: { pace: 'quick' },
    })

    // Fast-forward round 25 to round 26 via normal END_TURN cycle
    state.round = 25
    state.currentPlayerIndex = 1
    state.phase = 'MANAGEMENT'
    state.players[0]!.cash = 1800
    state.players[1]!.cash = 1200
    state = applyAction(state, makeAction(state, 'p2', { type: 'END_TURN' })).state
    expect(state.phase).toBe('GAME_OVER')
    expect(state.winnerId).toBe('p1')
  })
})
