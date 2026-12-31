import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import type { Kit } from '../gfx/kit.ts'
import { surface } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import { doorLeaf } from './joinery.ts'

export interface Leaf { thing: Thing; cell: number; outside: boolean; piece: number; style: number }
interface Panel { leaf: Leaf; at: THREE.Matrix4; far: boolean; shown: boolean }
interface Stack { mesh: THREE.InstancedMesh; panels: Panel[] }
const ONE = new THREE.Vector3(1, 1, 1)

/** Hundreds of unopened doors can be in view from the roof. From a distance,
 * draw all the closed panels of a given size and finish in one call. */
export class Panels {
  nosy = 130
  private readonly stacks: Stack[] = []
  private readonly goods: Kit

  constructor(scene: THREE.Scene, goods: Kit, doors: Leaf[]) {
    this.goods = goods
    const groups = new Map<string, { panels: Panel[]; w: number; h: number; style: number }>()
    for (const leaf of doors) {
      const { thing, style } = leaf, shape = thing.spec.shapes[0]
      if (leaf.outside || shape?.kind !== 'box') continue
      const [x, y] = shape.half, key = [x, y, style].join()
      let set = groups.get(key)
      if (!set) groups.set(key, set = { panels: [], w: 2 * x, h: 2 * y, style })
      set.panels.push({ leaf, at: new THREE.Matrix4().compose(thing.home.p, thing.home.q, ONE), far: false, shown: false })
    }
    for (const { panels, w, h, style } of groups.values()) {
      if (panels.length < 12) continue
      const b = new Batch()
      doorLeaf(b, w, h, style, false, true)
      const mesh = new THREE.InstancedMesh(b.bake(), surface(), panels.length)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.count = 0
      mesh.visible = false
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      this.stacks.push({ mesh, panels })
      scene.add(mesh)
    }
  }

  set shadows(on: boolean) {
    for (const { mesh } of this.stacks) mesh.castShadow = on
  }

  draw(camera: THREE.PerspectiveCamera): void {
    // A pause orbit can reveal more doors without a simulation step.
    // Keep doors in every direction, even behind the camera. Beyond
    // twice the range of the rooms themselves, omit their interior doors.
    for (const { mesh, panels } of this.stacks) {
      let changed = false
      for (const p of panels) {
        const { thing, piece } = p.leaf, centre = thing.home.p
        const distance = centre.distanceToSquared(camera.position)
        const far = !thing.stirred && thing.state === 'home' && distance > (p.far ? 36 : 40) ** 2
        if (far !== p.far) {
          this.goods.hide(piece, far)
          p.far = far
        }
        const shown = far && (mesh.castShadow || distance < (this.nosy * (p.shown ? 2.1 : 2)) ** 2)
        if (p.shown !== shown) {
          p.shown = shown
          changed = true
        }
      }
      if (!changed) continue
      mesh.count = 0
      for (const p of panels) if (p.shown) mesh.setMatrixAt(mesh.count++, p.at)
      mesh.visible = mesh.count > 0
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
    }
  }
}
