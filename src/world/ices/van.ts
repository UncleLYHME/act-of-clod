import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import type { Batch } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing, ThingSpec } from '../../physics/thing.ts'
import { MOTORS } from '../cars/motors.ts'
import { carPart, distance } from '../cars/views.ts'
import { followCap, plunger } from '../plunger.ts'
import { delivery, vanCab } from '../vehicles.ts'
import { QUAYSIDE } from './bays.ts'
import { CREAM, cornet, MINT, NAVY, ROSE, TOFFEE } from './cornet.ts'

const HEIGHT = .439, BACK = -2.058, CHROME = 0xb8c8c4, PINK = 0xff8592
const face = { rx: Math.PI / 2 }
export const HATCH = -.611

function coachwork(b: Batch): void {
  vanCab(b, MINT, '1CE5')
  b.box(1.96, .259, 2.667, 0, .269, -.557, CREAM, LOOK.gloss, .052)
    .box(1.924, .957, 2.712, 0, .855, -.561, CREAM, LOOK.gloss, .079)
    .box(1.991, .163, 2.721, 0, 1.376, -.57, ROSE, LOOK.gloss, .064)
    .box(1.959, .146, 2.731, 0, 1.478, -.573, CREAM, LOOK.gloss, .066)
    .box(1.893, .055, 2.587, 0, 1.548, -.57, ROSE, LOOK.gloss, .022)
    .box(1.893, .311, .141, 0, 1.602, .555, NAVY, LOOK.paint, .053)
    .box(.887, .156, .578, 0, 1.628, -1.376, CHROME, LOOK.metal, .041)
  for (let i = -3; i <= 3; i++) b.box(.703, .035, .031, 0, 1.707, -1.376 + i * .06, NAVY, LOOK.rubber, .005)
  b.at(0, 1.581, -.241, 0, () => cornet(b, !distance(b)), .766)
  b.cyl(.179, .214, .124, 0, 1.606, -.241, NAVY, LOOK.metal, 16)
    .cyl(.188, .174, .044, 0, 1.678, -.241, 0xffc246, LOOK.gloss, 16)
  for (const e of [-1, 1]) {
    // The two speakers are aimed towards the pavements.
    b.cyl(.134, .038, .331, .682 * e, 1.691, -.151, CREAM, LOOK.gloss, 18, { rz: -e * 1.49 })
      .cyl(.105, .11, .024, .847 * e, 1.708, -.151, NAVY, LOOK.rubber, 18, { rz: -e * 1.49 })
      .cyl(.039, .062, .057, .867 * e, 1.71, -.151, CHROME, LOOK.metal, 8, { rz: -e * 1.49 })
      .box(.093, .154, .084, .569 * e, 1.618, -.151, NAVY, LOOK.metal, .007)
    b.at(.96 * e, .406, HATCH, e * Math.PI / 2, () => {
      b.box(2.623, .077, .066, 0, -.26, 0, ROSE, LOOK.gloss, .007)
        .box(2.26, .948, .03, 0, .459, .009, NAVY, LOOK.metal, .04)
        .box(2.153, .779, .03, 0, .468, .026, 0x21394b, LOOK.gloss, .03)
        .box(2.376, .062, .218, 0, -.015, .066, CHROME, LOOK.metal, .016)
        .box(2.384, .043, .042, 0, -.028, .167, ROSE, LOOK.gloss, .014)
      // The machine, lamp, spare wafers and three syrup pumps behind the shutter.
      b.box(1.967, .079, .071, 0, .776, .056, 0xffda86, LOOK.lamp, .014)
        .box(.75, .354, .061, 0, .562, .071, CHROME, LOOK.metal, .025)
        .box(.648, .168, .046, 0, .537, .112, 0x167874, LOOK.gloss, .021)
        .cyl(.041, .051, .106, 0, .375, .13, NAVY, LOOK.metal, 10)
        .cyl(.082, .097, .046, 0, .039, .107, NAVY, LOOK.rubber, 14)
        .cyl(.091, .091, .019, 0, .062, .107, CHROME, LOOK.metal, 14)
      if (!distance(b)) {
        for (let i = -1; i <= 1; i++) {
          const x = i * .148
          b.cyl(.047, .047, .046, x, .534, .144, i ? CREAM : ROSE, LOOK.gloss, 10, face)
          b.cyl(.065, .064, .283, .733 + x, .185, .101,
            i === 0 ? TOFFEE : i > 0 ? ROSE : MINT, LOOK.gloss, 10)
            .cyl(.019, .029, .077, .733 + x, .36, .101, CHROME, LOOK.metal, 7)
            .box(.077, .035, .073, .711 + x, .401, .101, CREAM, LOOK.gloss, .005)
          for (let j = 0; j < 4 + i; j++) b.cyl(.073, .025, .134, -.734 + x, .117 + j * .062, .096,
            j % 2 ? 0xf1b963 : 0xe58e3e, LOOK.matte, 10)
        }
      }
    })
  }
  b.at(0, 0, -1.92, Math.PI, () => {
    b.box(1.66, .642, .042, 0, .884, 0, MINT, LOOK.gloss, .042)
      .box(1.181, .382, .064, 0, .924, .041, ROSE, LOOK.gloss, .043)
      .box(.564, .061, .027, 0, 1.276, .017, 0xc83032, LOOK.gloss, .009)
      .cyl(.204, .236, .089, 0, HEIGHT, .033, NAVY, LOOK.rubber, 20, face)
      .cyl(.168, .179, .057, 0, HEIGHT, .082, 0xffbd38, LOOK.metal, 20, face)
    for (const e of [-1, 1]) {
      b.at(e * .691, .592, .081, 0, () => cornet(b, false), .481)
      for (let i = 0; i < 5; i++) b.box(.349, .025, .032, e * .434, .259 + i * .057, .013, NAVY, LOOK.metal, .006)
    }
  })
}

