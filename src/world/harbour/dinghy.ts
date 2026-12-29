import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { followCap, plunger } from '../plunger.ts'
import { BERTH } from './winch.ts'

const OCHRE = 0xf6ab18, CREAM = 0xfff3cb, STEM = 0x273244, GREEN = 0x08615e, WOOD = 0xa4592f
const CROSS = { rx: Math.PI / 2 }, SIDE = { rz: Math.PI / 2 }
const BUTTON = -1.096, HEIGHT = 1.227
export const TACKLE = { x: 1.188, z: 1.138, y: .624 }
const PLAN = [[0, -2.384], [.43, -2.234], [.801, -1.911], [1, -1.381], [1.091, -.57],
  [1.106, .48], [1.072, 1.23], [.966, 1.892], [.887, 2.012]] as const

/** Place the transom flush with the boarding ramp. The rolled gunwale
 * tapers down to it, leaving a doorway between the two quarter knees. */
function shell(b: Batch): Shape {
  function rim(scale: number, y: number, rise = 0, transom = y) {
    const port = PLAN.map(([x, z], i) => new THREE.Vector3(-x * scale,
      i === PLAN.length - 1 ? transom : y + rise * Math.max(0, -.374 * z) ** 2, z * scale))
    return port.concat(port.slice(1).reverse().map(p => new THREE.Vector3(-p.x, p.y, p.z)))
  }
  function lap(a: THREE.Vector3[], c: THREE.Vector3[], color: number) {
    const g = new THREE.BufferGeometry(), p: number[] = []
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      for (const point of [a[i], a[j], c[j], c[j], c[i], a[i]]) p.push(...point!.toArray())
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    g.computeVertexNormals()
    b.put(g, color, LOOK.gloss)
  }
  const sole = rim(.748, -.619), keel = rim(.869, -.456), stripe = rim(.918, -.303)
  const lower = rim(.942, -.241), deck = rim(.977, 0), rail = rim(1, .393, .163, .039)
  const strake = rim(1.013, .46, .163, .056), top = rim(1, .504, .163, .069)
  const inwale = rim(.901, .48, .163, .054), boards = rim(.889, 0)
  lap(rim(0, -.624), sole, STEM)
  lap(sole, keel, STEM)
  lap(keel, stripe, GREEN)
  lap(stripe, lower, CREAM)
  lap(lower, deck, OCHRE)
  lap(deck, rail, OCHRE)
  lap(rail, strake, STEM)
  lap(strake, top, OCHRE)
  lap(top, inwale, CREAM)
  lap(inwale, boards, 0xe89214)
  lap(boards, rim(0, 0), WOOD)
  return { kind: 'hull', points: [...sole, ...keel, ...deck] }
}

