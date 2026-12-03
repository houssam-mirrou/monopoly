import { z } from 'zod'

export const CharacterIdSchema = z.enum([
  'businessman',
  'engineer',
  'hacker',
  'investor',
  'explorer',
  'architect',
  'racer',
  'royal',
  'captain',
  'magician',
  'chef',
  'astronaut',
])

export const TokenIdSchema = z.enum([
  'top_hat',
  'wrench',
  'robot',
  'bull',
  'compass',
  'skyscraper',
  'sports_car',
  'crown',
  'ship',
  'wand',
  'chef_hat',
  'rocket',
])

export const AIDifficultySchema = z.enum(['easy', 'normal', 'hard'])

export const HouseRulesSchema = z.object({
  startingCash: z.union([z.literal(1000), z.literal(1500), z.literal(2000)]),
  pace: z.enum(['classic', 'quick']),
  freeParkingJackpot: z.boolean(),
  doubleGoBonus: z.boolean(),
  auctionOnDecline: z.boolean(),
})

export const LobbySlotSchema = z.object({
  seatIndex: z.number().int().min(0).max(7),
  playerId: z.string().nullable(),
  peerId: z.string().nullable(),
  name: z.string().max(24),
  characterId: CharacterIdSchema.nullable(),
  tokenId: TokenIdSchema.nullable(),
  isHost: z.boolean(),
  isAI: z.boolean(),
  aiDifficulty: AIDifficultySchema,
  ready: z.boolean(),
  connected: z.boolean(),
  reserved: z.boolean().optional(),
  lastSeenAt: z.number(),
})

export const LobbyStateSchema = z.object({
  roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
  hostPeerId: z.string().min(1),
  hostPlayerId: z.string().min(1),
  maxPlayers: z.number().int().min(2).max(8),
  aiDifficulty: AIDifficultySchema,
  rules: HouseRulesSchema,
  slots: z.array(LobbySlotSchema).length(8),
  status: z.enum(['lobby', 'in_game', 'closed']),
})

export const TradeOfferInputSchema = z.object({
  fromPlayerId: z.string().min(1),
  toPlayerId: z.string().min(1),
  offerCash: z.number().int().min(0),
  offerPropertyIds: z.array(z.number().int().min(0).max(39)),
  offerJailCards: z.number().int().min(0).max(4),
  requestCash: z.number().int().min(0),
  requestPropertyIds: z.array(z.number().int().min(0).max(39)),
  requestJailCards: z.number().int().min(0).max(4),
  isCounter: z.boolean().optional(),
})

export const GameActionPayloadSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('ROLL_DICE'),
    dice: z.tuple([z.number().int().min(1).max(6), z.number().int().min(1).max(6)]).optional(),
  }),
  z.object({ type: z.literal('BUY_PROPERTY'), spaceId: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal('DECLINE_PROPERTY'), spaceId: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal('PLACE_BID'), amount: z.number().int().min(10).max(100000) }),
  z.object({ type: z.literal('PASS_AUCTION') }),
  z.object({ type: z.literal('RESOLVE_AUCTION_TIMEOUT') }),
  z.object({ type: z.literal('ACKNOWLEDGE_CARD') }),
  z.object({ type: z.literal('PAY_DEBT') }),
  z.object({ type: z.literal('DECLARE_BANKRUPTCY') }),
  z.object({
    type: z.literal('JAIL_ROLL'),
    dice: z.tuple([z.number().int().min(1).max(6), z.number().int().min(1).max(6)]).optional(),
  }),
  z.object({ type: z.literal('JAIL_PAY_BAIL') }),
  z.object({ type: z.literal('JAIL_USE_CARD') }),
  z.object({ type: z.literal('BUILD_HOUSE'), spaceId: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal('SELL_HOUSE'), spaceId: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal('MORTGAGE_PROPERTY'), spaceId: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal('UNMORTGAGE_PROPERTY'), spaceId: z.number().int().min(0).max(39) }),
  z.object({ type: z.literal('PROPOSE_TRADE'), offer: TradeOfferInputSchema }),
  z.object({
    type: z.literal('RESPOND_TRADE'),
    tradeId: z.string().min(1),
    decision: z.enum(['accept', 'decline', 'counter']),
    counterOffer: TradeOfferInputSchema.optional(),
  }),
  z.object({ type: z.literal('CANCEL_TRADE'), tradeId: z.string().min(1) }),
  z.object({ type: z.literal('END_TURN') }),
])

export const GameActionSchema = z.object({
  actionId: z.string().min(1).max(80),
  playerId: z.string().min(1).max(80),
  gameId: z.string().min(1).max(80),
  expectedStateVersion: z.number().int().nonnegative().optional(),
  payload: GameActionPayloadSchema,
})

export const GameStateSchema = z.object({
  version: z.literal(2),
  gameId: z.string().min(1),
  mode: z.enum(['online', 'solo', 'local']),
  phase: z.string(),
  stateVersion: z.number().int().min(1),
  round: z.number().int().min(1),
  turnNumber: z.number().int().min(1),
  currentPlayerIndex: z.number().int().min(0),
  players: z.array(z.any()).min(2).max(8),
  properties: z.record(z.string(), z.any()),
  bankHouses: z.number().int().min(0),
  bankHotels: z.number().int().min(0),
  freeParkingPot: z.number().int().min(0),
  chanceDeck: z.array(z.string()),
  chestDeck: z.array(z.string()),
  activeCard: z.any().nullable(),
  lastDice: z.any().nullable(),
  hasRolledThisTurn: z.boolean(),
  canRollAgain: z.boolean(),
  pendingDebt: z.any().nullable(),
  auction: z.any().nullable(),
  activeTrade: z.any().nullable(),
  winnerId: z.string().nullable(),
  startedAt: z.number(),
  endedAt: z.number().nullable(),
  rules: HouseRulesSchema,
  logs: z.array(z.any()),
  visualEvents: z.array(z.any()),
  processedActionIds: z.array(z.string()),
})

