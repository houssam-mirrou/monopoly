import * as THREE from 'three'

export type DieValue = 1 | 2 | 3 | 4 | 5 | 6

/**
 * Face order matching Three.js BoxGeometry materials:
 * index 0: +X -> 3
 * index 1: -X -> 4
 * index 2: +Y -> 1
 * index 3: -Y -> 6
 * index 4: +Z -> 2
 * index 5: -Z -> 5
 */
export const DICE_FACE_NORMALS: Record<DieValue, THREE.Vector3> = {
  1: new THREE.Vector3(0, 1, 0),
  2: new THREE.Vector3(0, 0, 1),
  3: new THREE.Vector3(1, 0, 0),
  4: new THREE.Vector3(-1, 0, 0),
  5: new THREE.Vector3(0, 0, -1),
  6: new THREE.Vector3(0, -1, 0),
}

export function getDiceRotationEulerForValue(value: DieValue): THREE.Euler {
  switch (value) {
    case 1:
      return new THREE.Euler(0, 0, 0, 'XYZ')
    case 2:
      return new THREE.Euler(-Math.PI / 2, 0, 0, 'XYZ')
    case 3:
      return new THREE.Euler(0, 0, Math.PI / 2, 'XYZ')
    case 4:
      return new THREE.Euler(0, 0, -Math.PI / 2, 'XYZ')
    case 5:
      return new THREE.Euler(Math.PI / 2, 0, 0, 'XYZ')
    case 6:
      return new THREE.Euler(Math.PI, 0, 0, 'XYZ')
  }
}

/**
 * Returns the exact quaternion placing `value` strictly facing world +Y (top),
 * with optional flat table spin `yaw` around world +Y.
 */
export function getDiceQuaternionForValue(value: DieValue, yaw = 0): THREE.Quaternion {
  const qFace = new THREE.Quaternion().setFromEuler(getDiceRotationEulerForValue(value))
  if (yaw === 0) return qFace
  const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
  return qYaw.multiply(qFace)
}

/**
 * Pure diagnostic helper used in unit tests & verification:
 * given a die's quaternion, returns which face value (1..6) is pointing straight up (+Y).
 */
export function getTopFaceFromQuaternion(q: THREE.Quaternion): DieValue {
  let bestVal: DieValue = 1
  let bestDot = -Infinity
  const worldUp = new THREE.Vector3(0, 1, 0)
  for (const val of [1, 2, 3, 4, 5, 6] as DieValue[]) {
    const transformed = DICE_FACE_NORMALS[val].clone().applyQuaternion(q)
    const dot = transformed.dot(worldUp)
    if (dot > bestDot) {
      bestDot = dot
      bestVal = val
    }
  }
  return bestVal
}

