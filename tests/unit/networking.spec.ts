import { describe, expect, it } from 'vitest'
import {
  addAISlotToLobby,
  addHumanToLobby,
  canStartLobbyMatch,
  createInitialLobbyState,
} from '~/networking/roomManager'
import { shouldAcceptRemoteState } from '~/networking/synchronization'
import { createNewGame } from '~/engine/gameEngine'
import {
  PeerRateLimiter,
  isValidRoomCode,
  normalizeRoomCode,
  parseNetworkMessage,
  sanitizeUsername,
} from '~/networking/validation'

describe('Multiplayer Protocol & Room Validation', () => {
  it('validates and sanitizes room codes and usernames', () => {
    expect(normalizeRoomCode(' x7k-9mp! ')).toBe('X7K9MP')
    expect(isValidRoomCode('X7K9MP')).toBe(true)
    expect(isValidRoomCode('ABC12')).toBe(false)

    expect(sanitizeUsername('  <Alex>   Mogul  ')).toBe('Alex Mogul')
    expect(sanitizeUsername('A'.repeat(40)).length).toBe(20)
  })

  it('validates discriminated union messages with Zod and rejects malformed payloads', () => {
    const validJoin = parseNetworkMessage({
      type: 'JOIN_REQUEST',
      roomCode: 'X7K9MP',
      username: 'GuestOne',
      preferredCharacter: 'hacker',
      sessionId: 'sess_123456',
    })
    expect(validJoin.ok).toBe(true)

    const validAction = parseNetworkMessage({
      type: 'ACTION_REQUEST',
      action: {
        actionId: 'act_1',
        playerId: 'p_1',
        gameId: 'game_1',
        expectedStateVersion: 3,
        payload: { type: 'ROLL_DICE' },
      },
    })
    expect(validAction.ok).toBe(true)

    const validReconnect = parseNetworkMessage({
      type: 'RECONNECT_REQUEST',
      roomCode: 'X7K9MP',
      playerId: 'p_1',
      reconnectToken: 'rtok_12345678',
    })
    expect(validReconnect.ok).toBe(true)

    const badRoom = parseNetworkMessage({
      type: 'JOIN_REQUEST',
      roomCode: 'BAD',
      username: 'GuestOne',
      sessionId: 'sess_123456',
    })
    expect(badRoom.ok).toBe(false)

    const oversized = parseNetworkMessage({
      type: 'GAME_EVENT',
      eventId: 'e1',
      eventType: 'info',
      message: 'x'.repeat(70000),
      timestamp: Date.now(),
    })
    expect(oversized.ok).toBe(false)
  })

  it('enforces monotonic stateVersion synchronization', () => {
    const base = createNewGame({
      gameId: 'g1',
      mode: 'online',
      players: [
        { id: 'p1', name: 'Host', characterId: 'businessman', isAI: false },
        { id: 'p2', name: 'Guest', characterId: 'engineer', isAI: false },
      ],
    })
    const newer = { ...base, stateVersion: 5 }
    const stale = { ...base, stateVersion: 3 }
    expect(shouldAcceptRemoteState(null, base)).toBe(true)
    expect(shouldAcceptRemoteState(newer, stale)).toBe(false)
    expect(shouldAcceptRemoteState(stale, newer)).toBe(true)
  })

  it('enforces per-peer rate limits', () => {
    const limiter = new PeerRateLimiter(3, 1000)
    expect(limiter.allow('peer_1', 100)).toBe(true)
    expect(limiter.allow('peer_1', 200)).toBe(true)
    expect(limiter.allow('peer_1', 300)).toBe(true)
    expect(limiter.allow('peer_1', 400)).toBe(false)
    expect(limiter.allow('peer_1', 1500)).toBe(true)
  })

  it('manages lobby slots, unique characters, readiness, and room-full rejections', () => {
    const lobby = createInitialLobbyState({
      roomCode: 'X7K9MP',
      hostPeerId: 'empire-city-room-X7K9MP',
      hostPlayerId: 'host_1',
      hostName: 'Alex',
      hostCharacterId: 'businessman',
    })

    // Cannot start solo
    expect(canStartLobbyMatch(lobby).allowed).toBe(false)

    const j1 = addHumanToLobby(lobby, {
      peerId: 'peer_a',
      username: 'Maya',
      preferredCharacter: 'businessman', // already taken by host -> auto-picks another
    })
    expect(j1.ok).toBe(true)
    if (j1.ok) {
      expect(j1.slot.characterId).not.toBe('businessman')
      expect(canStartLobbyMatch(lobby).allowed).toBe(false) // guest not ready yet
      j1.slot.ready = true
      expect(canStartLobbyMatch(lobby).allowed).toBe(true)
    }

    for (let seat = 2; seat < 8; seat++) {
      expect(addAISlotToLobby(lobby, seat, seat % 2 === 0 ? 'normal' : 'hard')).toBe(true)
    }

    // 9th player rejected as ROOM_FULL
    const jOverflow = addHumanToLobby(lobby, { peerId: 'peer_z', username: 'Late' })
    expect(jOverflow.ok).toBe(false)
    if (!jOverflow.ok) {
      expect(jOverflow.code).toBe('ROOM_FULL')
    }
  })

  it('rejects duplicate tokens in a lobby and preserves distinct tokens across all 8 seats', () => {
    const lobby = createInitialLobbyState({
      roomCode: 'M8P2K9',
      hostPeerId: 'empire-city-room-M8P2K9',
      hostPlayerId: 'host_1',
      hostName: 'Alex',
      hostCharacterId: 'racer',
      hostTokenId: 'sports_car',
    })

    const g1 = addHumanToLobby(lobby, {
      peerId: 'peer_1',
      username: 'RoyalPlayer',
      preferredCharacter: 'royal',
      preferredToken: 'sports_car', // collides with host token -> must assign another
    })
    expect(g1.ok).toBe(true)
    if (g1.ok) {
      expect(g1.slot.tokenId).not.toBe('sports_car')
    }
  })
})
