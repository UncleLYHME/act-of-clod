import * as THREE from 'three'
import { bounds } from './bounds.ts'
import { surface } from './surface.ts'

/** One copy of a repeated outline. It can move or be knocked out of view
 * independently. The detailed version still owns the shadow. */
export class Copy {
  readonly ball = new THREE.Sphere()
  readonly matrix = new THREE.Matrix4()
  slot = -1
  visible = false
  beyond = false
  tinted = false
  readonly from: number
  private readonly local: THREE.Sphere

  constructor(at: THREE.Matrix4, local: THREE.Sphere, from: number) {
    this.from = from
    this.local = local
    this.place(at)
  }

  place(at: THREE.Matrix4) {
    this.matrix.copy(at)
    this.ball.copy(this.local).applyMatrix4(at)
    this.slot = -1
  }
}

interface Group {
  geometry: THREE.BufferGeometry
  copies: Copy[]
  from: number
}

/** A hillside can show a thousand trees but only a few different
 * shapes. Send one list of transforms per shape. Rebuild only the
 * changed slots when an object moves or the camera turns. */
export class Distant {
  private readonly groups = new Map<number, Group>()

  register(key: number, geometry: THREE.BufferGeometry, from: number) {
    this.groups.set(key, { geometry: bounds(geometry), from, copies: [] })
  }

  copy(key: number, at: THREE.Matrix4) {
    const group = this.groups.get(key)
    if (!group) return
    const copy = new Copy(at, group.geometry.boundingSphere!, group.from)
    group.copies.push(copy)
    return copy
  }

  finish(scene: THREE.Scene) {
    if (!this.groups.size) return
    const batches = Array.from(this.groups.values(), ({ geometry, copies }) => {
      const mesh = new THREE.InstancedMesh(geometry, surface(), copies.length)
      mesh.name = 'Distant outlines'
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.receiveShadow = true
      mesh.frustumCulled = mesh.visible = false
      mesh.count = 0
      scene.add(mesh)
      return { mesh, copies }
    })
    // Use the real render camera. A pause orbit can turn between
    // simulation steps and WebGL uploads the matrices before drawing.
    const before = scene.onBeforeRender, pv = new THREE.Matrix4(), view = new THREE.Frustum()
    scene.onBeforeRender = function (...args) {
      before.apply(this, args)
      const camera = args[2]
      view.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
      for (const { mesh, copies } of batches) {
        // The player and foreground passes only need their own layers.
        if (!camera.layers.test(mesh.layers)) continue
        let count = 0, changed = false
        for (const copy of copies) {
          const slot = copy.visible && view.intersectsSphere(copy.ball) ? count++ : -1
          if (slot === copy.slot) continue
          copy.slot = slot
          if (slot >= 0) {
            mesh.setMatrixAt(slot, copy.matrix)
            changed = true
          }
        }
        if (changed) mesh.instanceMatrix.needsUpdate = true
        if (changed || count !== mesh.count) {
          mesh.boundingBox = null
          mesh.boundingSphere = null
        }
        mesh.visible = count > 0
        mesh.count = count
      }
    }
  }
}
