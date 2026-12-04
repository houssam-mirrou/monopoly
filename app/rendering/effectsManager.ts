import * as THREE from 'three'
import type { GameState } from '~/types/game'
import {
  BOARD_LAYER_Y,
  getBuildingModelPath,
  getHousePlotWorldPosition,
  getSpaceCenterWorld,
} from '~/rendering/boardCoordinates'
import { modelLoader, ModelLoaderRegistry } from '~/rendering/modelLoader'

export const POLICE_PICKUP_SCALE = 0.62
export const POLICE_PICKUP_FLOOR = 0.04

interface ParticleItem {
  mesh: THREE.Mesh
  vel: THREE.Vector3
  life: number
  maxLife: number
  active: boolean
}

interface AnimatingBuilding {
  obj: THREE.Object3D
  targetScale: number
  targetY: number
  elapsed: number
  duration: number
}

export class EffectsManager {
  public readonly group = new THREE.Group()
  private buildingsGroup = new THREE.Group()
  private buildingEntries = new Map<string, THREE.Object3D>()
  private animatingBuildings: AnimatingBuilding[] = []
  private tileHighlightRing: THREE.Mesh
  private policeCruiser: THREE.Group | null = null
  private policeOfficer: THREE.Group | null = null
  private policeActive = false
  private policeElapsed = 0
  private policeLightRed: THREE.Object3D | null = null
  private policeLightBlue: THREE.Object3D | null = null
  private policeSpotLight: THREE.PointLight

