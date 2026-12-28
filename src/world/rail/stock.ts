import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { carriage, RAIL } from './line.ts'
import { across, BRASS, CREAM, forward, IRON, LIVERY, RIM, runningGear } from './running-gear.ts'

const MAROON = 0x611c2a, WOOD = 0x824c2a
const UP = new THREE.Vector3(0, 1, 0)
const LEAD = 3.86, BACK = -3.473
export const NOSE = LEAD + 2.13, TAIL = BACK - 1.662
const halfPi = Math.PI / 2

/** Garden Halt's little six-coupled engine. The driver sits in the
 * open tender, with a handrail either side of the firing plate. */
function engine(o: THREE.Group, shapes: Shape[]) {
  const b = new Batch()
  b.box(1.374, .112, 3.663, 0, .297, -.057, LIVERY, LOOK.gloss, .026)
    .box(1.381, .023, 3.669, 0, .267, -.057, BRASS, LOOK.metal, .009)
    .box(1.423, .244, .116, 0, .149, 1.754, LIVERY, LOOK.paint, .023)
    .box(1.291, .078, .118, 0, -.265, 2.075, IRON, LOOK.metal, .009)
  // Pilot grille slants down to the rails.
  for (let j = -7; j <= 7; ++j) b.box(.041, .595, .042, j * .088, -.031, 1.931, IRON, LOOK.metal, .008, { rx: -.548 })
  // Boiler, stack and working headlamp.
  b.cyl(.391, .391, 1.857, 0, .694, .47, LIVERY, LOOK.gloss, 26, forward)
    .cyl(.413, .413, .483, 0, .694, 1.159, IRON, LOOK.metal, 26, forward)
    .cyl(.328, .328, .09, 0, .694, 1.433, 0x201f2a, LOOK.metal, 21, forward)
    .ring(.256, .019, 0, .694, 1.478, RIM, LOOK.metal)
    .cyl(.13, .13, .045, 0, .694, 1.502, BRASS, LOOK.metal, 21, forward)
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    b.cyl(.022, .022, .045, Math.sin(a) * .366, .694 + Math.cos(a) * .366, 1.42, BRASS, LOOK.metal, 7, forward)
  }
  for (const z of [-.212, .32, .916]) b.ring(.392, .024, 0, .694, z, BRASS, LOOK.metal, {}, 24)
  b.spin([[.163, 0], [.167, .098], [.124, .131], [.142, .231], [.298, .559], [.302, .594],
    [.199, .714], [.112, .731], [.105, .678]], 0, 1.036, 1.091, IRON, LOOK.metal, 19)
    .cyl(.302, .302, .033, 0, 1.618, 1.091, BRASS, LOOK.metal, 19)
    .cyl(.172, .164, .205, 0, 1.134, -.051, LIVERY, LOOK.gloss, 14)
    .ball(.173, 0, 1.237, -.051, BRASS, LOOK.metal, { s: [1, .51, 1] })
    .cyl(.075, .156, .204, 0, 1.235, .511, BRASS, LOOK.metal, 12)
    .cyl(.141, .141, .031, 0, 1.144, .511, MAROON, LOOK.matte, 12)
    .box(.377, .4, .31, 0, 1.216, 1.482, LIVERY, LOOK.gloss, .044)
    .cyl(.178, .178, .083, 0, 1.216, 1.659, BRASS, LOOK.metal, 18, forward)
    .cyl(.144, .144, .038, 0, 1.216, 1.711, 0xffe5a2, LOOK.lamp, 18, forward)
  const n = sign(['6'], .136, .151, { bg: '#5f1d26', ink: '#ffe2a2', res: 410 })
  n.position.set(0, .694, 1.529)
  o.add(n)
  // Cab windows are open. The lower part hides the firebox.
  b.box(1.201, .682, .877, 0, .656, -.673, LIVERY, LOOK.gloss, .064)
    .box(1.386, .091, 1.062, 0, 1.553, -.643, MAROON, LOOK.gloss, .027)
    .box(1.399, .042, 1.07, 0, 1.501, -.643, BRASS, LOOK.metal, .016)
    .box(.103, .525, .121, 0, 1.225, -.281, LIVERY, LOOK.gloss, .012)
    .box(1.295, .084, .961, 0, .035, -1.472, IRON, LOOK.metal, .009)
    .box(1.265, .482, .507, 0, .231, -1.696, MAROON, LOOK.gloss, .034)
    .box(1.297, .117, .587, 0, .504, -1.692, 0x393039, LOOK.rubber, .052)
  for (const e of [-1, 1]) {
    const x = e * .552
    for (const z of [-1.027, -.295]) b.box(.101, .587, .114, x, 1.24, z, LIVERY, LOOK.gloss, .013)
    b.box(.118, .051, .911, x, 1.005, -.668, CREAM, LOOK.gloss, .011)
    b.box(.111, .526, .847, x, .279, -1.496, LIVERY, LOOK.gloss, .016)
    b.cyl(.023, .023, 1.861, e * .47, .739, .6, BRASS, LOOK.metal, 8, forward)
    for (const z of [.136, .643, 1.281]) b.cyl(.019, .019, .158, e * .423, .739, z, RIM, LOOK.metal, 8, across)
    b.pipe([[x, .345, -.311], [x, .531, .136], [x, .403, .874], [x, .417, 1.419]], .031, BRASS, LOOK.metal, 12)
    b.box(.076, .045, .751, e * .589, .041, -1.525, BRASS, LOOK.metal, .005)
    b.cyl(.079, .079, .173, e * .504, .159, 1.84, IRON, LOOK.metal, 11, forward)
    const crest = sign(['SHORT LINE', 'Nº 6'], .773, .362, { bg: '#691d27', border: '#f9d17b', ink: '#fff5ce', res: 202 })
    crest.position.set(e * .609, .683, -.668)
    crest.rotation.y = e * halfPi
    o.add(crest)
  }
  shapes.push({ kind: 'box', half: [.679, .268, 1.863], at: [0, .102, -.068] },
    { kind: 'box', half: [.651, .587, .71], at: [0, .966, -.944] },
    { kind: 'post', axis: 'z', r: .41, h: 1.856, at: [0, .694, .564] },
    { kind: 'post', r: .219, h: .765, at: [0, 1.361, 1.091] },
    { kind: 'box', half: [.211, .259, .165], at: [0, 1.175, 1.47] },
    { kind: 'box', half: [.651, .248, .079], at: [0, -.042, 1.931], rx: -.548 })
  o.add(b.mesh())
}

