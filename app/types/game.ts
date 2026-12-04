export type GameMode = 'online' | 'solo' | 'local'
export type AIDifficulty = 'easy' | 'normal' | 'hard'
export type GamePace = 'classic' | 'quick'

export type CharacterId =
  | 'businessman'
  | 'engineer'
  | 'hacker'
  | 'investor'
  | 'explorer'
  | 'architect'
  | 'racer'
  | 'royal'
  | 'captain'
  | 'magician'
  | 'chef'
  | 'astronaut'

export type TokenId =
  | 'top_hat'
  | 'wrench'
  | 'robot'
  | 'bull'
  | 'compass'
  | 'skyscraper'
  | 'sports_car'
  | 'crown'
  | 'ship'
  | 'wand'
  | 'chef_hat'
  | 'rocket'

export type PropertyColor =
  | 'brown'
  | 'sky'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'indigo'

export type SpaceType =
  | 'go'
  | 'property'
  | 'railroad'
  | 'utility'
  | 'tax'
  | 'chance'
  | 'chest'
  | 'jail'
  | 'parking'
  | 'goto_jail'

export type TurnPhase =
  | 'WAITING_FOR_PLAYERS'
  | 'TURN_START'
  | 'AWAITING_ROLL'
  | 'ROLLING_DICE'
  | 'MOVING_PLAYER'
  | 'RESOLVING_TILE'
  | 'PROPERTY_DECISION'
  | 'AUCTION'
  | 'CARD_REVEAL'
  | 'PAYING_RENT'
  | 'DEBT_RESOLUTION'
  | 'JAIL_DECISION'
  | 'MANAGEMENT'
  | 'TURN_END'
  | 'GAME_OVER'

export type VisualEventType =
  | 'DICE_ROLLED'
  | 'PLAYER_MOVEMENT_STARTED'
  | 'PLAYER_STEP'
  | 'PLAYER_MOVEMENT_COMPLETED'
  | 'PASSED_GO'
  | 'PROPERTY_PURCHASED'
  | 'RENT_PAID'
  | 'PLAYER_ARRESTED'
  | 'PLAYER_SENT_TO_JAIL'
  | 'PLAYER_RELEASED_FROM_JAIL'
  | 'HOUSE_BUILT'
  | 'HOTEL_BUILT'
  | 'CARD_DRAWN'
  | 'TAX_PAID'
  | 'FREE_PARKING_STOP'
  | 'PLAYER_BANKRUPT'
  | 'GAME_WON'
  | 'TRADE_SENT'
  | 'TRADE_ACCEPTED'
  | 'TRADE_DECLINED'
  | 'TRADE_CANCELLED'

export interface VisualGameEvent {
  eventId: string
  stateVersion: number
  type: VisualEventType
  playerId: string
  targetPlayerId?: string
  spaceId?: number
  fromSpaceId?: number
  toSpaceId?: number
  path?: number[]
  reason?: string
  amount?: number
  dice?: [number, number]
  isDouble?: boolean
  cardDeck?: 'chance' | 'chest'
  cardTitle?: string
  cardTone?: 'reward' | 'penalty' | 'neutral'
  timestamp: number
}

export interface BoardSpace {
  id: number
  name: string
  shortName: string
  type: SpaceType
  colorGroup?: PropertyColor
  price?: number
  rents?: [number, number, number, number, number, number]
  houseCost?: number
  mortgageValue?: number
  taxAmount?: number
  description: string
  image?: string
}

export interface PropertyState {
  spaceId: number
  ownerId: string | null
  houses: number
  hasHotel: boolean
  mortgaged: boolean
}

export interface PlayerState {
  id: string
  name: string
  characterId: CharacterId
  tokenId: TokenId
  color: string
  isAI: boolean
  aiDifficulty?: AIDifficulty
  cash: number
  position: number
  inJail: boolean
  jailTurns: number
  jailFreeCards: number
  consecutiveDoubles: number
  bankrupt: boolean
  bankruptRound?: number
  connected: boolean
  seatIndex: number
}

