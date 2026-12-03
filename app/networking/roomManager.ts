import { CHARACTERS, CHARACTER_LIST } from '~/data/characters'
import { DARIJA } from '~/data/i18n'
import { TOKEN_LIST } from '~/data/tokens'
import type { AIDifficulty, CharacterId, HouseRules, TokenId } from '~/types/game'
import type { LobbySlot, LobbyState } from '~/types/networking'
import { generateRoomCode, generateSecureId } from '~/utils/random'

export const HOST_PEER_PREFIX = 'empire-city-room-'
export const MAX_PLAYERS = 8

export function roomCodeToPeerId(roomCode: string): string {
  return `${HOST_PEER_PREFIX}${roomCode.toUpperCase()}`
}

export function createRoomIdentity(): { roomCode: string; hostPeerId: string } {
  const roomCode = generateRoomCode(6)
  return {
    roomCode,
    hostPeerId: roomCodeToPeerId(roomCode),
  }
}

export function createInitialLobbyState(params: {
  roomCode: string
  hostPeerId: string
  hostPlayerId: string
  hostName: string
  hostCharacterId: CharacterId
  hostTokenId?: TokenId
}): LobbyState {
  const now = Date.now()
  const hostToken = params.hostTokenId ?? CHARACTERS[params.hostCharacterId].defaultTokenId

  const slots: LobbySlot[] = Array.from({ length: MAX_PLAYERS }, (_, seatIndex) => {
    if (seatIndex === 0) {
      return {
        seatIndex: 0,
        playerId: params.hostPlayerId,
        peerId: params.hostPeerId,
        name: params.hostName,
        characterId: params.hostCharacterId,
        tokenId: hostToken,
        isHost: true,
        isAI: false,
        aiDifficulty: 'normal',
        ready: true,
        connected: true,
        lastSeenAt: now,
      }
    }
    return {
      seatIndex,
      playerId: null,
      peerId: null,
      name: '',
      characterId: null,
      tokenId: null,
      isHost: false,
      isAI: false,
      aiDifficulty: 'normal',
      ready: false,
      connected: false,
      reserved: false,
      lastSeenAt: 0,
    }
  })

  const rules: HouseRules = {
    startingCash: 1500,
    pace: 'classic',
    freeParkingJackpot: false,
    doubleGoBonus: false,
    auctionOnDecline: true,
  }

  return {
    roomCode: params.roomCode,
    hostPeerId: params.hostPeerId,
    hostPlayerId: params.hostPlayerId,
    maxPlayers: MAX_PLAYERS,
    aiDifficulty: 'normal',
    rules,
    slots,
    status: 'lobby',
  }
}

export function findAvailableCharacter(
  lobby: LobbyState,
  preferred?: CharacterId,
): CharacterId {
  const taken = new Set(
    lobby.slots
      .map((s) => s.characterId)
      .filter((c): c is CharacterId => Boolean(c)),
  )
  if (preferred && !taken.has(preferred)) {
    return preferred
  }
  const available = CHARACTER_LIST.find((c) => !taken.has(c.id))
  return available ? available.id : 'businessman'
}

export function findAvailableToken(
  lobby: LobbyState,
  preferred?: TokenId,
): TokenId {
  const taken = new Set(
    lobby.slots
      .map((s) => s.tokenId)
      .filter((t): t is TokenId => Boolean(t)),
  )
  if (preferred && !taken.has(preferred)) {
    return preferred
  }
  const available = TOKEN_LIST.find((t) => !taken.has(t.id))
  return available ? available.id : 'top_hat'
}

export function isNameTakenInLobby(lobby: LobbyState, candidateName: string, excludePlayerId?: string): boolean {
  const normalized = candidateName.trim().toLowerCase()
  if (!normalized) return false
  return lobby.slots.some(
    (s) =>
      s.playerId !== null &&
      s.playerId !== excludePlayerId &&
      s.name.trim().toLowerCase() === normalized,
  )
}

