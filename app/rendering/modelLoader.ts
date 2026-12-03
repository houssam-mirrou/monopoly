import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

class ModelLoaderRegistry {
  private loader: GLTFLoader | null = null
  private cache = new Map<string, Promise<THREE.Group>>()

  private getLoader(): GLTFLoader {
    if (!this.loader) {
      this.loader = new GLTFLoader()
    }
    return this.loader
  }

  public async loadModel(modelPath: string): Promise<THREE.Group> {
    if (!this.cache.has(modelPath)) {
      const promise = new Promise<THREE.Group>((resolve, reject) => {
        this.getLoader().load(
          modelPath,
          (gltf) => {
            resolve(gltf.scene)
          },
          undefined,
          (err) => {
            this.cache.delete(modelPath)
            reject(err)
          },
        )
      })
      this.cache.set(modelPath, promise)
    }

    const prototype = await this.cache.get(modelPath)!
    const clone = prototype.clone(true)
    // Clone materials per instance so per-player tinting & disposal never affect cache
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => m.clone())
        } else if (mesh.material) {
          mesh.material = mesh.material.clone()
        }
      }
    })
    return clone
  }

  public preloadAll(paths: string[]): Promise<unknown> {
    return Promise.allSettled(paths.map((p) => this.loadModel(p)))
  }

  public static disposeObject(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        mesh.geometry?.dispose()
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const m of mats) {
          m?.dispose()
        }
      }
    })
  }
}

export const modelLoader = new ModelLoaderRegistry()
export { ModelLoaderRegistry }
