import * as THREE from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { ORDINARY, RAPIER, type Physics } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import { registration } from '../plates.ts'
import { engine } from './bays.ts'
import { carPart, distance } from './views.ts'

const RUBBER = 0x262839, CHROME = 0xcdd4d5
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0)
const at = new THREE.Vector3()

/** The latch, pane, moving bodywork and collision check all share this hinge.
 * Dimensions are in chassis coordinates, even when a car is tipped over. */
export class Cover {
  readonly kind: 'hood' | 'boot' | 'cargo'
  readonly id: number
  readonly pivot: THREE.Vector3
  readonly handle: THREE.Vector3
  readonly arc: number
  readonly leaf: THREE.Mesh
  readonly motor?: THREE.Mesh
  readonly centre: THREE.Vector3
  readonly half: THREE.Vector3
  private readonly root: THREE.Object3D
  private readonly sign: number
  private contact?: InstanceType<typeof RAPIER.Collider>
  changed?: (matrix: THREE.Matrix4) => void
  angle = 0

  constructor(root: THREE.Object3D, leaf: THREE.Mesh, kind: Cover['kind'], side = 0, van = false) {
    this.kind = kind
    this.leaf = leaf
    this.root = root
    this.id = kind === 'boot' ? 3 : kind === 'hood' ? 4 : 5 * side
    this.sign = kind === 'boot' ? 1 : kind === 'hood' ? -1 : -side
    const V = THREE.Vector3
    if (kind === 'boot') {
      this.pivot = new V(0, .938, -1.1)
      this.handle = new V(0, .078, -1.79)
      this.half = new V(.505, .204, .194)
      this.centre = new V(0, .111, -1.566)
      this.arc = 1.535
    } else if (kind === 'cargo') {
      this.pivot = new V(side * .813, .824, -1.91)
      this.handle = new V(side * .136, .532, -1.998)
      this.half = new V(.398, .414, .06)
      this.centre = new V(side * .406, .846, -1.911)
      this.arc = 1.73
    } else {
      this.motor = carPart('engine:' + van, b => engine(b, van))
      this.motor.visible = false
      this.pivot = van ? new V(0, .492, 2.01) : new V(0, .32, .989)
      this.handle = van ? new V(0, .098, 2.093) : new V(0, .184, 1.733)
      this.half = van ? new V(.417, .204, .052) : new V(.619, .083, .364)
      this.centre = this.pivot.clone().lerp(this.handle, .5)
      this.arc = van ? 2.09 : 1.374
    }
  }

  fit(physics: Physics, car: Thing): void {
    const { x, y, z } = this.half
    const shape = RAPIER.ColliderDesc.cuboid(x, y, z).setDensity(0).setEnabled(false)
      .setCollisionGroups(ORDINARY).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
    this.contact = physics.world.createCollider(shape, car.body)
    physics.own(this.contact, { kind: 'thing', thing: car })
  }

  turn(angle: number, out: THREE.Quaternion): THREE.Quaternion {
    return out.setFromAxisAngle(this.kind === 'cargo' ? Y : X, this.sign * angle)
  }

  pose(angle: number): void {
    if (this.angle === angle) return
    this.angle = angle
    if (this.motor) this.motor.visible = angle > 0
    const { leaf, pivot, contact } = this
    this.turn(angle, leaf.quaternion)
    leaf.position.copy(pivot).applyQuaternion(leaf.quaternion).negate().add(pivot)
    leaf.updateMatrix()
    if (contact) {
      contact.setEnabled(angle > 0)
      if (angle > 0) {
        contact.setTranslationWrtParent(at.copy(this.centre).applyMatrix4(leaf.matrix))
        contact.setRotationWrtParent(leaf.quaternion)
      }
    }
    this.changed?.(leaf.matrix)
    this.root.userData.stir++
  }
}

export function liftgate(paint: number, tag: string): THREE.Mesh {
  return carPart('liftgate:' + paint + tag, b => {
    b.box(.868, .356, .078, 0, .057, -1.708, paint, LOOK.enamel, .033)
    b.box(.89, .064, .376, 0, .264, -1.554, paint, LOOK.enamel, .021, { rx: -.22 })
    b.box(.811, .25, .022, 0, .081, -1.663, RUBBER, LOOK.matte, .011)
    b.box(1.399, .051, .081, 0, .324, -1.391, RUBBER, LOOK.rubber, .011)
    for (const e of [-1, 1]) {
      if (tag === 'FL1P') b.box(.108, .148, .014, .36 * e, .093, -1.752, e < 0 ? 0xfff4ce : 0xffac31, LOOK.paint, 0)
      b.box(.054, .709, .052, .665 * e, .64, -1.223, RUBBER, LOOK.rubber, .014, { rx: .505 })
      b.box(.022, .32, .024, .432 * e, .051, -1.741, RUBBER, LOOK.rubber, .007)
    }
    plate(b, tag, -.023, -1.747)
    b.box(.31, .029, .043, 0, .078, -1.77, CHROME, LOOK.metal, .009)
    b.ring(.048, .011, 0, .16, -1.756, CHROME, LOOK.metal, {}, 16)
    b.box(.093, .014, .028, 0, .16, -1.751, 0xeab950, LOOK.metal, 0)
  })
}

export function plate(b: Batch, tag: string, y: number, z: number): void {
  b.box(.596, .171, .047, 0, y, z, RUBBER, LOOK.rubber, .026)
  b.box(.5, .12, .042, 0, y, z - .028, 0xffce43, LOOK.paint, .01)
  if (!distance(b)) registration(b, tag, y, z - .049)
}

export function cargoDoor(paint: number, side: number): THREE.Mesh {
  return carPart('cargo-door:' + paint + ':' + side, b => {
    const x = .407 * side
    b.box(.804, .833, .075, x, .842, -1.869, paint, LOOK.enamel, .029)
    b.box(.759, .633, .055, x, .916, -1.907, RUBBER, LOOK.rubber, .026)
    b.box(.689, .576, .038, x, .916, -1.926, 0x374e62, LOOK.gloss, .016)
    b.box(.592, .052, .056, x, .744, -1.93, 0x48637a, LOOK.gloss, .001)
    b.box(.719, .749, .034, x, .846, -1.828, 0x555566, LOOK.matte, .015)
    for (const y of [.492, 1.19]) b.box(.133, .069, .057, side * .803, y, -1.918, 0x687183, LOOK.metal, .022)
    b.box(.214, .065, .089, .136 * side, .532, -1.932, RUBBER, LOOK.rubber, .021)
    b.box(.159, .028, .037, .136 * side, .538, -1.982, CHROME, LOOK.metal, .01)
  })
}

export function serviceFlap(paint: number): THREE.Mesh {
  return carPart('cab-over grille:' + paint, b => {
    b.box(.866, .414, .049, 0, .282, 2.077, paint, LOOK.enamel, .023)
    b.box(.79, .193, .04, 0, .232, 2.101, RUBBER, LOOK.rubber, .015)
    for (const h of [-.063, 0, .062]) {
      b.put(new THREE.BoxGeometry(.738, .015, .021, distance(b) ? 1 : 10), h ? CHROME : 0x586475, LOOK.metal, 0, .232 + h, 2.125)
    }
    b.ring(.064, .013, 0, .244, 2.144, 0xe9b750, LOOK.metal, {}, 12)
  })
}
