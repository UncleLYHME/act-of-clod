import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK, surface } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Leaf } from './panels.ts'

const axis = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3(0, 1, 0)
const q = new THREE.Quaternion(), twist = new THREE.Quaternion(), p = new THREE.Vector3(), matrix = new THREE.Matrix4()
const GOLD = 0xe7ad52, LIGHT = 0xffdf91, OXIDE = 0x855023
const DROP = .47, GAP = .153

export const spindleY = (glazed: boolean): number => glazed ? -.366 : -.074
export const spindleX = (half: number): number => half - .117

/** The brass on both faces turns as a single piece around one spindle. */
function lever(): THREE.BufferGeometry {
  const b = new Batch()
  for (const side of [-1, 1]) {
    b.cyl(.025, .025, .082, 0, 0, side * .111, GOLD, LOOK.metal, 10, { rx: Math.PI / 2 })
    b.cyl(.032, .032, .023, 0, 0, side * .138, OXIDE, LOOK.metal, 10, { rx: Math.PI / 2 })
    b.box(.215, .043, .041, -.083, .001, side * GAP, GOLD, LOOK.metal, .017)
    b.box(.174, .009, .018, -.089, .02, side * GAP, LIGHT, LOOK.metal, .004)
    b.box(.038, .047, .057, -.176, -.002, side * .14, GOLD, LOOK.metal, .015)
  }
  return b.bake()
}

function spindle(t: Thing, press: number): void {
  const shape = t.spec.shapes[0]
  if (shape?.kind !== 'box') return
  const home = !t.stirred && t.state === 'home'
  q.copy(home ? t.home.q : t.body.rotation() as THREE.Quaternion)
  p.set(spindleX(shape.half[0]), spindleY(shape.half[1] > 1.3), 0).applyQuaternion(q)
    .add(home ? t.home.p : t.body.translation() as THREE.Vector3)
  if (press) q.multiply(twist.setFromAxisAngle(axis, DROP * press))
}

export function handle(t: Thing, face: number, press: number, out: THREE.Vector3, frame?: THREE.Quaternion): THREE.Vector3 {
  spindle(t, press)
  if (frame) {
    frame.copy(q)
    if (face < 0) frame.multiply(twist.setFromAxisAngle(up, Math.PI))
  }
  return out.set(-.104, 0, face * GAP).applyQuaternion(q).add(p)
}

/** One draw for all reachable handles. Avoid reading hundreds of sleeping
 * Rapier bodies on the far side of town every frame. */
export class Handles {
  private readonly mesh: THREE.InstancedMesh
  readonly doors: Pick<Leaf, 'thing'>[]
  active?: Thing
  press = 0

  constructor(scene: THREE.Scene, doors: Pick<Leaf, 'thing'>[]) {
    this.doors = doors
    const mesh = this.mesh = new THREE.InstancedMesh(lever(), surface(), doors.length)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.count = 0
    scene.add(mesh)
  }

  draw(eye: THREE.Vector3): void {
    const { mesh } = this
    mesh.count = 0
    for (const { thing } of this.doors) {
      if (thing.state === 'gone' || (thing.state === 'home' && thing.home.p.distanceToSquared(eye) > 19 ** 2)) continue
      spindle(thing, thing === this.active ? this.press : 0)
      mesh.setMatrixAt(mesh.count++, matrix.makeRotationFromQuaternion(q).setPosition(p))
    }
    mesh.visible = mesh.count > 0
    if (mesh.visible) {
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}
