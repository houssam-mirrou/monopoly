import * as THREE from 'three'
import type { GameState } from '~/types/game'
import {
  getHousePlotWorldPosition,
  getSpaceCenterWorld,
} from '~/rendering/boardCoordinates'
import { modelLoader, ModelLoaderRegistry } from '~/rendering/modelLoader'

interface ParticleItem {
  mesh: THREE.Mesh
  vel: THREE.Vector3
  life: number
  maxLife: number
  active: boolean
}

export class EffectsManager {
  public readonly group = new THREE.Group()
  private buildingsGroup = new THREE.Group()
  private buildingEntries = new Map<string, THREE.Object3D>()
  private tileHighlightRing: THREE.Mesh
  private jailAlertRing: THREE.Mesh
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
  private disposed = false

  constructor(private readonly scene: THREE.Scene) {
    this.group.name = 'EffectsGroup'
    this.buildingsGroup.name = 'BuildingsGroup'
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
    this.tileHighlightRing.position.y = 0.025
    this.group.add(this.tileHighlightRing)

    // Police/Arrest strobe ring
    const alertGeo = new THREE.RingGeometry(0.4, 0.62, 32)
    alertGeo.rotateX(-Math.PI / 2)
    this.jailAlertRing = new THREE.Mesh(
      alertGeo,
      new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      }),
    )
    this.jailAlertRing.position.y = 0.03
    this.group.add(this.jailAlertRing)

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
  }

  private preloadPoliceModels(): void {
    modelLoader
      .loadModel('/models/npcs/police_cruiser.glb')
      .then((m) => {
        if (this.disposed) {
          ModelLoaderRegistry.disposeObject(m)
          return
        }
        m.scale.setScalar(0.32)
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

  public syncBuildingsFromState(state: GameState): void {
    // Build compact deterministic signature to avoid rebuilding unchanged models
    const parts: string[] = []
    for (let id = 0; id < 40; id++) {
      const p = state.properties[id]
      if (!p) continue
      if (p.hasHotel) parts.push(`${id}:H`)
      else if (p.houses > 0) parts.push(`${id}:${p.houses}`)
    }
    const sig = parts.join('|')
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
          this.spawnBuildingMesh(key, id, 0, true)
        }
      } else {
        for (let h = 0; h < p.houses; h++) {
          const key = `${id}:house:${h}`
          desiredKeys.add(key)
          if (!this.buildingEntries.has(key)) {
            this.spawnBuildingMesh(key, id, h, false)
          }
        }
      }
    }

    for (const [key, obj] of this.buildingEntries.entries()) {
      if (!desiredKeys.has(key)) {
        this.buildingsGroup.remove(obj)
        ModelLoaderRegistry.disposeObject(obj)
        this.buildingEntries.delete(key)
      }
    }
  }

  private spawnBuildingMesh(key: string, spaceId: number, idx: number, isHotel: boolean): void {
    const pos = getHousePlotWorldPosition(spaceId, idx, isHotel)
    const path = isHotel ? '/models/buildings/hotel.glb' : '/models/buildings/house.glb'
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
        model.scale.setScalar(isHotel ? 0.23 : 0.18)
        model.position.set(pos.x, pos.y + 0.03, pos.z)
        model.rotation.y = pos.rotationY
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true
            obj.receiveShadow = true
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
    alertSpaceId?: number | null
  }): void {
    this.policeActive = params.active
    if (!params.active) {
      if (this.policeCruiser) this.policeCruiser.visible = false
      if (this.policeOfficer) this.policeOfficer.visible = false
      ;(this.jailAlertRing.material as THREE.MeshBasicMaterial).opacity = 0
      this.policeSpotLight.intensity = 0
      return
    }

    if (this.policeCruiser && params.cruiserX !== undefined && params.cruiserZ !== undefined) {
      this.policeCruiser.visible = true
      this.policeCruiser.position.set(params.cruiserX, 0.04, params.cruiserZ)
      this.policeCruiser.rotation.y = params.cruiserYaw ?? 0
      this.policeSpotLight.position.set(params.cruiserX, 1.1, params.cruiserZ)
    }

    if (this.policeOfficer && params.officerX !== undefined && params.officerZ !== undefined) {
      this.policeOfficer.visible = true
      this.policeOfficer.position.set(params.officerX, 0.03, params.officerZ)
    }

    if (params.alertSpaceId !== undefined && params.alertSpaceId !== null) {
      const c = getSpaceCenterWorld(params.alertSpaceId)
      this.jailAlertRing.position.set(c.x, 0.03, c.z)
      ;(this.jailAlertRing.material as THREE.MeshBasicMaterial).opacity = 0.85
    }
  }

  public update(dt: number, elapsed: number): void {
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
      const redPhase = Math.sin(this.policeElapsed * 16) > 0
      const strobeColor = redPhase ? '#ef4444' : '#3b82f6'
      ;(this.jailAlertRing.material as THREE.MeshBasicMaterial).color.set(strobeColor)
      this.policeSpotLight.color.set(strobeColor)
      this.policeSpotLight.intensity = 3.2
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
    this.jailAlertRing.geometry.dispose()
    ;(this.jailAlertRing.material as THREE.Material).dispose()
    if (this.policeCruiser) ModelLoaderRegistry.disposeObject(this.policeCruiser)
    if (this.policeOfficer) ModelLoaderRegistry.disposeObject(this.policeOfficer)
    this.group.parent?.remove(this.group)
  }
}
