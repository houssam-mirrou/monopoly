import { BOARD_SPACES, COLOR_GROUP_META, RAILROAD_IDS, UTILITY_IDS } from '~/data/board'
import type { BoardSpace, GameState, PropertyColor, PropertyState } from '~/types/game'

export function getBoardSpace(spaceId: number): BoardSpace {
  const space = BOARD_SPACES[spaceId]
  if (!space) {
    throw new Error(`Invalid board space ID: ${spaceId}`)
  }
  return space
}

export function createInitialProperties(): Record<number, PropertyState> {
  const props: Record<number, PropertyState> = {}
  for (const space of BOARD_SPACES) {
    if (space.type === 'property' || space.type === 'railroad' || space.type === 'utility') {
      props[space.id] = {
        spaceId: space.id,
        ownerId: null,
        houses: 0,
        hasHotel: false,
        mortgaged: false,
      }
    }
  }
  return props
}

export function getGroupSpaceIds(colorGroup: PropertyColor): number[] {
  return COLOR_GROUP_META[colorGroup].spaceIds
}

export function playerOwnsColorGroup(state: GameState, playerId: string, colorGroup: PropertyColor): boolean {
  const ids = getGroupSpaceIds(colorGroup)
  return ids.every((id) => state.properties[id]?.ownerId === playerId)
}

export function getGroupBuildingLevel(prop: PropertyState): number {
  return prop.hasHotel ? 5 : prop.houses
}

export function groupHasAnyBuildings(state: GameState, colorGroup: PropertyColor): boolean {
  return getGroupSpaceIds(colorGroup).some((id) => {
    const p = state.properties[id]
    return p ? p.houses > 0 || p.hasHotel : false
  })
}

export function groupHasAnyMortgaged(state: GameState, colorGroup: PropertyColor): boolean {
  return getGroupSpaceIds(colorGroup).some((id) => state.properties[id]?.mortgaged === true)
}

export function canBuildHouseOnSpace(
  state: GameState,
  playerId: string,
  spaceId: number,
): { allowed: boolean; reason?: string; cost?: number; isHotelUpgrade?: boolean } {
  const space = BOARD_SPACES[spaceId]
  const prop = state.properties[spaceId]
  const player = state.players.find((p) => p.id === playerId)

  if (!space || !prop || !player) {
    return { allowed: false, reason: 'Invalid property or player.' }
  }
  if (space.type !== 'property' || !space.colorGroup || !space.houseCost) {
    return { allowed: false, reason: 'Buildings can only be placed on street properties.' }
  }
  if (prop.ownerId !== playerId) {
    return { allowed: false, reason: 'You do not own this property.' }
  }
  if (!playerOwnsColorGroup(state, playerId, space.colorGroup)) {
    return { allowed: false, reason: 'You must own the entire color group first.' }
  }
  if (groupHasAnyMortgaged(state, space.colorGroup)) {
    return { allowed: false, reason: 'Cannot build while any property in this group is mortgaged.' }
  }
  if (prop.hasHotel) {
    return { allowed: false, reason: 'This property already has a hotel.' }
  }

  const currentLevel = getGroupBuildingLevel(prop)
  const groupLevels = getGroupSpaceIds(space.colorGroup).map((id) =>
    getGroupBuildingLevel(state.properties[id]!),
  )
  const minLevel = Math.min(...groupLevels)
  if (currentLevel > minLevel) {
    return { allowed: false, reason: 'Houses must be built evenly across the color group.' }
  }

  const isHotelUpgrade = prop.houses === 4
  if (isHotelUpgrade) {
    if (state.bankHotels < 1) {
      return { allowed: false, reason: 'No hotels remaining in the bank.' }
    }
  } else if (state.bankHouses < 1) {
    return { allowed: false, reason: 'No houses remaining in the bank.' }
  }

  if (player.cash < space.houseCost) {
    return { allowed: false, reason: 'Insufficient cash to build.' }
  }

  return { allowed: true, cost: space.houseCost, isHotelUpgrade }
}

