import { BOARD_SPACES } from '~/data/board'

export const CORNER_WEIGHT = 1.35
export const SIDE_WEIGHT = 1.0
export const BOARD_WORLD_SIZE = CORNER_WEIGHT * 2 + SIDE_WEIGHT * 9 // 11.7
export const HALF_BOARD = BOARD_WORLD_SIZE / 2 // 5.85

export type BoardSide = 'bottom' | 'left' | 'top' | 'right'

export interface SpaceGridPos {
  col: number
  row: number
  side: BoardSide
}

export interface WorldPoint {
  x: number
  y: number
  z: number
}

/**
 * Deterministic non-overlapping offsets for up to 8 tokens on the same space.
 * Pairwise distances are >= 0.22 world units to keep all 8 GLB tokens clearly separated.
 */
export const EIGHT_TOKEN_OFFSETS: ReadonlyArray<{ x: number; z: number }> = [
  { x: -0.24, z: -0.22 },
  { x: 0.0, z: -0.24 },
  { x: 0.24, z: -0.22 },
  { x: -0.24, z: 0.02 },
  { x: 0.24, z: 0.02 },
  { x: -0.24, z: 0.24 },
  { x: 0.0, z: 0.24 },
  { x: 0.24, z: 0.24 },
]

export function getSpaceGridPosition(spaceId: number): SpaceGridPos {
  const id = ((spaceId % 40) + 40) % 40
  if (id <= 10) return { col: 11 - id, row: 11, side: 'bottom' }
  if (id <= 19) return { col: 1, row: 11 - (id - 10), side: 'left' }
  if (id <= 30) return { col: 1 + (id - 20), row: 1, side: 'top' }
  return { col: 11, row: 1 + (id - 30), side: 'right' }
}

function gridAxisToWorldCenter(index1To11: number): number {
  if (index1To11 <= 1) return -HALF_BOARD + CORNER_WEIGHT / 2 // -5.175
  if (index1To11 >= 11) return HALF_BOARD - CORNER_WEIGHT / 2 // +5.175
  return -HALF_BOARD + CORNER_WEIGHT + (index1To11 - 2 + 0.5) * SIDE_WEIGHT
}

export function getSpaceCenterWorld(spaceId: number): WorldPoint & { side: BoardSide } {
  const { col, row, side } = getSpaceGridPosition(spaceId)
  return {
    x: Number(gridAxisToWorldCenter(col).toFixed(4)),
    y: 0,
    z: Number(gridAxisToWorldCenter(row).toFixed(4)),
    side,
  }
}

export function getTokenSlotWorldPosition(
  spaceId: number,
  indexInTile: number,
  totalOnTile: number,
  inJail = false,
): WorldPoint {
  const center = getSpaceCenterWorld(spaceId)

  if (totalOnTile <= 1) {
    if (spaceId === 10 && inJail) {
      return { x: center.x + 0.16, y: 0, z: center.z - 0.16 }
    }
    if (spaceId === 10 && !inJail) {
      return { x: center.x - 0.28, y: 0, z: center.z + 0.28 }
    }
    return { x: center.x, y: 0, z: center.z }
  }

  let offset = { x: 0, z: 0 }
  if (totalOnTile === 2) {
    offset = indexInTile === 0 ? { x: -0.19, z: -0.1 } : { x: 0.19, z: 0.1 }
  } else if (totalOnTile <= 4) {
    const fourSlots = [
      { x: -0.2, z: -0.18 },
      { x: 0.2, z: -0.18 },
      { x: -0.2, z: 0.18 },
      { x: 0.2, z: 0.18 },
    ]
    offset = fourSlots[indexInTile % 4]!
  } else {
    offset = EIGHT_TOKEN_OFFSETS[indexInTile % EIGHT_TOKEN_OFFSETS.length]!
  }

  const isCorner = spaceId % 10 === 0
  if (spaceId === 10 && inJail) {
    return {
      x: center.x + 0.16 + offset.x * 0.58,
      y: 0,
      z: center.z - 0.16 + offset.z * 0.58,
    }
  }
  if (spaceId === 10 && !inJail) {
    // Line up along the Just Visiting sidewalk (left & bottom L strip)
    const visitingStrip = [
      { x: -0.38, z: -0.22 },
      { x: -0.38, z: 0.05 },
      { x: -0.38, z: 0.34 },
      { x: -0.14, z: 0.38 },
      { x: 0.14, z: 0.38 },
      { x: 0.38, z: 0.38 },
      { x: -0.24, z: 0.2 },
      { x: 0.02, z: 0.22 },
    ]
    const v = visitingStrip[indexInTile % visitingStrip.length]!
    return { x: center.x + v.x, y: 0, z: center.z + v.z }
  }

  const spreadScale = isCorner ? 1.15 : 0.92
  return {
    x: Number((center.x + offset.x * spreadScale).toFixed(4)),
    y: 0,
    z: Number((center.z + offset.z * spreadScale).toFixed(4)),
  }
}

export function getTokenFacingYaw(spaceId: number, direction: 'forward' | 'backward' = 'forward'): number {
  const { side } = getSpaceGridPosition(spaceId)
  // Forward clockwise movement around perimeter
  let yaw = 0
  if (side === 'bottom') yaw = -Math.PI / 2 // Right-to-left (-X)
  else if (side === 'left') yaw = Math.PI // Bottom-to-top (-Z)
  else if (side === 'top') yaw = Math.PI / 2 // Left-to-right (+X)
  else yaw = 0 // Top-to-bottom (+Z)

  if (direction === 'backward') {
    yaw += Math.PI
  }
  return yaw
}

export function getHousePlotWorldPosition(
  spaceId: number,
  houseIndex: number,
  isHotel: boolean,
): { x: number; y: number; z: number; rotationY: number } {
  const center = getSpaceCenterWorld(spaceId)
  const slotSpread = isHotel ? 0 : (houseIndex - 1.5) * 0.2

  if (center.side === 'bottom') {
    return { x: center.x + slotSpread, y: 0, z: center.z - 0.48, rotationY: 0 }
  }
  if (center.side === 'top') {
    return { x: center.x + slotSpread, y: 0, z: center.z + 0.48, rotationY: Math.PI }
  }
  if (center.side === 'left') {
    return { x: center.x + 0.48, y: 0, z: center.z + slotSpread, rotationY: Math.PI / 2 }
  }
  return { x: center.x - 0.48, y: 0, z: center.z + slotSpread, rotationY: -Math.PI / 2 }
}

export function getSpaceLabel(spaceId: number): string {
  return BOARD_SPACES[spaceId]?.name ?? `Space ${spaceId}`
}

export function supportsWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl')
    if (!gl) return false
    const ext = (gl as WebGLRenderingContext).getExtension?.('WEBGL_lose_context')
    ext?.loseContext?.()
    return true
  } catch {
    return false
  }
}