export interface GameCard {
  id: string
  deck: 'chance' | 'chest'
  title: string
  description: string
  kind:
    | 'gain'
    | 'pay'
    | 'move'
    | 'move_nearest'
    | 'move_back'
    | 'jail'
    | 'jail_free'
    | 'repairs'
    | 'collect_all'
    | 'pay_all'
  amount?: number
  targetSpaceId?: number
  nearestType?: 'railroad' | 'utility'
  houseCost?: number
  hotelCost?: number
  tone: 'reward' | 'penalty' | 'neutral'
}

export interface AuctionState {
  spaceId: number
  currentBid: number
  highestBidderId: string | null
  activeBidderIds: string[]
  passedPlayerIds: string[]
  currentBidderIndex: number
  startedAt: number
  deadlineAt: number
}

export interface TradeOffer {
  id: string
  fromPlayerId: string
  toPlayerId: string
  offerCash: number
  offerPropertyIds: number[]
  offerJailCards: number
  requestCash: number
  requestPropertyIds: number[]
  requestJailCards: number
  isCounter?: boolean
  status: 'pending' | 'accepted' | 'declined' | 'countered' | 'cancelled'
}

export interface PendingDebt {
  debtorId: string
  creditorId: string | 'bank'
  amount: number
  reason: string
}

export interface HouseRules {
  startingCash: 1000 | 1500 | 2000
  pace: GamePace
  freeParkingJackpot: boolean
  doubleGoBonus: boolean
  auctionOnDecline: boolean
}

export interface GameLogEntry {
  id: string
  timestamp: number
  round: number
  actorId?: string
  icon: string
  tone: 'info' | 'gain' | 'loss' | 'alert' | 'build'
  text: string
}

export interface DiceResult {
  die1: number
  die2: number
  total: number
  isDouble: boolean
}

export interface GameState {
  version: 2
  gameId: string
  mode: GameMode
  phase: TurnPhase
  stateVersion: number
  round: number
  turnNumber: number
  currentPlayerIndex: number
  players: PlayerState[]
  properties: Record<number, PropertyState>
  bankHouses: number
  bankHotels: number
  freeParkingPot: number
  chanceDeck: string[]
  chestDeck: string[]
  activeCard: { card: GameCard; playerId: string } | null
  lastDice: DiceResult | null
  hasRolledThisTurn: boolean
  canRollAgain: boolean
  pendingDebt: PendingDebt | null
  auction: AuctionState | null
  activeTrade: TradeOffer | null
  winnerId: string | null
  startedAt: number
  endedAt: number | null
  rules: HouseRules
  logs: GameLogEntry[]
  visualEvents: VisualGameEvent[]
  processedActionIds: string[]
}

export type GameActionPayload =
  | { type: 'ROLL_DICE'; dice?: [number, number] }
  | { type: 'BUY_PROPERTY'; spaceId: number }
  | { type: 'DECLINE_PROPERTY'; spaceId: number }
  | { type: 'PLACE_BID'; amount: number }
  | { type: 'PASS_AUCTION' }
  | { type: 'RESOLVE_AUCTION_TIMEOUT' }
  | { type: 'ACKNOWLEDGE_CARD' }
  | { type: 'PAY_DEBT' }
  | { type: 'DECLARE_BANKRUPTCY' }
  | { type: 'JAIL_ROLL'; dice?: [number, number] }
  | { type: 'JAIL_PAY_BAIL' }
  | { type: 'JAIL_USE_CARD' }
  | { type: 'BUILD_HOUSE'; spaceId: number }
  | { type: 'SELL_HOUSE'; spaceId: number }
  | { type: 'MORTGAGE_PROPERTY'; spaceId: number }
  | { type: 'UNMORTGAGE_PROPERTY'; spaceId: number }
  | { type: 'PROPOSE_TRADE'; offer: Omit<TradeOffer, 'id' | 'status'> }
  | {
      type: 'RESPOND_TRADE'
      tradeId: string
      decision: 'accept' | 'decline' | 'counter'
      counterOffer?: Omit<TradeOffer, 'id' | 'status'>
    }
  | { type: 'CANCEL_TRADE'; tradeId: string }
  | { type: 'END_TURN' }

export interface GameAction {
  actionId: string
  playerId: string
  gameId: string
  expectedStateVersion?: number
  payload: GameActionPayload
}

export interface ActionValidationResult {
  valid: boolean
  reason?: string
}