  private particles: ParticleItem[] = []
  private particleGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09)
  private particlesEnabled = true
  private ambientEnabled = true
  private ambientBeads: THREE.Mesh[] = []

  private buildingSyncSignature = ''
  private hasSyncedBuildingsOnce = false
  private disposed = false

  constructor(private readonly scene: THREE.Scene) {
    this.group.name = 'EffectsGroup'
    this.buildingsGroup.name = 'BuildingsGroup'
    this.buildingsGroup.renderOrder = 2
    this.group.add(this.buildingsGroup)

    // Tile step highlight ring
    const ringGeo = new THREE.RingGeometry(0.36, 0.48, 32)
    ringGeo.rotateX(-Math.PI / 2)
    this.tileHighlightRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: '#f5c451',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      }),
    )
    this.tileHighlightRing.position.y = BOARD_LAYER_Y.HIGHLIGHT_RING
    this.tileHighlightRing.renderOrder = 1
    this.group.add(this.tileHighlightRing)

    this.policeSpotLight = new THREE.PointLight('#3b82f6', 0, 5.5)
    this.policeSpotLight.position.set(0, 1.2, 0)
    this.group.add(this.policeSpotLight)

    // Pre-allocate bounded particle pool (80 objects)
    for (let i = 0; i < 80; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#f5c451', transparent: true, opacity: 1 })
      const mesh = new THREE.Mesh(this.particleGeo, mat)
      mesh.visible = false
      this.group.add(mesh)
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        active: false,
      })
    }

    // Subtle floating city skyline firefly lights around inner skyline plaza
    const beadGeo = new THREE.SphereGeometry(0.055, 8, 8)
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#f5c451' : '#38bdf8',
        transparent: true,
        opacity: 0.55,
      })
      const bead = new THREE.Mesh(beadGeo, mat)
      const angle = (i / 10) * Math.PI * 2
      bead.position.set(Math.cos(angle) * 2.5, 0.45 + (i % 3) * 0.25, Math.sin(angle) * 2.5)
      this.group.add(bead)
      this.ambientBeads.push(bead)
    }

    scene.add(this.group)
    this.preloadPoliceModels()
    modelLoader.preloadAll([getBuildingModelPath(false), getBuildingModelPath(true)])
  }

  private preloadPoliceModels(): void {
    modelLoader
      .loadModel('/models/npcs/police_cruiser.glb')
      .then((m) => {
        if (this.disposed) {
          ModelLoaderRegistry.disposeObject(m)
          return
        }
        m.scale.setScalar(POLICE_PICKUP_SCALE)
        m.visible = false
        this.policeCruiser = m
        this.policeLightRed = m.getObjectByName('light_red') ?? null
        this.policeLightBlue = m.getObjectByName('light_blue') ?? null
        this.group.add(m)
      })
      .catch(() => {})

    modelLoader
      .loadModel('/models/npcs/police_officer.glb')
      .then((m) => {
        if (this.disposed) {
          ModelLoaderRegistry.disposeObject(m)
          return
        }
        m.scale.setScalar(0.34)
        m.visible = false
        this.policeOfficer = m
        this.group.add(m)
      })
      .catch(() => {})
  }

  public setOptions(particlesEnabled: boolean, ambientCityEnabled: boolean): void {
    this.particlesEnabled = particlesEnabled
    this.ambientEnabled = ambientCityEnabled
    for (const b of this.ambientBeads) {
      b.visible = ambientCityEnabled
    }
  }

  public syncBuildingsFromState(state: GameState, animate = true): void {
    if (!animate) {
      for (const b of this.animatingBuildings) {
        b.obj.scale.setScalar(b.targetScale)
        b.obj.position.y = b.targetY
      }
      this.animatingBuildings = []
    }
    // Build compact deterministic signature to avoid rebuilding unchanged models
    const parts: string[] = []
    for (let id = 0; id < 40; id++) {
      const p = state.properties[id]
      if (!p) continue
      if (p.hasHotel) parts.push(`${id}:H`)
      else if (p.houses > 0) parts.push(`${id}:${p.houses}`)
    }
    const sig = parts.join('|')
    const isInitialSync = !this.hasSyncedBuildingsOnce
    this.hasSyncedBuildingsOnce = true
    if (sig === this.buildingSyncSignature) return
    this.buildingSyncSignature = sig

    // Compute desired building keys
    const desiredKeys = new Set<string>()
    for (let id = 0; id < 40; id++) {
      const p = state.properties[id]
      if (!p) continue
      if (p.hasHotel) {
        const key = `${id}:hotel:0`
        desiredKeys.add(key)
        if (!this.buildingEntries.has(key)) {
          this.spawnBuildingMesh(key, id, 0, true, animate && !isInitialSync)
        }
      } else {
        for (let h = 0; h < p.houses; h++) {
          const key = `${id}:house:${h}`
          desiredKeys.add(key)
          if (!this.buildingEntries.has(key)) {
            this.spawnBuildingMesh(key, id, h, false, animate && !isInitialSync)
          }
        }
      }
    }

    for (const [key, obj] of this.buildingEntries.entries()) {
      if (!desiredKeys.has(key)) {
        this.animatingBuildings = this.animatingBuildings.filter((b) => b.obj !== obj)
        this.buildingsGroup.remove(obj)
        ModelLoaderRegistry.disposeObject(obj)
        this.buildingEntries.delete(key)
      }
    }
  }

  private spawnBuildingMesh(
    key: string,
    spaceId: number,
    idx: number,
    isHotel: boolean,
    animateRise: boolean,
  ): void {
    const pos = getHousePlotWorldPosition(spaceId, idx, isHotel)
    const path = getBuildingModelPath(isHotel)
    const targetScale = isHotel ? 0.50 : 0.35
    const placeholder = new THREE.Object3D()
    this.buildingsGroup.add(placeholder)
    this.buildingEntries.set(key, placeholder)

    modelLoader
      .loadModel(path)
      .then((model) => {
        if (this.disposed || this.buildingEntries.get(key) !== placeholder) {
          ModelLoaderRegistry.disposeObject(model)
          return
        }
        this.buildingsGroup.remove(placeholder)
        model.name = key
        model.rotation.y = pos.rotationY
        model.scale.setScalar(targetScale)
        model.position.set(0, 0, 0)
        model.updateMatrixWorld(true)
        const box = new THREE.Box3().setFromObject(model)
        const minY = Number.isFinite(box.min.y) ? box.min.y : 0
        const targetY = BOARD_LAYER_Y.BUILDINGS - minY

        if (animateRise && !document.hidden) {
          model.scale.setScalar(targetScale * 0.72)
          model.position.set(pos.x, targetY + 0.12, pos.z)
          this.animatingBuildings.push({
            obj: model,
            targetScale,
            targetY,
            elapsed: 0,
            duration: isHotel ? 0.42 : 0.28,
          })
        } else {
          model.scale.setScalar(targetScale)
          model.position.set(pos.x, targetY, pos.z)
        }
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true
            obj.receiveShadow = true
            obj.renderOrder = 2
          }
        })
        this.buildingsGroup.add(model)
        this.buildingEntries.set(key, model)
      })
      .catch(() => {})
  }

  public highlightTile(spaceId: number | null, color = '#f5c451', opacity = 0.85): void {
    const mat = this.tileHighlightRing.material as THREE.MeshBasicMaterial
    if (spaceId === null) {
      mat.opacity = 0
      return
    }
    const c = getSpaceCenterWorld(spaceId)
    this.tileHighlightRing.position.set(c.x, 0.025, c.z)
    mat.color.set(color)
    mat.opacity = opacity
  }

  public emitBurst(
    x: number,
    y: number,
    z: number,
    colorHex: string,
    count = 18,
    spread = 2.6,
  ): void {
    if (!this.particlesEnabled) return
    let spawned = 0
    for (const item of this.particles) {
      if (item.active) continue
      item.active = true
      item.life = 0
      item.maxLife = 0.55 + Math.random() * 0.45
      item.mesh.visible = true
      item.mesh.position.set(x, y + 0.18, z)
      const mat = item.mesh.material as THREE.MeshBasicMaterial
      mat.color.set(colorHex)
      mat.opacity = 1
      const angle = Math.random() * Math.PI * 2
      const speed = (0.4 + Math.random() * 0.6) * spread
      item.vel.set(Math.cos(angle) * speed, 2.2 + Math.random() * 2.4, Math.sin(angle) * speed)
      spawned++
      if (spawned >= count) break
    }
  }

  public setPoliceScene(params: {
    active: boolean
    cruiserX?: number
    cruiserZ?: number
    cruiserYaw?: number
    officerX?: number
    officerZ?: number
    officerYaw?: number
    officerY?: number
    hideOfficer?: boolean
    scale?: number
  }): void {
    if (params.active && !this.policeActive) this.policeElapsed = 0
    this.policeActive = params.active
    if (!params.active) {
      if (this.policeCruiser) this.policeCruiser.visible = false
      if (this.policeOfficer) this.policeOfficer.visible = false
      this.policeSpotLight.intensity = 0
      return
    }

    if (this.policeCruiser && params.cruiserX !== undefined && params.cruiserZ !== undefined) {
      this.policeCruiser.visible = true
      this.policeCruiser.scale.setScalar(POLICE_PICKUP_SCALE * (params.scale ?? 1))
      this.policeCruiser.position.set(params.cruiserX, POLICE_PICKUP_FLOOR, params.cruiserZ)
      this.policeCruiser.rotation.y = params.cruiserYaw ?? 0
      this.policeSpotLight.position.set(params.cruiserX, 1.1, params.cruiserZ)
    }

    if (params.hideOfficer && this.policeOfficer) this.policeOfficer.visible = false
    if (this.policeOfficer && params.officerX !== undefined && params.officerZ !== undefined) {
      this.policeOfficer.visible = true
      this.policeOfficer.scale.setScalar(0.34 * (params.scale ?? 1))
      this.policeOfficer.position.set(params.officerX, BOARD_LAYER_Y.TOKENS + (params.officerY ?? 0), params.officerZ)
      this.policeOfficer.rotation.y = params.officerYaw ?? 0
    }
  }

  public update(dt: number, elapsed: number): void {
    // Animate newly constructed Moroccan houses & hotels rising onto tiles
    if (this.animatingBuildings.length > 0) {
      const remaining: AnimatingBuilding[] = []
      for (const b of this.animatingBuildings) {
        b.elapsed += dt
        const raw = Math.min(1, b.elapsed / b.duration)
        // Ease-out back curve + soft tactile squash-settle upon touching the board
        const c1 = 1.65
        const c3 = c1 + 1
        const eased = 1 + c3 * Math.pow(raw - 1, 3) + c1 * Math.pow(raw - 1, 2)
        const baseS = Math.max(0.02, b.targetScale * eased)
        const settle = raw > 0.7 ? Math.sin(((raw - 0.7) / 0.3) * Math.PI) * 0.08 : 0
        b.obj.scale.set(baseS * (1 + settle * 0.6), baseS * (1 - settle), baseS * (1 + settle * 0.6))
        b.obj.position.y = b.targetY + Math.sin(raw * Math.PI) * 0.11
        if (raw < 1) {
          remaining.push(b)
        } else {
          b.obj.scale.setScalar(b.targetScale)
          b.obj.position.y = b.targetY
        }
      }
      this.animatingBuildings = remaining
    }

    // Update particles
    for (const p of this.particles) {
      if (!p.active) continue
      p.life += dt
      const t = p.life / p.maxLife
      if (t >= 1) {
        p.active = false
        p.mesh.visible = false
        continue
      }
      p.vel.y -= 6.5 * dt
      p.mesh.position.addScaledVector(p.vel, dt)
      if (p.mesh.position.y < 0.04) {
        p.mesh.position.y = 0.04
        p.vel.y *= -0.35
      }
      p.mesh.rotation.x += 5 * dt
      p.mesh.rotation.y += 4 * dt
      const mat = p.mesh.material as THREE.MeshBasicMaterial
      mat.opacity = 1 - t
    }

    // Police alternating red / blue strobe
    if (this.policeActive) {
      this.policeElapsed += dt
      const redPhase = Math.sin(this.policeElapsed * 7) > 0
      const strobeColor = redPhase ? '#ef4444' : '#3b82f6'
      this.policeSpotLight.color.set(strobeColor)
      this.policeSpotLight.intensity = 0.8
      if (this.policeLightRed) this.policeLightRed.scale.setScalar(redPhase ? 1.55 : 0.75)
      if (this.policeLightBlue) this.policeLightBlue.scale.setScalar(!redPhase ? 1.55 : 0.75)
    }

    // Subtle tile highlight ring fade
    const ringMat = this.tileHighlightRing.material as THREE.MeshBasicMaterial
    if (ringMat.opacity > 0) {
      ringMat.opacity = Math.max(0, ringMat.opacity - dt * 0.45)
    }

    // Ambient skyline beacons
    if (this.ambientEnabled) {
      for (let i = 0; i < this.ambientBeads.length; i++) {
        const b = this.ambientBeads[i]!
        const baseAngle = (i / this.ambientBeads.length) * Math.PI * 2 + elapsed * 0.12
        const r = 2.4 + Math.sin(elapsed * 0.6 + i) * 0.25
        b.position.x = Math.cos(baseAngle) * r
        b.position.z = Math.sin(baseAngle) * r
        b.position.y = 0.42 + Math.sin(elapsed * 1.8 + i * 0.9) * 0.14
      }
    }
  }

  public dispose(): void {
    this.disposed = true
    for (const obj of this.buildingEntries.values()) {
      ModelLoaderRegistry.disposeObject(obj)
    }
    this.buildingEntries.clear()
    this.particleGeo.dispose()
    for (const p of this.particles) {
      ;(p.mesh.material as THREE.Material).dispose()
    }
    for (const b of this.ambientBeads) {
      b.geometry.dispose()
      ;(b.material as THREE.Material).dispose()
    }
    this.tileHighlightRing.geometry.dispose()
    ;(this.tileHighlightRing.material as THREE.Material).dispose()
    if (this.policeCruiser) ModelLoaderRegistry.disposeObject(this.policeCruiser)
    if (this.policeOfficer) ModelLoaderRegistry.disposeObject(this.policeOfficer)
    this.group.parent?.remove(this.group)
  }
}