function coach(o: THREE.Group, shapes: Shape[]) {
  const b = new Batch()
  b.box(1.564, .099, 3.119, 0, .004, 0, WOOD, LOOK.wood, .019)
    .box(1.759, .089, 3.296, 0, 1.929, 0, MAROON, LOOK.gloss, .034)
    .box(1.781, .062, 3.317, 0, 1.876, 0, CREAM, LOOK.gloss, .022)
  for (const z of [-1.428, -.424, .571]) {
    b.box(1.437, .418, .441, 0, .251, z + .176, 0x185952, LOOK.paint, .027)
      .box(1.45, .096, .517, 0, .491, z + .198, WOOD, LOOK.wood, .021)
      .box(1.453, .586, .093, 0, .747, z - .044, WOOD, LOOK.wood, .029, { rx: -.092 })
  }
  for (const e of [-1, 1]) {
    const x = e * .757
    for (const z of [-1.457, -.452, .552, 1.46]) {
      b.cyl(.037, .04, 1.844, x, .945, z, BRASS, LOOK.metal, 9)
      b.cyl(.061, .057, .841, x, .436, z, LIVERY, LOOK.gloss, 8)
      b.cyl(.086, .041, .142, x, 1.791, z, CREAM, LOOK.gloss, 9)
    }
    b.box(.071, .457, 3.074, x, .244, 0, LIVERY, LOOK.gloss, .014)
      .box(.076, .028, 3.081, x, .396, 0, CREAM, LOOK.gloss, .007)
    for (let j = 0; j < 3; j++) {
      const z = j - .951
      b.cyl(.031, .031, .986, x, .821, z, BRASS, LOOK.metal, 9, forward)
      b.box(.074, .361, .794, x, .615, z, MAROON, LOOK.gloss, .016)
      b.box(.076, .257, .698, x, .62, z, LIVERY, LOOK.gloss, .008)
    }
    b.cyl(.033, .033, 1.52, 0, .818, e * 1.451, BRASS, LOOK.metal, 9, across)
  }
  o.add(b.mesh())
  shapes.push({ kind: 'box', half: [.816, .596, 1.544], at: [0, .425, 0] },
    { kind: 'box', half: [.883, .079, 1.65], at: [0, 1.92, 0] })
  for (const side of [-1, 1]) for (const z of [-1.455, -.45, .55, 1.45]) {
    shapes.push({ kind: 'box', half: [.046, .481, .046], at: [side * .757, 1.435, z], massless: true })
  }
}

export class Stock {
  readonly body: Thing
  private readonly offset: number
  private readonly base: number
  private readonly run: (metres: number) => void
  private readonly next = new THREE.Vector3()
  private readonly q = new THREE.Quaternion()
  private metres = 0
  private drawn = 0
  constructor(s: Site, locomotive: boolean) {
    const object = new THREE.Group(), shapes: Shape[] = []
    object.userData.stir = 0
    this.offset = locomotive ? LEAD : BACK
    this.base = locomotive ? 1.074 : .867
    this.run = runningGear(object, locomotive)
    if (locomotive) engine(object, shapes)
    else coach(object, shapes)
    const { x, z, yaw } = carriage(this.offset, this.base)
    this.body = s.add({ nature: 'moved', name: locomotive ? 'Short Line No. 6' : 'Observation car',
      object, shapes, at: [x, RAIL.deck, z], ry: yaw, value: locomotive ? 8700 : 2800,
      cover: 'motor', grip: locomotive ? 2350 : 1370, mass: locomotive ? 960 : 440, wilful: true })
  }
  move(distance: number, h: number) {
    const { x, z, yaw } = carriage(distance + this.offset, this.base)
    const t = this.body
    this.next.set(x, RAIL.deck, z)
    t.before.copy(this.next).sub(t.body.translation()).multiplyScalar(1 / h)
    t.body.setNextKinematicTranslation(this.next)
    t.body.setNextKinematicRotation(this.q.setFromAxisAngle(UP, yaw))
    this.metres = distance
  }
  draw(): void {
    if (this.metres === this.drawn) return
    this.run(this.metres)
    this.drawn = this.metres
  }
  reset(): void {
    this.drawn = this.metres = 0
    this.body.before.setScalar(0)
    this.run(0)
  }
}
