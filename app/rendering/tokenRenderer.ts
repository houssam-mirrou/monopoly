import * as THREE from 'three'
import { TOKENS } from '~/data/tokens'
import type { GameState, PlayerState, TokenId } from '~/types/game'
import {
  getTokenFacingYaw,
  getTokenSlotWorldPosition,
} from '~/rendering/boardCoordinates'
import { modelLoader, ModelLoaderRegistry } from '~/rendering/modelLoader'

interface TokenInstanceRecord {
  playerId: string
  tokenId: TokenId
  colorHex: string
  root: THREE.Group
  pedestalMesh: THREE.Mesh
  modelRoot: THREE.Group | null
  placeholderMesh: THREE.Mesh
  targetPos: THREE.Vector3
  targetYaw: number
  isOverridden: boolean
  isMoving: boolean
  activeTurn: boolean
  inJail: boolean
  loading: boolean
}

export class TokenRenderer {
  public readonly group = new THREE.Group()
  private instances = new Map<string, TokenInstanceRecord>()
  private pedestalGeo = new THREE.CylinderGeometry(0.19, 0.21, 0.045, 24)
  private placeholderGeo = new THREE.CylinderGeometry(0.12, 0.14, 0.24, 16)
  private disposed = false

  constructor(private readonly scene: THREE.Scene) {
    this.group.name = 'TokensGroup'
    scene.add(this.group)
  }

  public syncFromState(state: GameState, skipOverridden = true): void {
    const activeIds = new Set<string>()
    const currentId = state.players[state.currentPlayerIndex]?.id

    // Group active players by (spaceId, jailGroupKey) to compute deterministic offsets
    const groups = new Map<string, PlayerState[]>()
    for (const player of state.players) {
      if (player.bankrupt) continue
      activeIds.add(player.id)
      const jailKey = player.position === 10 ? (player.inJail ? '10:jail' : '10:visit') : `${player.position}`
      const list = groups.get(jailKey) ?? []
      list.push(player)
      groups.set(jailKey, list)
    }

    // Remove bankrupt or removed players
    for (const [playerId, rec] of this.instances.entries()) {
      if (!activeIds.has(playerId)) {
        this.disposeRecord(rec)
        this.instances.delete(playerId)
      }
    }

    for (const player of state.players) {
      if (player.bankrupt) continue
      const rec = this.getOrCreateRecord(player)
      rec.activeTurn = player.id === currentId
      rec.inJail = player.inJail

      const jailKey = player.position === 10 ? (player.inJail ? '10:jail' : '10:visit') : `${player.position}`
      const tilePlayers = groups.get(jailKey) ?? [player]
      const indexInTile = Math.max(0, tilePlayers.findIndex((p) => p.id === player.id))
      const pos = getTokenSlotWorldPosition(
        player.position,
        indexInTile,
        tilePlayers.length,
        player.inJail,
      )
      const yaw = getTokenFacingYaw(player.position, 'forward')

      rec.targetPos.set(pos.x, pos.y, pos.z)
      rec.targetYaw = yaw
      const crowdScale = tilePlayers.length >= 5 ? 0.74 : tilePlayers.length >= 2 ? 0.88 : 1.0
      rec.root.scale.setScalar(crowdScale)

      if (!rec.isOverridden || !skipOverridden) {
        rec.root.position.lerp(rec.targetPos, 0.45)
        if (rec.root.position.distanceTo(rec.targetPos) < 0.005) {
          rec.root.position.copy(rec.targetPos)
        }
      }
    }
  }

  public snapAllToTargets(): void {
    for (const rec of this.instances.values()) {
      if (!rec.isOverridden) {
        rec.root.position.copy(rec.targetPos)
        rec.root.rotation.y = rec.targetYaw
      }
    }
  }

  public setOverrideTransform(
    playerId: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    isMoving: boolean,
  ): void {
    const rec = this.instances.get(playerId)
    if (!rec) return
    rec.isOverridden = true
    rec.isMoving = isMoving
    rec.root.position.set(x, y, z)
    rec.root.rotation.y = yaw
  }

  public clearOverrideTransform(playerId: string): void {
    const rec = this.instances.get(playerId)
    if (!rec) return
    rec.isOverridden = false
    rec.isMoving = false
    rec.root.position.copy(rec.targetPos)
    rec.root.rotation.y = rec.targetYaw
    if (rec.modelRoot) {
      rec.modelRoot.rotation.set(0, TOKENS[rec.tokenId]?.rotationY ?? 0, 0)
    }
  }

  public getTokenWorldPosition(playerId: string): THREE.Vector3 | null {
    return this.instances.get(playerId)?.root.position.clone() ?? null
  }

