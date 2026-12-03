import { describe, expect, it } from 'vitest'
import { BOARD_SPACES } from '~/data/board'
import { CHARACTERS } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import { applyAction, createNewGame } from '~/engine/gameEngine'
import { addHumanToLobby, createInitialLobbyState } from '~/networking/roomManager'
import { validatePlayerName } from '~/networking/validation'
import { formatDH, formatSignedDH } from '~/utils/currency'

describe('First-Visit Name Validation, Duplicate Names & Trade Lifecycle', () => {
  it('validates player names strictly (2-20 chars, no whitespace-only or control chars)', () => {
    expect(validatePlayerName('').valid).toBe(false)
    expect(validatePlayerName('   ').valid).toBe(false)
    expect(validatePlayerName('A').valid).toBe(false)
    expect(validatePlayerName('123456789012345678901').valid).toBe(false)
    expect(validatePlayerName('Bad\nName').valid).toBe(false)
    expect(validatePlayerName('Bad\x00Name').valid).toBe(false)

    const ok = validatePlayerName('  Alexander   Great ')
    expect(ok.valid).toBe(true)
    expect(ok.sanitized).toBe('Alexander Great')
  })

  it('prevents duplicate player names case-insensitively inside the same multiplayer lobby', () => {
    const lobby = createInitialLobbyState({
      roomCode: 'T7K2M9',
      hostPeerId: 'empire-city-room-T7K2M9',
      hostPlayerId: 'host_unique_id',
      hostName: 'Alexander',
      hostCharacterId: 'businessman',
    })

    const dupLower = addHumanToLobby(lobby, {
      peerId: 'peer_dup',
      username: 'alexander',
    })
    expect(dupLower.ok).toBe(false)
    if (!dupLower.ok) {
      expect(dupLower.code).toBe('DUPLICATE_NAME')
    }

    const dupSpaces = addHumanToLobby(lobby, {
      peerId: 'peer_dup2',
      username: 'ALEXANDER',
    })
    expect(dupSpaces.ok).toBe(false)
    if (!dupSpaces.ok) {
      expect(dupSpaces.code).toBe('DUPLICATE_NAME')
    }

    const distinct = addHumanToLobby(lobby, {
      peerId: 'peer_ok',
      username: 'LadyScarlet',
    })
    expect(distinct.ok).toBe(true)
    if (distinct.ok) {
      expect(distinct.slot.playerId).not.toBe(distinct.slot.name)
    }
  })

  it('supports trade propose, counteroffer, accept, decline, cancel, and emits visual events across 8 players', () => {
    let state = createNewGame({
      mode: 'local',
      players: [
        { id: 'p1', name: 'Alexander', characterId: 'businessman', isAI: false },
        { id: 'p2', name: 'Scarlet', characterId: 'racer', isAI: false },
        { id: 'p3', name: 'Royal', characterId: 'royal', isAI: false },
        { id: 'p4', name: 'Chef', characterId: 'chef', isAI: false },
        { id: 'p5', name: 'Captain', characterId: 'captain', isAI: false },
        { id: 'p6', name: 'Magician', characterId: 'magician', isAI: false },
        { id: 'p7', name: 'Explorer', characterId: 'explorer', isAI: false },
        { id: 'p8', name: 'Astronaut', characterId: 'astronaut', isAI: false },
      ],
    })

    expect(state.players).toHaveLength(8)
    state.properties[1]!.ownerId = 'p1'
    state.properties[6]!.ownerId = 'p2'
    expect(CHARACTERS.businessman.colorHex).toBeTruthy()

    // 1. Propose trade from p1 to p2
    const propRes = applyAction(state, {
      actionId: 'trade-propose-1',
      playerId: 'p1',
      gameId: state.gameId,
      payload: {
        type: 'PROPOSE_TRADE',
        offer: {
          fromPlayerId: 'p1',
          toPlayerId: 'p2',
          offerCash: 100,
          offerPropertyIds: [1],
          offerJailCards: 0,
          requestCash: 0,
          requestPropertyIds: [6],
          requestJailCards: 0,
        },
      },
    })
    expect(propRes.accepted).toBe(true)
    state = propRes.state
    expect(state.activeTrade?.status).toBe('pending')
    expect(state.visualEvents.some((e) => e.type === 'TRADE_SENT')).toBe(true)

    // 2. p1 cancels pending trade -> cancelled cleanly
    const cancelRes = applyAction(state, {
      actionId: 'trade-cancel-1',
      playerId: 'p1',
      gameId: state.gameId,
      payload: { type: 'CANCEL_TRADE', tradeId: state.activeTrade!.id },
    })
    expect(cancelRes.accepted).toBe(true)
    state = cancelRes.state
    expect(state.activeTrade).toBeNull()
    expect(state.visualEvents.some((e) => e.type === 'TRADE_CANCELLED')).toBe(true)

    // 3. Re-propose, p2 sends Counteroffer back to p1, p1 accepts
    state = applyAction(state, {
      actionId: 'trade-propose-2',
      playerId: 'p1',
      gameId: state.gameId,
      payload: {
        type: 'PROPOSE_TRADE',
        offer: {
          fromPlayerId: 'p1',
          toPlayerId: 'p2',
          offerCash: 100,
          offerPropertyIds: [1],
          offerJailCards: 0,
          requestCash: 0,
          requestPropertyIds: [6],
          requestJailCards: 0,
        },
      },
    }).state

    const counterRes = applyAction(state, {
      actionId: 'trade-counter-1',
      playerId: 'p2',
      gameId: state.gameId,
      payload: {
        type: 'RESPOND_TRADE',
        tradeId: state.activeTrade!.id,
        decision: 'counter',
        counterOffer: {
          fromPlayerId: 'p2',
          toPlayerId: 'p1',
          offerCash: 0,
          offerPropertyIds: [6],
          offerJailCards: 0,
          requestCash: 150,
          requestPropertyIds: [1],
          requestJailCards: 0,
        },
      },
    })
    expect(counterRes.accepted).toBe(true)
    state = counterRes.state
    expect(state.activeTrade?.isCounter).toBe(true)
    expect(state.activeTrade?.toPlayerId).toBe('p1')

    const acceptRes = applyAction(state, {
      actionId: 'trade-accept-1',
      playerId: 'p1',
      gameId: state.gameId,
      payload: {
        type: 'RESPOND_TRADE',
        tradeId: state.activeTrade!.id,
        decision: 'accept',
      },
    })
    expect(acceptRes.accepted).toBe(true)
    state = acceptRes.state
    expect(state.properties[1]!.ownerId).toBe('p2')
    expect(state.properties[6]!.ownerId).toBe('p1')
    expect(state.players[0]!.cash).toBe(1350)
    expect(state.players[1]!.cash).toBe(1650)
    expect(state.visualEvents.some((e) => e.type === 'TRADE_ACCEPTED')).toBe(true)
  })

  it('uses Moroccan Darija Arabizi + DH currency with zero Arabic script and zero dollar signs', () => {
    expect(formatDH(200)).toBe('200 DH')
    expect(formatDH(1500)).toBe('1 500 DH')
    expect(formatSignedDH(500)).toBe('+500 DH')
    expect(formatSignedDH(-150)).toBe('-150 DH')
    expect(BOARD_SPACES[1]?.name).toBe('Jamaa Lfna')
    expect(BOARD_SPACES[39]?.name).toBe('Bouskoura')

    const serialized = JSON.stringify({ DARIJA, BOARD_SPACES, CHARACTERS })
    expect(serialized).not.toContain('$')
    expect(serialized).not.toMatch(/\bUSD\b/)
    expect(serialized).not.toMatch(/[\u0600-\u06FF]/)
  })
})
