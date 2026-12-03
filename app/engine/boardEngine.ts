import { BOARD_SPACES, COLOR_GROUP_META, RAILROAD_IDS, UTILITY_IDS } from '~/data/board'
import { DARIJA } from '~/data/i18n'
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
    return { allowed: false, reason: DARIJA.constructionErrors.invalidPropertyOrPlayer }
  }
  if (space.type !== 'property' || !space.colorGroup || !space.houseCost) {
    return { allowed: false, reason: DARIJA.constructionErrors.streetsOnly }
  }
  if (prop.ownerId !== playerId) {
    return { allowed: false, reason: DARIJA.constructionErrors.notOwner }
  }
  if (!playerOwnsColorGroup(state, playerId, space.colorGroup)) {
    return { allowed: false, reason: DARIJA.constructionErrors.needFullColorGroup }
  }
  if (groupHasAnyMortgaged(state, space.colorGroup)) {
    return { allowed: false, reason: DARIJA.constructionErrors.mortgagedInGroup }
  }
  if (prop.hasHotel) {
    return { allowed: false, reason: DARIJA.constructionErrors.alreadyHasHotel }
  }

  const currentLevel = getGroupBuildingLevel(prop)
  const groupLevels = getGroupSpaceIds(space.colorGroup).map((id) =>
    getGroupBuildingLevel(state.properties[id]!),
  )
  const minLevel = Math.min(...groupLevels)
  if (currentLevel > minLevel) {
    return { allowed: false, reason: DARIJA.constructionErrors.buildEvenly }
  }

  const isHotelUpgrade = prop.houses === 4
  if (isHotelUpgrade) {
    if (state.bankHotels < 1) {
      return { allowed: false, reason: DARIJA.constructionErrors.bankOutOfHotels }
    }
  } else if (state.bankHouses < 1) {
    return { allowed: false, reason: DARIJA.constructionErrors.bankOutOfHouses }
  }

  if (player.cash < space.houseCost) {
    return { allowed: false, reason: DARIJA.constructionErrors.notEnoughMoney }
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
    return { allowed: false, reason: DARIJA.constructionErrors.invalidPropertyOrPlayer }
  }
  if (prop.ownerId !== playerId) {
    return { allowed: false, reason: DARIJA.constructionErrors.notOwner }
  }
  const currentLevel = getGroupBuildingLevel(prop)
  if (currentLevel <= 0) {
    return { allowed: false, reason: DARIJA.constructionErrors.noBuildingsToSell }
  }
  const groupLevels = getGroupSpaceIds(space.colorGroup).map((id) =>
    getGroupBuildingLevel(state.properties[id]!),
  )
  const maxLevel = Math.max(...groupLevels)
  if (currentLevel < maxLevel) {
    return { allowed: false, reason: DARIJA.constructionErrors.sellEvenly }
  }
  if (prop.hasHotel && state.bankHouses < 4) {
    return { allowed: false, reason: DARIJA.constructionErrors.bankLacksDowngradeHouses }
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
    return { allowed: false, reason: DARIJA.constructionErrors.cannotMortgage }
  }
  if (prop.ownerId !== playerId) {
    return { allowed: false, reason: DARIJA.constructionErrors.notOwner }
  }
  if (prop.mortgaged) {
    return { allowed: false, reason: DARIJA.constructionErrors.alreadyMortgaged }
  }
  if (space.colorGroup && groupHasAnyBuildings(state, space.colorGroup)) {
    return { allowed: false, reason: DARIJA.constructionErrors.sellBuildingsBeforeMortgage }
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
    return { allowed: false, reason: DARIJA.constructionErrors.invalidPropertyOrPlayer }
  }
  if (prop.ownerId !== playerId) {
    return { allowed: false, reason: DARIJA.constructionErrors.notOwner }
  }
  if (!prop.mortgaged) {
    return { allowed: false, reason: DARIJA.constructionErrors.notMortgaged }
  }
  const cost = Math.ceil(space.mortgageValue * 1.1)
  if (player.cash < cost) {
    return { allowed: false, reason: DARIJA.constructionErrors.cannotAffordUnmortgage(cost) }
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