  private getOrCreateRecord(player: PlayerState): TokenInstanceRecord {
    const existing = this.instances.get(player.id)
    if (existing && existing.tokenId === player.tokenId) {
      return existing
    }
    if (existing) {
      this.disposeRecord(existing)
      this.instances.delete(player.id)
    }

    const tokenId: TokenId = player.tokenId ?? 'top_hat'
    const tokenDef = TOKENS[tokenId] ?? TOKENS.top_hat
    const root = new THREE.Group()
    root.name = `Token_${player.id}`

    const pedestalMat = new THREE.MeshStandardMaterial({
      color: player.color,
      metalness: 0.45,
      roughness: 0.3,
      emissive: new THREE.Color(player.color),
      emissiveIntensity: 0.18,
    })
    const pedestalMesh = new THREE.Mesh(this.pedestalGeo, pedestalMat)
    pedestalMesh.position.y = 0.024
    pedestalMesh.receiveShadow = true
    pedestalMesh.castShadow = true
    root.add(pedestalMesh)

    const placeholderMat = new THREE.MeshStandardMaterial({
      color: tokenDef.accentColor,
      metalness: 0.55,
      roughness: 0.25,
    })
    const placeholderMesh = new THREE.Mesh(this.placeholderGeo, placeholderMat)
    placeholderMesh.position.y = 0.16
    placeholderMesh.castShadow = true
    root.add(placeholderMesh)

    this.group.add(root)

    const record: TokenInstanceRecord = {
      playerId: player.id,
      tokenId,
      colorHex: player.color,
      root,
      pedestalMesh,
      modelRoot: null,
      placeholderMesh,
      targetPos: new THREE.Vector3(),
      targetYaw: 0,
      isOverridden: false,
      isMoving: false,
      activeTurn: false,
      inJail: player.inJail,
      loading: true,
    }
    this.instances.set(player.id, record)

    modelLoader
      .loadModel(tokenDef.modelPath)
      .then((model) => {
        if (this.disposed || this.instances.get(player.id) !== record) {
          ModelLoaderRegistry.disposeObject(model)
          return
        }
        model.scale.setScalar(tokenDef.scale)
        model.rotation.y = tokenDef.rotationY
        model.position.y = tokenDef.baseHeight
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true
            obj.receiveShadow = true
          }
        })
        record.placeholderMesh.visible = false
        record.modelRoot = model
        record.root.add(model)
        record.loading = false
      })
      .catch(() => {
        record.loading = false
      })

    return record
  }

  public update(dt: number, elapsed: number): void {
    for (const rec of this.instances.values()) {
      if (!rec.isOverridden) {
        if (rec.root.position.distanceTo(rec.targetPos) > 0.004) {
          rec.root.position.lerp(rec.targetPos, Math.min(1, dt * 10))
        } else {
          rec.root.position.copy(rec.targetPos)
        }
        // Smooth angular lerp
        const angleDiff = Math.atan2(
          Math.sin(rec.targetYaw - rec.root.rotation.y),
          Math.cos(rec.targetYaw - rec.root.rotation.y),
        )
        rec.root.rotation.y += angleDiff * Math.min(1, dt * 9)
      }

      const mat = rec.pedestalMesh.material as THREE.MeshStandardMaterial
      mat.emissiveIntensity = rec.activeTurn
        ? 0.45 + Math.sin(elapsed * 4.5) * 0.25
        : 0.14

      if (!rec.modelRoot) continue
      const tokenDef = TOKENS[rec.tokenId]
      const baseH = tokenDef?.baseHeight ?? 0.04
      const defaultYaw = tokenDef?.rotationY ?? 0

      // Per-token personality animations (idle vs moving)
      switch (rec.tokenId) {
        case 'sports_car': {
          rec.modelRoot.position.y = baseH + (rec.isMoving ? Math.sin(elapsed * 26) * 0.012 : Math.sin(elapsed * 6) * 0.003)
          for (let w = 0; w < 4; w++) {
            const wheel = rec.modelRoot.getObjectByName(`car_wheel_${w}`)
            if (wheel) wheel.rotation.x += (rec.isMoving ? 18 : 0.6) * dt
          }
          break
        }
        case 'rocket': {
          const hoverOffset = rec.isMoving ? 0.12 + Math.sin(elapsed * 14) * 0.03 : 0.03 + Math.sin(elapsed * 3.4) * 0.018
          rec.modelRoot.position.y = baseH + hoverOffset
          const flame = rec.modelRoot.getObjectByName('rocket_flame')
          if (flame) {
            const fScale = rec.isMoving ? 1.55 + Math.sin(elapsed * 38) * 0.35 : 0.6 + Math.sin(elapsed * 16) * 0.12
            flame.scale.set(1, fScale, 1)
          }
          break
        }
        case 'compass': {
          const needle = rec.modelRoot.getObjectByName('compass_needle')
          if (needle) {
            needle.rotation.y += (rec.isMoving ? 9 : 1.4) * dt
          }
          break
        }
        case 'ship': {
          rec.modelRoot.rotation.z = Math.sin(elapsed * (rec.isMoving ? 9 : 2.6)) * (rec.isMoving ? 0.11 : 0.05)
          rec.modelRoot.position.y = baseH + (rec.isMoving ? Math.abs(Math.sin(elapsed * 6)) * 0.04 : 0)
          break
        }
        case 'robot': {
          rec.modelRoot.position.y = baseH + Math.sin(elapsed * (rec.isMoving ? 12 : 3.5)) * 0.025
          if (rec.activeTurn && !rec.isMoving) {
            rec.modelRoot.rotation.y = defaultYaw + Math.sin(elapsed * 2.2) * 0.22
          } else {
            rec.modelRoot.rotation.y = defaultYaw
          }
          break
        }
        case 'wand': {
          const tip = rec.modelRoot.getObjectByName('wand_tip')
          if (tip) {
            tip.rotation.y += 2.8 * dt
            const s = rec.isMoving ? 1.3 : 1 + Math.sin(elapsed * 4) * 0.08
            tip.scale.setScalar(s)
          }
          break
        }
        default: {
          if (rec.activeTurn && !rec.isMoving) {
            rec.modelRoot.position.y = baseH + Math.max(0, Math.sin(elapsed * 3.8)) * 0.045
          } else {
            rec.modelRoot.position.y = baseH
          }
          break
        }
      }
    }
  }

  private disposeRecord(rec: TokenInstanceRecord): void {
    this.group.remove(rec.root)
    ModelLoaderRegistry.disposeObject(rec.root)
  }

  public dispose(): void {
    this.disposed = true
    for (const rec of this.instances.values()) {
      this.disposeRecord(rec)
    }
    this.instances.clear()
    this.pedestalGeo.dispose()
    this.placeholderGeo.dispose()
    this.group.parent?.remove(this.group)
  }
}
