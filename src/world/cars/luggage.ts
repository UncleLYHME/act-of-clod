import * as THREE from 'three'
import { type Batch, solid } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Axles } from '../axles.ts'
import type { Site } from '../context.ts'
import { fitMotor } from '../../rules/tuning.ts'
import { MOTORS } from './motors.ts'
import { carPart, distance } from './views.ts'

const KRAFT = 0xc98a4e, TAPE = 0xeab976, INK = 0x492f35, RED = 0xbc392e
const BLACK = 0x282935, BRASS = 0xebb675, WEB = 0xffb425
const CENTRE = -.312, BARS = [CENTRE - .247, CENTRE + .247] as const
const EMPTY = { ...MOTORS.laden, pull: 9.35, brake: 20.1, top: 18.5 }

function carton(b: Batch): void {
  b.box(.884, .332, 1.146, 0, 0, 0, KRAFT, LOOK.matte, .016)
  b.box(.092, .338, 1.152, 0, 0, 0, TAPE, LOOK.paint, .003)
  if (distance(b) === 2) return
  for (const e of [-1, 1]) {
    b.at(0, 0, e * .576, e < 0 ? Math.PI : 0, () => {
      b.box(.15, .104, .005, .28, .012, 0, 0xf9ebcb, LOOK.matte, 0)
      if (distance(b)) return
      for (let i = 0; i < 7; i++) b.box(.005 + .003 * (i % 3), .052, .004, .23 + i * .016, .019, .004, INK, LOOK.matte, 0)
      // This way up. Particularly helpful once the car is on its roof.
      b.box(.171, .012, .004, -.27, -.068, 0, INK, LOOK.matte, 0)
      for (const x of [-.31, -.23]) {
        b.box(.014, .096, .004, x, .001, 0, INK, LOOK.matte, 0)
        for (const s of [-1, 1]) b.box(.014, .052, .004, x + s * .015, .041, 0, INK, LOOK.matte, 0, { rz: .74 * s })
      }
    })
    b.box(.004, .042, .146, e * .443, .066, 0, INK, LOOK.matte, .002)
  }
}

function suitcase(b: Batch): void {
  b.box(.636, .238, .808, 0, 0, 0, RED, LOOK.gloss, .052)
  b.box(.643, .023, .816, 0, -.011, 0, BLACK, LOOK.rubber, .011)
  if (distance(b) === 2) return
  for (const e of [-1, 1]) {
    b.box(.042, .056, .024, .179 * e, -.011, -.404, BRASS, LOOK.metal, .006)
    b.box(.022, .025, .061, .093 * e, -.014, -.42, BRASS, LOOK.metal, .007)
    for (const z of [-.331, .331]) b.box(.053, .245, .043, e * .292, 0, z, 0x793331, LOOK.paint, .019)
  }
  b.box(.213, .036, .027, 0, -.014, -.45, BLACK, LOOK.rubber, .011)
  if (distance(b)) return
  for (let i = -2; i <= 2; i++) b.box(.031, .012, .56, .089 * i, .119, 0, 0xd74e3e, LOOK.gloss, .006)
  for (const side of [-1, 1]) {
    b.box(.005, .093, .158, side * .32, .053, .055, 0xfbf1ce, LOOK.matte, 0, { rx: -.17 })
    b.box(.005, .07, .134, side * .323, .053, .055, 0x34788a, LOOK.paint, 0, { rx: -.17 })
    b.cyl(.028, .028, .006, side * .327, .061, .04, 0xffc435, LOOK.paint, 12, { rz: Math.PI / 2 })
  }
}

function straps(b: Batch): void {
  for (const z of BARS) {
    b.box(.654, .012, .043, 0, 1.745, z, WEB, LOOK.paint, .003)
    for (const e of [-1, 1]) {
      b.box(.013, .313, .043, e * .391, 1.601, z, WEB, LOOK.paint, .004, { rz: e * .433 })
      b.box(.013, .354, .043, e * .498, 1.289, z, WEB, LOOK.paint, .004, { rz: e * .249 })
      b.box(.032, .075, .06, e * .482, 1.37, z, 0x65727c, LOOK.metal, .004, { rz: e * .249 })
      b.box(.032, .032, .044, e * .492, 1.368, z, BRASS, LOOK.metal, .003)
    }
  }
}

const PACK = [
  { name: 'Moving box', draw: carton, mass: 12, half: [.442, .166, .573], y: 1.332 },
  { name: 'Suitcase', draw: suitcase, mass: 6, half: [.319, .119, .405], y: 1.621 },
] as const

/** The two parcels ride on the sprung body. After the webbing parts,
 * swap the roof contacts for tumbling bodies with the same dimensions. */