export function addHumanToLobby(
  lobby: LobbyState,
  params: {
    peerId: string
    username: string
    preferredCharacter?: CharacterId
    preferredToken?: TokenId
  },
):
  | { ok: true; slot: LobbySlot }
  | { ok: false; code: 'ROOM_FULL' | 'ALREADY_STARTED' | 'DUPLICATE_NAME'; reason: string } {
  if (lobby.status !== 'lobby') {
    return { ok: false, code: 'ALREADY_STARTED', reason: 'L3ba rah bdat deja.' }
  }

  if (isNameTakenInLobby(lobby, params.username)) {
    return {
      ok: false,
      code: 'DUPLICATE_NAME',
      reason: DARIJA.validation.duplicateName(params.username),
    }
  }

  const activeCount = lobby.slots.filter((s) => s.playerId !== null || s.reserved).length
  if (activeCount >= lobby.maxPlayers) {
    return { ok: false, code: 'ROOM_FULL', reason: DARIJA.multiplayer.roomFull }
  }

  const openSlot = lobby.slots.find(
    (s) => s.seatIndex < lobby.maxPlayers && s.playerId === null && !s.reserved,
  )
  if (!openSlot) {
    return { ok: false, code: 'ROOM_FULL', reason: DARIJA.multiplayer.roomFull }
  }

  const playerId = generateSecureId('p')
  const charId = findAvailableCharacter(lobby, params.preferredCharacter)
  const tokenId = findAvailableToken(
    lobby,
    params.preferredToken ?? CHARACTERS[charId].defaultTokenId,
  )
  openSlot.playerId = playerId
  openSlot.peerId = params.peerId
  openSlot.name = params.username
  openSlot.characterId = charId
  openSlot.tokenId = tokenId
  openSlot.isHost = false
  openSlot.isAI = false
  openSlot.ready = false
  openSlot.connected = true
  openSlot.lastSeenAt = Date.now()

  return { ok: true, slot: openSlot }
}

export function addAISlotToLobby(
  lobby: LobbyState,
  seatIndex: number,
  difficulty: AIDifficulty,
): boolean {
  const slot = lobby.slots[seatIndex]
  if (!slot || slot.playerId !== null || seatIndex >= lobby.maxPlayers) return false
  const charId = findAvailableCharacter(lobby)
  const tokenId = findAvailableToken(lobby, CHARACTERS[charId].defaultTokenId)
  const charNames: Record<CharacterId, string> = {
    businessman: 'Karim (Bot)',
    engineer: 'Youssef (Bot)',
    hacker: 'Amine (Bot)',
    investor: 'Salma (Bot)',
    explorer: 'Mehdi (Bot)',
    architect: 'Nadia (Bot)',
    racer: 'Oussama (Bot)',
    royal: 'Kenza (Bot)',
    captain: 'Tarik (Bot)',
    magician: 'Ziad (Bot)',
    chef: 'Rania (Bot)',
    astronaut: 'Sami (Bot)',
  }
  slot.playerId = generateSecureId('ai')
  slot.peerId = null
  const baseName = charNames[charId]
  slot.name = isNameTakenInLobby(lobby, baseName) ? `${baseName} #${seatIndex + 1}` : baseName
  slot.characterId = charId
  slot.tokenId = tokenId
  slot.isHost = false
  slot.isAI = true
  slot.aiDifficulty = difficulty
  slot.ready = true
  slot.connected = true
  slot.reserved = false
  slot.lastSeenAt = Date.now()
  return true
}

export function canStartLobbyMatch(lobby: LobbyState): { allowed: boolean; reason?: string } {
  const occupied = lobby.slots.filter((s) => s.playerId !== null)
  if (occupied.length < 2) {
    return { allowed: false, reason: 'Khass 3la l2a9al 2 l3aba (nas wla botat) bach tbda l3ba.' }
  }
  const unreadyHuman = occupied.find((s) => !s.isAI && !s.isHost && !s.ready)
  if (unreadyHuman) {
    return { allowed: false, reason: `Kantsenaw ${unreadyHuman.name} yclicki 3la Wajed.` }
  }
  return { allowed: true }
}
