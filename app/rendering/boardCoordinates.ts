import { BOARD_SPACES } from '~/data/board'

export const CORNER_WEIGHT = 1.35
export const SIDE_WEIGHT = 1.0
export const BOARD_WORLD_SIZE = CORNER_WEIGHT * 2 + SIDE_WEIGHT * 9 // 11.7
export const HALF_BOARD = BOARD_WORLD_SIZE / 2 // 5.85

/**
 * Logical 3D Y-plane separation so layers never z-fight or sink beneath board surfaces.
 */
export const BOARD_LAYER_Y = {
  SHADOW_FLOOR: 0.001,
  HIGHLIGHT_RING: 0.008,
  BUILDINGS: 0.015,
  TOKENS: 0.032,
  DICE_BASE: 0.03,
} as const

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
 * Deterministic 4x2 non-overlapping offsets inside each tile's dedicated outer token zone,
 * keeping all 8 pieces clear of the inner construction strip, labels, and neighboring tiles.
 */
export const EIGHT_TOKEN_OFFSETS: ReadonlyArray<{ across: number; outward: number }> = [
  { across: -0.28, outward: 0.02 },
  { across: -0.095, outward: 0.02 },
  { across: 0.095, outward: 0.02 },
  { across: 0.28, outward: 0.02 },
  { across: -0.28, outward: 0.34 },
  { across: -0.095, outward: 0.34 },
  { across: 0.095, outward: 0.34 },
  { across: 0.28, outward: 0.34 },
]

function localTileOffsetToWorld(
  side: BoardSide,
  across: number,
  outward: number,
): { dx: number; dz: number } {
  if (side === 'bottom') return { dx: across, dz: outward }
  if (side === 'top') return { dx: across, dz: -outward }
  if (side === 'left') return { dx: -outward, dz: across }
  return { dx: outward, dz: across }
}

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
  const isCorner = spaceId % 10 === 0
  const baseY = BOARD_LAYER_Y.TOKENS

  if (spaceId === 10 && inJail) {
    const jailSlots = [
      { dx: 0.1, dz: -0.22 },
      { dx: 0.34, dz: -0.22 },
      { dx: 0.1, dz: 0.02 },
      { dx: 0.34, dz: 0.02 },
      { dx: 0.06, dz: -0.1 },
      { dx: 0.38, dz: -0.1 },
      { dx: 0.22, dz: -0.28 },
      { dx: 0.22, dz: 0.08 },
    ]
    const slot = totalOnTile <= 1 ? { dx: 0.2, dz: -0.14 } : jailSlots[indexInTile % jailSlots.length]!
    return { x: Number((center.x + slot.dx).toFixed(4)), y: baseY, z: Number((center.z + slot.dz).toFixed(4)) }
  }

  if (spaceId === 10 && !inJail) {
    const visitingStrip = [
      { dx: -0.44, dz: -0.36 },
      { dx: -0.44, dz: -0.06 },
      { dx: -0.44, dz: 0.24 },
      { dx: -0.42, dz: 0.44 },
      { dx: -0.14, dz: 0.44 },
      { dx: 0.14, dz: 0.44 },
      { dx: 0.42, dz: 0.44 },
      { dx: -0.2, dz: 0.24 },
    ]
    const v = totalOnTile <= 1 ? { dx: -0.34, dz: 0.34 } : visitingStrip[indexInTile % visitingStrip.length]!
    return { x: Number((center.x + v.dx).toFixed(4)), y: baseY, z: Number((center.z + v.dz).toFixed(4)) }
  }

  if (isCorner) {
    if (totalOnTile <= 1) {
      return { x: center.x, y: baseY, z: center.z }
    }
    const cornerOffsets =
      totalOnTile <= 4
        ? [
            { dx: -0.28, dz: -0.22 },
            { dx: 0.28, dz: -0.22 },
            { dx: -0.28, dz: 0.26 },
            { dx: 0.28, dz: 0.26 },
          ]
        : [
            { dx: -0.42, dz: -0.28 },
            { dx: -0.14, dz: -0.28 },
            { dx: 0.14, dz: -0.28 },
            { dx: 0.42, dz: -0.28 },
            { dx: -0.42, dz: 0.26 },
            { dx: -0.14, dz: 0.26 },
            { dx: 0.14, dz: 0.26 },
            { dx: 0.42, dz: 0.26 },
          ]
    const c = cornerOffsets[indexInTile % cornerOffsets.length]!
    return {
      x: Number((center.x + c.dx).toFixed(4)),
      y: baseY,
      z: Number((center.z + c.dz).toFixed(4)),
    }
  }

  // Non-corner property tile: dedicated outer token zone away from inner construction strip (-0.53)
  let across = 0
  let outward = 0.16
  if (totalOnTile === 2) {
    across = indexInTile === 0 ? -0.18 : 0.18
    outward = 0.16
  } else if (totalOnTile <= 4 && totalOnTile > 1) {
    const fourSlots = [
      { across: -0.19, outward: 0.02 },
      { across: 0.19, outward: 0.02 },
      { across: -0.19, outward: 0.33 },
      { across: 0.19, outward: 0.33 },
    ]
    const s = fourSlots[indexInTile % 4]!
    across = s.across
    outward = s.outward
  } else if (totalOnTile >= 5) {
    const s = EIGHT_TOKEN_OFFSETS[indexInTile % EIGHT_TOKEN_OFFSETS.length]!
    across = s.across
    outward = s.outward
  }

  const { dx, dz } = localTileOffsetToWorld(center.side, across, outward)
  return {
    x: Number((center.x + dx).toFixed(4)),
    y: baseY,
    z: Number((center.z + dz).toFixed(4)),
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
  const slotSpread = isHotel ? 0 : (houseIndex - 1.5) * 0.23
  const { dx, dz } = localTileOffsetToWorld(center.side, slotSpread, -0.52)
  const yawBySide: Record<BoardSide, number> = { bottom: 0, top: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }

  return { x: center.x + dx, y: BOARD_LAYER_Y.BUILDINGS, z: center.z + dz, rotationY: yawBySide[center.side] }
}

export function getBuildingModelPath(isHotel: boolean): string {
  return isHotel ? '/models/buildings/hotel.glb' : '/models/buildings/house.glb'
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