export class RoofRack {
  private readonly contacts: Shape[] = PACK.map(({ half, y }) => ({
    kind: 'box', half, at: [0, y, CENTRE], massless: true,
  }))
  // A box torn loose by a low beam can land back on the crossbars.
  readonly shapes: Shape[] = [
    ...BARS.map((z): Shape => ({ kind: 'box', half: [.647, .0245, .0345], at: [0, 1.14, z], massless: true })),
    ...this.contacts,
  ]
  readonly load = new THREE.Group()
  tune?: string
  get motor() { return this.load.visible ? MOTORS.laden : EMPTY }
  private readonly parcels = PACK.map(({ name, draw, y }) => {
    const mesh = carPart(name, draw)
    mesh.position.set(0, y, CENTRE)
    return mesh
  })
  private readonly ends: THREE.Mesh[] = []
  private readonly loose: Thing[] = []
  private age = 1

  constructor(a: Axles) {
    a.roof = 1.751
    a.chassis.add(this.load, carPart('roof bars', b => {
      for (const z of BARS) {
        b.box(1.295, .049, .069, 0, 1.14, z, BLACK, LOOK.rubber, .016)
        for (const e of [-1, 1]) b.box(.087, .089, .108, e * .574, 1.107, z, BLACK, LOOK.paint, .021)
      }
    }))
    this.load.add(...this.parcels, carPart('luggage straps', straps))
    for (const e of [-1, 1]) {
      const end = carPart('torn straps', b => {
        for (const z of BARS) b.box(.246, .016, .043, .123, 0, z - CENTRE, WEB, LOOK.paint, .006)
      })
      end.position.set(e * .546, 1.167, CENTRE)
      end.rotation.y = e < 0 ? Math.PI : 0
      end.visible = false
      this.ends.push(end)
      a.chassis.add(end)
    }
  }

  reserve(s: Site): void {
    if (this.loose.length) return
    for (const [i, { name, mass, half }] of PACK.entries()) {
      const mesh = this.parcels[i]!
      const parcel = s.add({
        name, mass, value: 0, cover: 'motor', nature: 'loose', at: [0, -42 - i, 0], offstage: true,
        object: solid(mesh.geometry), shapes: [{ kind: 'box', half }], bounce: i ? .33 : .15, friction: .7,
        onStrike: (t, hit) => {
          s.sound.play(i ? 'clatter' : 'paper', { at: t.body.translation(), k: Math.min(.8, hit.speed / 17) })
          return 0
        },
      })
      parcel.remove()
      parcel.body.enableCcd(true)
      this.loose.push(parcel)
    }
  }

  step(h: number): boolean {
    if (this.age >= .65) return false
    const t = this.age = Math.min(.65, this.age + h)
    for (const [i, end] of this.ends.entries()) {
      end.rotation.z = Math.max(-.28, -.17 + 1.6 * Math.cos((21 + i * 5) * t) * (1 - t / .65) ** 3)
    }
    return true
  }

  private attach(t: Thing, packed: boolean): void {
    this.load.visible = packed
    for (const end of this.ends) end.visible = !packed
    for (const shape of this.contacts) t.colliders[t.spec.shapes.indexOf(shape)]!.setEnabled(packed)
    t.spec.axles!.roof = packed ? 1.751 : 1.165
    t.spec.motor = fitMotor(this.motor, { engine: this.tune })
    t.spec.axles!.root.userData.stir++
  }

  reset(t: Thing): void {
    if (this.load.visible) return
    this.age = 1
    this.attach(t, true)
    for (const parcel of this.loose) parcel.remove()
  }

  spill(t: Thing, s: Site, blast = false): void {
    if (!this.load.visible || !this.loose.length) return
    this.attach(t, false)
    this.age = 0
    this.step(0)
    const q = new THREE.Quaternion().copy(t.body.rotation() as THREE.Quaternion)
    const tilt = q.clone().multiply(t.spec.axles!.chassis.quaternion)
    const position = new THREE.Vector3().copy(t.body.translation() as THREE.Vector3)
    const velocity = new THREE.Vector3().copy(t.body.linvel() as THREE.Vector3)
    // A blow from below lifts the whole stack. When the car stops
    // instead, the top case keeps more of its speed and tips forward.
    const slip = blast ? new THREE.Vector3() : t.before.clone().sub(velocity).clampLength(0, 17)
    const tip = new THREE.Vector3(0, 1, 0).applyQuaternion(q).cross(slip)
    s.sound.play('snap', { at: position, k: .93 })
    this.loose.forEach((parcel, i) => {
      const arm = this.parcels[i]!.position.clone().applyQuaternion(tilt)
      const at = position.clone().add(arm)
      const v = new THREE.Vector3(i ? 1.51 : -.39, i ? 2.67 : .89, 0).applyQuaternion(q)
        .add(velocity).addScaledVector(slip, i ? .92 : .67)
      if (t.turning) v.add(arm.crossVectors(t.turning, arm).clampLength(0, 6))
      parcel.appear(at)
      parcel.body.setRotation(tilt, true)
      parcel.body.setLinvel(v, true)
      const spin = new THREE.Vector3(i ? .65 : .3, i ? 1.6 : -.9, i ? -2.4 : 1.2).applyQuaternion(q)
      parcel.body.setAngvel(spin.addScaledVector(tip, i ? .21 : .09), true)
      parcel.sync()
    })
  }
}
