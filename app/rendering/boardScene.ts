import * as THREE from 'three'
import type { GameState } from '~/types/game'
import { BOARD_LAYER_Y, supportsWebGL } from '~/rendering/boardCoordinates'
import { CameraController } from '~/rendering/cameraController'
import { DiceRenderer } from '~/rendering/diceRenderer'
import { EffectsManager } from '~/rendering/effectsManager'
import { createSceneLighting, type SceneLightingHandles } from '~/rendering/lighting'
import { TokenRenderer } from '~/rendering/tokenRenderer'

export interface BoardRenderOptions {
  graphicsQuality: 'low' | 'medium' | 'high'
  shadowsEnabled: boolean
  particlesEnabled: boolean
  board3DEnabled: boolean
  tokens3DEnabled: boolean
  ambientCityEnabled: boolean
  cameraMode: 'isometric' | 'topdown'
  fpsLimit: 30 | 60
}

export class BoardScene {
  public readonly scene: THREE.Scene
  public readonly renderer: THREE.WebGLRenderer
  public readonly cameraController: CameraController
  public readonly lighting: SceneLightingHandles
  public readonly diceRenderer: DiceRenderer
  public readonly tokenRenderer: TokenRenderer
  public readonly effectsManager: EffectsManager

  private resizeObserver: ResizeObserver | null = null
  private rafId: number | null = null
  private lastFrameMs = 0
  private startMs = performance.now()
  private fpsLimit: 30 | 60 = 60
  private disposed = false
  private externalTick?: (dt: number, elapsed: number) => void

  public static isSupported(): boolean {
    return supportsWebGL()
  }

  constructor(private readonly container: HTMLElement) {
    this.scene = new THREE.Scene()

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.renderer.domElement.style.display = 'block'
    this.renderer.domElement.style.pointerEvents = 'none'
    this.container.appendChild(this.renderer.domElement)

    this.cameraController = new CameraController()
    this.lighting = createSceneLighting(this.scene)

    // Invisible shadow-catcher floor aligned cleanly at y=0
    const shadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 13),
      new THREE.ShadowMaterial({ opacity: 0.28 }),
    )
    shadowFloor.rotation.x = -Math.PI / 2
    shadowFloor.position.y = BOARD_LAYER_Y.SHADOW_FLOOR
    shadowFloor.receiveShadow = true
    shadowFloor.renderOrder = 0
    shadowFloor.name = 'ShadowFloor'
    this.scene.add(shadowFloor)

    this.diceRenderer = new DiceRenderer(this.scene)
    this.tokenRenderer = new TokenRenderer(this.scene)
    this.effectsManager = new EffectsManager(this.scene)
    this.effectsManager.group.renderOrder = 1
    this.tokenRenderer.group.renderOrder = 3
    this.diceRenderer.group.renderOrder = 4

    this.updateSize()
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateSize())
      this.resizeObserver.observe(this.container)
    }

    this.startLoop()
  }

  public setExternalTick(fn: (dt: number, elapsed: number) => void): void {
    this.externalTick = fn
  }

  public applyOptions(opts: BoardRenderOptions): void {
    this.fpsLimit = opts.fpsLimit
    this.renderer.setPixelRatio(
      opts.graphicsQuality === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    )
    this.renderer.shadowMap.enabled = opts.shadowsEnabled && opts.graphicsQuality !== 'low'
    this.lighting.applyQuality(opts.graphicsQuality, opts.shadowsEnabled)
    this.effectsManager.setOptions(
      opts.particlesEnabled && opts.board3DEnabled,
      opts.ambientCityEnabled && opts.board3DEnabled,
    )
    this.cameraController.setMode(opts.cameraMode)
    this.tokenRenderer.group.visible = opts.tokens3DEnabled
    this.diceRenderer.setRenderEnabled(opts.board3DEnabled)
    this.effectsManager.group.visible = opts.board3DEnabled
  }

  public syncState(state: GameState): void {
    this.tokenRenderer.syncFromState(state, true)
    this.effectsManager.syncBuildingsFromState(state, false)
    if (state.lastDice && state.hasRolledThisTurn) {
      // Only show settled dice if dice aren't actively spinning
      // (diceRenderer.triggerRoll manages active spin)
    }
  }

  private updateSize(): void {
    const rect = this.container.getBoundingClientRect()
    const w = Math.max(1, Math.floor(rect.width))
    const h = Math.max(1, Math.floor(rect.height))
    this.renderer.setSize(w, h, false)
    this.cameraController.setAspect(w / h)
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.disposed) return
      this.rafId = requestAnimationFrame(tick)

      const minInterval = 1000 / this.fpsLimit
      if (this.lastFrameMs > 0 && now - this.lastFrameMs < minInterval * 0.85) {
        return
      }
      const dt = this.lastFrameMs > 0 ? Math.min(0.1, (now - this.lastFrameMs) / 1000) : 0.016
      this.lastFrameMs = now
      const elapsed = (now - this.startMs) / 1000

      this.externalTick?.(dt, elapsed)
      this.diceRenderer.update(dt)
      this.tokenRenderer.update(dt, elapsed)
      this.effectsManager.update(dt, elapsed)
      this.cameraController.update(dt)

      this.renderer.render(this.scene, this.cameraController.camera)
    }
    this.rafId = requestAnimationFrame(tick)
  }

  public dispose(): void {
    if (this.disposed) return
    this.disposed = true
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    this.resizeObserver?.disconnect()
    this.resizeObserver = null

    this.diceRenderer.dispose()
    this.tokenRenderer.dispose()
    this.effectsManager.dispose()
    this.lighting.dispose()

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh
        m.geometry?.dispose()
        const mats = Array.isArray(m.material) ? m.material : [m.material]
        for (const mat of mats) mat?.dispose()
      }
    })

    this.renderer.dispose()
    this.renderer.domElement.parentNode?.removeChild(this.renderer.domElement)
  }
}
