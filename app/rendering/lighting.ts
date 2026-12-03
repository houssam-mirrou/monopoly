import * as THREE from 'three'

export interface SceneLightingHandles {
  ambient: THREE.HemisphereLight
  keyLight: THREE.DirectionalLight
  rimLight: THREE.PointLight
  applyQuality: (quality: 'low' | 'medium' | 'high', shadowsEnabled: boolean) => void
  dispose: () => void
}

export function createSceneLighting(scene: THREE.Scene): SceneLightingHandles {
  const ambient = new THREE.HemisphereLight('#d6e4ff', '#101827', 1.25)
  scene.add(ambient)

  const keyLight = new THREE.DirectionalLight('#fff2d6', 2.0)
  keyLight.position.set(5.5, 13.5, 6.5)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 1024)
  keyLight.shadow.camera.near = 2
  keyLight.shadow.camera.far = 30
  keyLight.shadow.camera.left = -7
  keyLight.shadow.camera.right = 7
  keyLight.shadow.camera.top = 7
  keyLight.shadow.camera.bottom = -7
  keyLight.shadow.bias = -0.0005
  scene.add(keyLight)

  const rimLight = new THREE.PointLight('#f5c451', 1.6, 22, 1.4)
  rimLight.position.set(-4.2, 5.5, -3.8)
  scene.add(rimLight)

  function applyQuality(quality: 'low' | 'medium' | 'high', shadowsEnabled: boolean): void {
    const useShadows = shadowsEnabled && quality !== 'low'
    keyLight.castShadow = useShadows
    if (useShadows) {
      const size = quality === 'high' ? 2048 : 1024
      if (keyLight.shadow.mapSize.x !== size) {
        keyLight.shadow.mapSize.set(size, size)
        keyLight.shadow.map?.dispose()
        keyLight.shadow.map = null
      }
    }
    rimLight.intensity = quality === 'low' ? 0.6 : quality === 'medium' ? 1.2 : 1.65
  }

  function dispose(): void {
    scene.remove(ambient, keyLight, rimLight)
    keyLight.shadow.map?.dispose()
  }

  return {
    ambient,
    keyLight,
    rimLight,
    applyQuality,
    dispose,
  }
}