function shutter() {
  return carPart('van shutter', b => {
    b.box(2.23, .814, .044, 0, -.407, 0, CREAM, LOOK.gloss, .025)
    for (let i = -5; i <= 5; i++) {
      const x = i * .202
      b.box(.202, .24, .034, x, -.104, .027, i % 2 ? PINK : ROSE, LOOK.gloss, .014)
        .cyl(.101, .101, .034, x, -.207, .027, i % 2 ? PINK : ROSE, LOOK.gloss, 16, face)
    }
    for (let j = 1; j <= 5; j++) b.box(2.154, .023, .017, 0, -.309 - j * .083, .023, 0xe7c495, LOOK.matte, 0)
    b.box(2.279, .077, .071, 0, -.801, .022, NAVY, LOOK.gloss, .016)
      .box(.417, .046, .064, 0, -.743, .048, CHROME, LOOK.metal, .012)
  })
}

/** Each shutter swings up to form an awning. The bell is operable
 * from the back, clear of the queue and either cab door. */
export class IcesVan {
  readonly spec: ThingSpec
  readonly cap = plunger('BELL')
  readonly shutters = [shutter(), shutter()]
  private readonly local = new THREE.Vector3()
  private readonly inverse = new THREE.Quaternion()
  private age = 1
  private open = false

  constructor(ring: () => void) {
    const body = carPart('ice cream van', coachwork)
    const rear = sign(['SPLIT', 'SECOND'], 1.11, .344,
      { ink: '#fff7dc', bg: '#db2251', border: '#ffcb8a', backlit: true, res: 296 })
    rear.position.set(0, .924, -1.997)
    rear.rotation.y = Math.PI
    const name = sign(['SPLIT SECOND ICES'], 1.791, .258,
      { ink: '#ffefc9', bg: '#193855', border: '#f87588', backlit: true, res: 236 })
    name.position.set(0, 1.604, .632)
    this.shutters.forEach((panel, i) => {
      const e = i ? 1 : -1
      panel.position.set(e * 1.154, 1.252, HATCH)
      panel.rotation.set(0, e * Math.PI / 2, 0, 'YXZ')
      const text = sign(['ICE CREAM'], 1.39, .301, { ink: '#bd174b', bg: '#fff1ce', res: 238 })
      text.position.set(0, -.512, .038)
      panel.add(text)
    })
    this.cap.position.set(0, HEIGHT, BACK)
    this.cap.rotation.y = Math.PI
    body.add(rear, name, this.cap, ...this.shutters)
    const spec = delivery([QUAYSIDE.x, .015, QUAYSIDE.z], QUAYSIDE.yaw,
      { name: 'Ice cream van', color: MINT, band: ROSE, value: 1750, motor: MOTORS.ices }, body, [
        { kind: 'box', half: [.981, 1.01, 1.35], at: [0, .53, -.55] },
        { kind: 'box', half: [.21, .169, .24], at: [0, 1.71, -.241], massless: true },
        { kind: 'box', half: [.147, .148, .095], at: [0, HEIGHT, BACK + .041], massless: true },
      ])
    spec.axles!.roof = 2.391
    this.spec = {
      ...spec,
      plunger: (t, p) => this.bell(t, p) ? followCap(t, this.cap) : undefined,
      onSmack: () => { if (this.age > .3) { this.age = 0; ring() } },
      onReset: () => { this.age = 1; this.pose(0, 0) },
    }
  }

  private bell(t: Thing, p: THREE.Vector3): boolean {
    this.local.copy(p).sub(t.body.translation()).applyQuaternion(this.inverse.copy(t.body.rotation()).invert())
    return Math.hypot(this.local.x, this.local.y - HEIGHT) < .162 && Math.abs(this.local.z - BACK) < .104
  }

  private pose(side: number, opening: number): void {
    this.open = opening > 0
    this.shutters.forEach((panel, i) => {
      const k = (i ? 1 : -1) === side ? opening : 0
      panel.rotation.x = -1.516 * THREE.MathUtils.smoothstep(k, 0, 1)
    })
    this.cap.position.z = BACK + .061 * clamp(Math.min(this.age / .059, 1 - (this.age - .063) / .17))
    this.spec.object!.userData.stir++
  }

  step(h: number, side: number, k: number): void {
    if (this.age <= .3 || this.open || side) {
      this.age += h
      this.pose(side, k)
    }
  }
}