export function canSellHouseOnSpace(
  state: GameState,
  playerId: string,
  spaceId: number,
): { allowed: boolean; reason?: string; refund?: number; fromHotel?: boolean } {
  const space = BOARD_SPACES[spaceId]
  const prop = state.properties[spaceId]
  if (!space || !prop || space.type !== 'property' || !space.colorGroup || !space.houseCost) {
    return { allowed: false, reason: 'Invalid property.' }
  }
  if (prop.ownerId !== playerId) {
    return { allowed: false, reason: 'You do not own this property.' }
  }
  const currentLevel = getGroupBuildingLevel(prop)
  if (currentLevel <= 0) {
    return { allowed: false, reason: 'No buildings to sell on this property.' }
  }
  const groupLevels = getGroupSpaceIds(space.colorGroup).map((id) =>
    getGroupBuildingLevel(state.properties[id]!),
  )
  const maxLevel = Math.max(...groupLevels)
  if (currentLevel < maxLevel) {
    return { allowed: false, reason: 'Houses must be sold evenly across the color group.' }
  }
  if (prop.hasHotel && state.bankHouses < 4) {
    return { allowed: false, reason: 'Bank lacks 4 houses to downgrade this hotel.' }
  }

  return {
    allowed: true,
    refund: Math.floor(space.houseCost / 2),
    fromHotel: prop.hasHotel,
  }
}

export function canMortgageProperty(
  state: GameState,
  playerId: string,
  spaceId: number,
): { allowed: boolean; reason?: string; payout?: number } {
  const space = BOARD_SPACES[spaceId]
  const prop = state.properties[spaceId]
  if (!space || !prop || !space.mortgageValue) {
    return { allowed: false, reason: 'Property cannot be mortgaged.' }
  }
  if (prop.ownerId !== playerId) {
    return { allowed: false, reason: 'You do not own this property.' }
  }
  if (prop.mortgaged) {
    return { allowed: false, reason: 'Property is already mortgaged.' }
  }
  if (space.colorGroup && groupHasAnyBuildings(state, space.colorGroup)) {
    return { allowed: false, reason: 'Sell all buildings in this color group before mortgaging.' }
  }
  return { allowed: true, payout: space.mortgageValue }
}

export function canUnmortgageProperty(
  state: GameState,
  playerId: string,
  spaceId: number,
): { allowed: boolean; reason?: string; cost?: number } {
  const space = BOARD_SPACES[spaceId]
  const prop = state.properties[spaceId]
  const player = state.players.find((p) => p.id === playerId)
  if (!space || !prop || !player || !space.mortgageValue) {
    return { allowed: false, reason: 'Invalid property.' }
  }
  if (prop.ownerId !== playerId) {
    return { allowed: false, reason: 'You do not own this property.' }
  }
  if (!prop.mortgaged) {
    return { allowed: false, reason: 'Property is not mortgaged.' }
  }
  const cost = Math.ceil(space.mortgageValue * 1.1)
  if (player.cash < cost) {
    return { allowed: false, reason: `Need $${cost} to unmortgage.` }
  }
  return { allowed: true, cost }
}

export function calculateRent(
  state: GameState,
  spaceId: number,
  diceTotal: number,
  multiplier = 1,
): number {
  const space = BOARD_SPACES[spaceId]
  const prop = state.properties[spaceId]
  if (!space || !prop || !prop.ownerId || prop.mortgaged) {
    return 0
  }

  if (space.type === 'property' && space.rents && space.colorGroup) {
    if (prop.hasHotel) {
      return space.rents[5] * multiplier
    }
    if (prop.houses > 0) {
      return (space.rents[prop.houses] ?? space.rents[0]) * multiplier
    }
    const isMonopoly = playerOwnsColorGroup(state, prop.ownerId, space.colorGroup)
    return (isMonopoly ? space.rents[0] * 2 : space.rents[0]) * multiplier
  }

  if (space.type === 'railroad') {
    const ownedCount = RAILROAD_IDS.filter(
      (id) => state.properties[id]?.ownerId === prop.ownerId,
    ).length
    const baseRailRent = 25 * Math.pow(2, Math.max(0, ownedCount - 1))
    return baseRailRent * multiplier
  }

  if (space.type === 'utility') {
    const ownedCount = UTILITY_IDS.filter(
      (id) => state.properties[id]?.ownerId === prop.ownerId,
    ).length
    const factor = ownedCount >= 2 ? 10 : 4
    return diceTotal * factor * multiplier
  }

  return 0
}

export function findNearestSpaceOfType(fromPos: number, targetType: 'railroad' | 'utility'): number {
  const candidates = targetType === 'railroad' ? [...RAILROAD_IDS] : [...UTILITY_IDS]
  for (let offset = 1; offset <= 40; offset++) {
    const pos = (fromPos + offset) % 40
    if (candidates.includes(pos as never)) {
      return pos
    }
  }
  return candidates[0]!
}