export const NetworkMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('JOIN_REQUEST'),
    roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
    username: z.string().min(1).max(20),
    preferredCharacter: CharacterIdSchema.optional(),
    preferredToken: TokenIdSchema.optional(),
    sessionId: z.string().min(4).max(80),
    lateJoinMode: z.enum(['play', 'spectate']).optional(),
  }),
  z.object({
    type: z.literal('JOIN_ACCEPTED'),
    playerId: z.string().min(1),
    reconnectToken: z.string().min(8),
    lobby: LobbyStateSchema,
  }),
  z.object({
    type: z.literal('JOIN_REJECTED'),
    reason: z.string().min(1).max(200),
    code: z.enum(['ROOM_FULL', 'INVALID_ROOM', 'ALREADY_STARTED', 'BAD_USERNAME', 'DUPLICATE_NAME', 'KICKED']),
  }),
  z.object({
    type: z.literal('PLAYER_JOINED'),
    slot: LobbySlotSchema,
  }),
  z.object({
    type: z.literal('PLAYER_LEFT'),
    playerId: z.string().min(1),
    reason: z.string().max(120).optional(),
  }),
  z.object({
    type: z.literal('PLAYER_READY'),
    playerId: z.string().min(1),
    ready: z.boolean(),
  }),
  z.object({
    type: z.literal('CHARACTER_SELECTED'),
    playerId: z.string().min(1),
    characterId: CharacterIdSchema,
  }),
  z.object({
    type: z.literal('TOKEN_SELECTED'),
    playerId: z.string().min(1),
    tokenId: TokenIdSchema,
  }),
  z.object({
    type: z.literal('LOBBY_UPDATED'),
    lobby: LobbyStateSchema,
  }),
  z.object({
    type: z.literal('GAME_STARTED'),
    state: GameStateSchema,
  }),
  z.object({
    type: z.literal('ACTION_REQUEST'),
    action: GameActionSchema,
  }),
  z.object({
    type: z.literal('ACTION_ACCEPTED'),
    actionId: z.string().min(1),
    stateVersion: z.number().int().min(1),
  }),
  z.object({
    type: z.literal('ACTION_REJECTED'),
    actionId: z.string().min(1),
    reason: z.string().min(1),
    currentStateVersion: z.number().int().min(1).optional(),
  }),
  z.object({
    type: z.literal('GAME_STATE_SYNC'),
    state: GameStateSchema,
  }),
  z.object({
    type: z.literal('GAME_EVENT'),
    eventId: z.string().min(1),
    eventType: z.enum(['info', 'warning', 'error', 'dice', 'purchase', 'rent', 'trade', 'jail', 'victory']),
    message: z.string().min(1).max(240),
    timestamp: z.number(),
  }),
  z.object({
    type: z.literal('TRADE_OFFER'),
    offer: TradeOfferInputSchema,
    actionId: z.string().min(1),
    gameId: z.string().min(1),
    expectedStateVersion: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('TRADE_RESPONSE'),
    tradeId: z.string().min(1),
    playerId: z.string().min(1),
    decision: z.enum(['accept', 'decline', 'counter']),
    counterOffer: TradeOfferInputSchema.optional(),
    actionId: z.string().min(1),
    gameId: z.string().min(1),
  }),
  z.object({
    type: z.literal('TRADE_CHAT'),
    id: z.string().min(1).max(80),
    fromPlayerId: z.string().min(1).max(80),
    toPlayerId: z.string().min(1).max(80),
    senderName: z.string().min(1).max(24),
    text: z.string().min(1).max(240),
    timestamp: z.number(),
  }),
  z.object({
    type: z.literal('LATE_JOIN_PENDING'),
    roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
    message: z.string().min(1).max(200),
  }),
  z.object({
    type: z.literal('SPECTATE_ACCEPTED'),
    playerId: z.string().min(1),
    lobby: LobbyStateSchema,
    state: GameStateSchema,
  }),
  z.object({
    type: z.literal('PING'),
    sentAt: z.number(),
  }),
  z.object({
    type: z.literal('PONG'),
    sentAt: z.number(),
    receivedAt: z.number(),
  }),
  z.object({
    type: z.literal('RECONNECT_REQUEST'),
    roomCode: z.string().regex(/^[A-Z0-9]{6}$/),
    playerId: z.string().min(1),
    reconnectToken: z.string().min(8),
  }),
  z.object({
    type: z.literal('RECONNECT_ACCEPTED'),
    playerId: z.string().min(1),
    lobby: LobbyStateSchema,
    state: GameStateSchema.nullable(),
  }),
  z.object({
    type: z.literal('GAME_OVER'),
    winnerId: z.string().nullable(),
    state: GameStateSchema,
  }),
])

export type NetworkMessage = z.infer<typeof NetworkMessageSchema>