function fittings(b: Batch, shapes: Shape[]): void {
  for (let i = -4; i <= 4; i++) {
    const length = [3.93, 3.91, 3.76, 3.638, 3.22][Math.abs(i)]!
    b.box(.184, .033, length, .196 * i, .004, 1.805 - length / 2, i % 2 ? 0xbd753a : 0xd2914e, LOOK.wood, .004)
    for (const z of [-1.18, .44, 1.59]) b.cyl(.014, .014, .007, .196 * i, .021, z, STEM, LOOK.metal, 7)
  }
  b.box(1.72, .053, .204, 0, .039, 1.896, CREAM, LOOK.rubber, .014)
  for (const side of [-1, 1]) {
    shapes.push({ kind: 'box', half: [.087, .252, 1.728], at: [side * .986, .246, .055] })
    // Two moulded strakes continue round the narrowing bow.
    for (const y of [-.129, -.047]) {
      const size = .983 + y * .138
      b.pipe(PLAN.slice(1, -1).map(([x, z]) => [x * size * side, y, z * size]), .023, 0xffbd2c, LOOK.gloss, 6)
    }
    // One clipped oar and two fenders on each side.
    b.cyl(.034, .034, 2.74, side * .864, .344, .038, WOOD, LOOK.wood, 10, CROSS)
    b.box(.071, .17, .717, side * .864, .344, 1.097, CREAM, LOOK.wood, .034)
    b.box(.075, .171, .122, side * .864, .344, 1.29, 0xd43025, LOOK.paint, .012)
    for (const z of [-.802, .604]) {
      b.cyl(.072, .069, .09, side * .864, .344, z, STEM, LOOK.metal, 8, CROSS)
      b.cyl(.081, .098, .412, side * 1.121, .107, z, CREAM, LOOK.rubber, 10)
      b.cyl(.094, .098, .108, side * 1.121, .003, z, GREEN, LOOK.rubber, 10)
      b.pipe([[side, .5, z], [side * 1.102, .53, z], [side * 1.121, .301, z]], .014, WOOD, LOOK.wood, 5)
    }
    b.box(.156, .058, .246, side * .903, .551, 1.704, STEM, LOOK.metal, .017)
    b.box(.166, .255, .178, side * .981, .593, -1.401, STEM, LOOK.rubber, .053)
    b.cyl(.08, .08, .12, side * .981, .705, -1.401, side > 0 ? 0x08fa9d : 0xff3322, LOOK.lamp, 12)
    b.cyl(.089, .089, .033, side * .981, .777, -1.401, STEM, LOOK.metal, 12)
  }
  // The twin webbing slings run continuously underneath the keel.
  const { x, y, z } = TACKLE
  for (const k of [-z, z]) {
    b.box(1.603, .042, .168, 0, -.636, k, 0xca321f, LOOK.rubber, 0)
    for (const e of [-1, 1]) {
      b.box(.039, .44, .168, e * .942, -.469, k, 0xca321f, LOOK.rubber, 0, { rz: -.79 * e })
      b.box(.039, .912, .168, e * 1.134, .132, k, 0xda4225, LOOK.rubber, 0, { rz: -.123 * e })
      b.ring(.094, .024, e * x, y, k, 0x495563, LOOK.metal, { ry: Math.PI / 2 }, 12)
    }
  }
  b.box(1.51, .43, .728, 0, .234, -1.588, OCHRE, LOOK.paint, .069)
    .box(1.586, .081, .754, 0, .49, -1.591, CREAM, LOOK.gloss, .039)
    .box(.791, .997, .447, 0, .974, -1.471, GREEN, LOOK.gloss, .061)
    .box(.868, .064, .546, 0, 1.498, -1.469, WOOD, LOOK.wood, .021)
    .box(.816, .058, .447, 0, .946, -1.458, CREAM, LOOK.paint, .018)
    .cyl(.213, .23, .084, 0, HEIGHT, -1.21, 0xf3bc48, LOOK.metal, 32, CROSS)
    .cyl(.169, .19, .074, 0, HEIGHT, -1.155, STEM, LOOK.rubber, 24, CROSS)
    .cyl(.047, .047, .703, 0, .295, -.957, 0xe4b373, LOOK.metal, 12, SIDE)
  for (const e of [-1, 1]) {
    b.box(.105, .336, .44, .337 * e, .164, -1.139, GREEN, LOOK.gloss, .03)
    for (const y of [1.072, 1.373]) b.cyl(.025, .025, .026, e * .305, y, -1.24, CREAM, LOOK.metal, 10, CROSS)
  }
  shapes.push({ kind: 'box', half: [.749, .243, .379], at: [0, .241, -1.591] },
    { kind: 'box', half: [.398, .758, .23], at: [0, .758, -1.473] },
    { kind: 'box', half: [.381, .176, .176], at: [0, .176, -1.087] },
    { kind: 'post', r: .144, h: .146, axis: 'z', at: [0, HEIGHT, BUTTON - .024] })
}

export class Dinghy {
  readonly body: Thing
  readonly key = plunger('LIFT')
  private age = 1

  constructor(s: Site, push: () => void) {
    const object = new THREE.Group(), b = new Batch(), shapes = [shell(b)]
    fittings(b, shapes)
    for (const e of [-1, 1]) {
      const badge = sign(['C 07'], .68, .189, { bg: '#132f49', ink: '#fff1c2', border: '#e7b238', res: 213 })
      badge.position.set(e * 1.101, .194, -.078)
      badge.rotation.y = e * Math.PI / 2
      object.add(badge)
    }
    this.key.position.set(0, HEIGHT, BUTTON)
    object.add(b.mesh(), this.key)
    object.userData.stir = 0
    this.body = s.add({
      name: 'The Write-Off', at: [BERTH.land, BERTH.blocks, BERTH.z], nature: 'moved', object, shapes,
      mass: 448, grip: Infinity, wilful: true, value: 1310, cover: 'motor',
      plunger: (_, at) => this.onButton(at) ? followCap(this.body, this.key) : undefined,
      onSmack: (_, hit) => {
        if (!this.onButton(hit.at) || this.age < .24) return
        this.age = 0
        s.sound.play('tick', { at: hit.at })
        push()
      },
      onReset: () => { this.age = 1; this.key.position.z = BUTTON; object.userData.stir++ },
    })
  }

  onButton(at: THREE.Vector3): boolean {
    const p = this.body.body.translation(), d = at.z - p.z - BUTTON
    return this.body.state === 'home' && d > -.095 && d < .061 && Math.hypot(at.x - p.x, at.y - p.y - HEIGHT) < .153
  }

  step(h: number): void {
    if (this.age >= .24) return
    this.age += h
    this.key.position.z = BUTTON - .061 * clamp(Math.min(this.age / .061, 1 - (this.age - .061) / .16))
    this.body.spec.object!.userData.stir++
  }
}
