import type { AIDifficulty, CharacterId, HouseRules, TokenId } from '~/types/game'

export type PeerConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error'

export interface LobbySlot {
  seatIndex: number
  playerId: string | null
  peerId: string | null
  name: string
  characterId: CharacterId | null
  tokenId: TokenId | null
  isHost: boolean
  isAI: boolean
  aiDifficulty: AIDifficulty
  ready: boolean
  connected: boolean
  reserved?: boolean
  lastSeenAt: number
}

export interface TradeChatMessage {
  id: string
  fromPlayerId: string
  toPlayerId: string
  senderName: string
  text: string
  timestamp: number
}

export interface LateJoinRequestNotice {
  requestId: string
  peerId: string
  username: string
  requestedMode: 'play' | 'spectate'
  timestamp: number
}

export interface LobbyState {
  roomCode: string
  hostPeerId: string
  hostPlayerId: string
  maxPlayers: number
  aiDifficulty: AIDifficulty
  rules: HouseRules
  slots: LobbySlot[]
  status: 'lobby' | 'in_game' | 'closed'
}

export interface ReconnectCredentials {
  roomCode: string
  hostPeerId: string
  playerId: string
  reconnectToken: string
  username: string
  savedAt: number
}

export interface NetworkEvent {
  id: string
  type: 'info' | 'warning' | 'error' | 'dice' | 'purchase' | 'rent' | 'trade' | 'jail' | 'victory'
  message: string
  timestamp: number
}