function createDieFaceTexture(pips: DieValue): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!

  // Warm ivory background
  ctx.fillStyle = '#fff7e6'
  ctx.fillRect(0, 0, 128, 128)

  // Gold filigree inner border
  ctx.strokeStyle = '#d4a135'
  ctx.lineWidth = 6
  ctx.strokeRect(7, 7, 114, 114)

  const coords: Record<DieValue, Array<[number, number]>> = {
    1: [[64, 64]],
    2: [
      [36, 36],
      [92, 92],
    ],
    3: [
      [34, 34],
      [64, 64],
      [94, 94],
    ],
    4: [
      [36, 36],
      [92, 36],
      [36, 92],
      [92, 92],
    ],
    5: [
      [34, 34],
      [94, 34],
      [64, 64],
      [34, 94],
      [94, 94],
    ],
    6: [
      [36, 30],
      [92, 30],
      [36, 64],
      [92, 64],
      [36, 98],
      [92, 98],
    ],
  }

  ctx.fillStyle = pips === 1 ? '#dc2626' : '#111827'
  for (const [cx, cy] of coords[pips]) {
    ctx.beginPath()
    ctx.arc(cx, cy, pips === 1 ? 14 : 10.5, 0, Math.PI * 2)
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

export class DiceRenderer {
  public readonly group = new THREE.Group()
  public readonly die1: THREE.Mesh
  public readonly die2: THREE.Mesh
  private textures: THREE.Texture[] = []
  private sharedGeo: THREE.BoxGeometry
  private dieMaterials: THREE.MeshStandardMaterial[] = []
  private animActive = false
  private animElapsed = 0
  private animDuration = 0.85
  private startPos1 = new THREE.Vector3(-0.7, 0.25, 0.2)
  private startPos2 = new THREE.Vector3(0.7, 0.25, -0.2)
  private restPos1 = new THREE.Vector3(-0.62, 0.25, 1.55)
  private restPos2 = new THREE.Vector3(0.62, 0.25, 1.55)
  private targetQ1 = getDiceQuaternionForValue(1, -0.18)
  private targetQ2 = getDiceQuaternionForValue(1, 0.24)
  private startQ1 = new THREE.Quaternion()
  private startQ2 = new THREE.Quaternion()
  private spinAxis1 = new THREE.Vector3(1, 0.45, 0.85).normalize()
  private spinAxis2 = new THREE.Vector3(-0.9, 0.5, 0.95).normalize()
  private tmpBaseQ = new THREE.Quaternion()
  private tmpSpinQ = new THREE.Quaternion()
  private tmpMicroQ = new THREE.Quaternion()
  private microAxis = new THREE.Vector3(1, 0, 0)
  private onBounce?: () => void
  private renderEnabled = true
  private hasDice = false
  private bouncedOnce = false

  constructor(scene: THREE.Scene) {
    this.group.name = 'DiceGroup'
    this.sharedGeo = new THREE.BoxGeometry(0.48, 0.48, 0.48)

    // Strictly matching DICE_FACE_NORMALS order: +X(3), -X(4), +Y(1), -Y(6), +Z(2), -Z(5)
    const faceOrder: DieValue[] = [3, 4, 1, 6, 2, 5]
    this.dieMaterials = faceOrder.map((v) => {
      const tex = createDieFaceTexture(v)
      this.textures.push(tex)
      return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.28,
        metalness: 0.08,
      })
    })

    this.die1 = new THREE.Mesh(this.sharedGeo, this.dieMaterials)
    this.die1.castShadow = true
    this.die1.receiveShadow = true
    this.die1.renderOrder = 4
    this.die1.position.copy(this.restPos1)
    this.die1.quaternion.copy(this.targetQ1)

    this.die2 = new THREE.Mesh(this.sharedGeo, this.dieMaterials)
    this.die2.castShadow = true
    this.die2.receiveShadow = true
    this.die2.renderOrder = 4
    this.die2.position.copy(this.restPos2)
    this.die2.quaternion.copy(this.targetQ2)

    this.group.add(this.die1, this.die2)
    this.group.visible = false
    scene.add(this.group)
  }

  public setRenderEnabled(enabled: boolean): void {
    this.renderEnabled = enabled
    this.group.visible = enabled && this.hasDice
  }

  public clearDice(): void {
    this.hasDice = false
    this.animActive = false
    this.onBounce = undefined
    this.group.visible = false
  }

  public setDiceInstant(v1: DieValue, v2: DieValue): void {
    this.hasDice = true
    this.group.visible = this.renderEnabled
    this.animActive = false
    this.onBounce = undefined
    this.targetQ1 = getDiceQuaternionForValue(v1, -0.18)
    this.targetQ2 = getDiceQuaternionForValue(v2, 0.22)
    this.die1.position.copy(this.restPos1)
    this.die2.position.copy(this.restPos2)
    this.die1.quaternion.copy(this.targetQ1)
    this.die2.quaternion.copy(this.targetQ2)
  }

  public triggerRoll(
    v1: DieValue,
    v2: DieValue,
    durationSec: number,
    onBounce?: () => void,
  ): void {
    this.hasDice = true
    this.group.visible = this.renderEnabled
    this.animActive = true
    this.animElapsed = 0
    this.animDuration = Math.max(0.15, durationSec)
    this.bouncedOnce = false
    this.onBounce = onBounce

    this.startPos1.set(-1.18, 0.36, 1.88)
    this.startPos2.set(1.18, 0.36, 1.32)
    this.startQ1.copy(this.die1.quaternion)
    this.startQ2.copy(this.die2.quaternion)

    const yaw1 = v1 % 3 === 0 ? -0.22 : 0.16
    const yaw2 = v2 % 2 === 0 ? 0.28 : -0.14
    this.targetQ1 = getDiceQuaternionForValue(v1, yaw1)
    this.targetQ2 = getDiceQuaternionForValue(v2, yaw2)

    this.spinAxis1.set(0.85 + v1 * 0.08, 0.4, 0.72).normalize()
    this.spinAxis2.set(-0.78, 0.45 + v2 * 0.06, 0.88).normalize()
  }

  public update(dt: number): boolean {
    if (!this.animActive) return false

    this.animElapsed += dt
    const t = Math.min(1, this.animElapsed / this.animDuration)

    // Two crisp, realistic damped table hops then clean rest before t=1
    const bounceHeight =
      t < 0.54
        ? Math.sin((t / 0.54) * Math.PI) * 0.68
        : t < 0.80
          ? Math.sin(((t - 0.54) / 0.26) * Math.PI) * 0.18
          : 0

    if (!this.bouncedOnce && t >= 0.54) {
      this.bouncedOnce = true
      this.onBounce?.()
    }

    const easePos = 1 - Math.pow(1 - Math.min(1, t / 0.82), 2.8)
    this.die1.position.lerpVectors(this.startPos1, this.restPos1, easePos)
    this.die2.position.lerpVectors(this.startPos2, this.restPos2, easePos)
    this.die1.position.y = 0.25 + bounceHeight
    this.die2.position.y = 0.25 + bounceHeight * 0.92

    // Pure quaternion interpolation + 2 full smooth decelerating revolutions (4*PI -> 0 mod 2PI)
    const orientP = Math.min(1, t / 0.84)
    const orientEase = 1 - Math.pow(1 - orientP, 2.6)
    const totalTumble = Math.PI * 4

    this.tmpBaseQ.slerpQuaternions(this.startQ1, this.targetQ1, orientEase)
    this.tmpSpinQ.setFromAxisAngle(this.spinAxis1, totalTumble * (1 - orientEase))
    this.die1.quaternion.copy(this.tmpBaseQ).multiply(this.tmpSpinQ)

    this.tmpBaseQ.slerpQuaternions(this.startQ2, this.targetQ2, orientEase)
    this.tmpSpinQ.setFromAxisAngle(this.spinAxis2, totalTumble * (1 - orientEase))
    this.die2.quaternion.copy(this.tmpBaseQ).multiply(this.tmpSpinQ)

    // Subtle cushioned table wobble after second touch before flat rest
    if (t >= 0.80 && t < 1) {
      const rock = ((t - 0.80) / 0.20)
      const rockAngle = Math.sin(rock * Math.PI * 2) * 0.035 * (1 - rock)
      this.tmpMicroQ.setFromAxisAngle(this.microAxis, rockAngle)
      this.die1.quaternion.multiply(this.tmpMicroQ)
      this.die2.quaternion.multiply(this.tmpMicroQ)
    }

    if (t >= 1) {
      this.animActive = false
      this.die1.position.copy(this.restPos1)
      this.die2.position.copy(this.restPos2)
      this.die1.quaternion.copy(this.targetQ1)
      this.die2.quaternion.copy(this.targetQ2)
      return true
    }

    return false
  }

  public dispose(): void {
    this.sharedGeo.dispose()
    for (const m of this.dieMaterials) m.dispose()
    for (const tex of this.textures) tex.dispose()
    this.group.parent?.remove(this.group)
  }
}
