import * as THREE from 'three'
import { BOARD_WORLD_SIZE } from '~/rendering/boardCoordinates'

export class CameraController {
  public readonly camera: THREE.PerspectiveCamera
  private baseDistance = 33.8
  private shakeIntensity = 0
  private shakeTime = 0
  private cameraMode: 'isometric' | 'topdown' = 'isometric'
  private currentZOffset = 0.65
  private lookTarget = new THREE.Vector3(0, 0, 0)

  constructor() {
    // Field-of-view calibrated so BOARD_WORLD_SIZE fills [0, 1] square container edge-to-edge
    const fovDeg = 2 * THREE.MathUtils.radToDeg(Math.atan((BOARD_WORLD_SIZE / 2) / this.baseDistance))
    this.camera = new THREE.PerspectiveCamera(fovDeg, 1, 0.5, 100)
    this.camera.position.set(0, this.baseDistance, 0.001)
    this.camera.lookAt(this.lookTarget)
  }

  public setMode(mode: 'isometric' | 'topdown'): void {
    this.cameraMode = mode
  }

  public triggerShake(intensity = 0.25, duration = 0.3): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity)
    this.shakeTime = Math.max(this.shakeTime, duration)
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = aspect || 1
    this.camera.updateProjectionMatrix()
  }

  public update(dt: number): void {
    const targetZOffset = this.cameraMode === 'isometric' ? 0.65 : 0.001
    const smooth = 1 - Math.exp(-8 * Math.min(0.1, dt))
    this.currentZOffset += (targetZOffset - this.currentZOffset) * smooth

    let sx = 0
    let sy = 0
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt)
      sx = (Math.random() - 0.5) * this.shakeIntensity
      sy = (Math.random() - 0.5) * this.shakeIntensity
      if (this.shakeTime === 0) this.shakeIntensity = 0
    }

    this.camera.position.set(sx, this.baseDistance, this.currentZOffset + sy)
    this.camera.lookAt(0, 0, 0)
  }
}
