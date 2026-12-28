import * as THREE from 'three'
import { Batch, prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape, Strike, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { Lines } from './lines.ts'
import { Swing } from '../peal.ts'
import { flag } from '../flag.ts'
import { LIGHT, TIDE, WHARF } from './chart.ts'
import type { Water } from './water.ts'

const CREAM = 0xfff1d1, TEAK = 0x995936, GLASS = 0x286183, ROPE = 0xdec8a1, TRIM = 0x183750
const PAINT = [0xe55934, 0x1c8c85, 0xe1ae38, 0x4273ac, 0xa43d33, 0x214668]
const RIBS = [[-.62, -2.6], [-.91, -1.67], [-1.02, -.47], [-.98, .77], [-.73, 1.93], [-.36, 2.7], [0, 3.04]] as const

function rim(scale: number, y: number): THREE.Vector3[] {
  const side = RIBS.map(([x, z]) => new THREE.Vector3(x * scale, y, z * scale))
  return [...side, ...side.slice(0, -1).reverse().map(p => new THREE.Vector3(-p.x, y, p.z))]
}

/** Shaped chines and a rubbing strake follow the same ribs as the solid
 * hull. The deck is flat enough to jump on and walk around the mast. */
function hull(b: Batch, tint: number): Shape {
  const keel = rim(.71, -.393), top = rim(1, .48)
  function panel(points: number[], color: number) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    g.computeVertexNormals()
    b.put(g, color, LOOK.gloss)
  }
  function strip(a: THREE.Vector3[], c: THREE.Vector3[], color: number) {
    const p: number[] = []
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      for (const corner of [a[i], a[j], c[j], c[j], c[i], a[i]]) p.push(...corner!.toArray())
    }
    panel(p, color)
  }
  const draft = rim(.91, .1), line = rim(.935, .184), trim = rim(1.007, .407)
  strip(keel, draft, TRIM)
  strip(draft, line, CREAM)
  strip(line, trim, tint)
  strip(trim, top, TEAK)
  for (const ring of [keel.slice().reverse(), top]) {
    const p: number[] = []
    for (let i = 0; i < ring.length; i++) p.push(...ring[i]!.toArray(), ...ring[(i + 1) % ring.length]!.toArray(), 0, ring[0]!.y, 0)
    panel(p, ring === top ? CREAM : TRIM)
  }
  const guard = rim(.94, .558)
  strip(top, guard, CREAM)
  strip(guard, rim(.865, .486), TEAK)
  return { kind: 'hull', points: [...keel, ...top] }
}

function yacht(sail: boolean, tint: number, phase: number): [THREE.Group, Shape[]] {
  const g = new THREE.Group(), b = new Batch(), shapes: Shape[] = [hull(b, tint)]
  const roof = sail ? 1.079 : 1.817
  b.box(1.47, .43, 1.68, 0, .676, .282, CREAM, LOOK.gloss, .064)
  if (!sail) {
    b.box(1.31, .85, 1.47, 0, 1.312, .31, GLASS, LOOK.gloss, .072)
    for (const e of [-1, 1]) for (const k of [-1, 0, 1]) {
      b.box(.097, .88, .104, e * .63, 1.308, .31 + .71 * k, CREAM, LOOK.paint, .014)
    }
  }
  b.box(1.536, .147, 1.86, 0, roof - .073, .32, tint, LOOK.gloss, .062)
  b.box(1.45, .063, 1.72, 0, roof + .023, .32, CREAM, LOOK.paint, .02)
  shapes.push({ kind: 'box', half: [.733, (roof - .42) / 2, .85], at: [0, (roof + .51) / 2, .31] })
  for (const e of [-1, 1]) {
    for (const k of [-1, 0, 1]) {
      b.cyl(.106, .106, .035, .735 * e, .717, .26 + k * .452, GLASS, LOOK.gloss, 10, { rz: Math.PI / 2 })
    }
    for (const z of [-1.35, 1.2]) {
      b.cyl(.083, .089, .388, e * .99, .332, z, CREAM, LOOK.rubber, 9)
      b.cyl(.085, .085, .081, e * .99, .203, z, tint, LOOK.rubber, 9)
      b.pipe([[e * .85, .521, z], [e * .988, .572, z], [e * .99, .49, z]], .013, ROPE, LOOK.wood, 5)
    }
    b.box(.163, .067, .087, e * .284, .583, 2.24, TRIM, LOOK.metal, 0)
    b.box(.163, .067, .087, e * .46, .583, -2.24, TRIM, LOOK.metal, 0)
  }
  b.box(1.374, .175, .55, 0, .572, -1.712, TEAK, LOOK.wood, .028)
  b.box(1.196, .092, .44, 0, .683, -1.712, tint, LOOK.rubber, .037)
  shapes.push({ kind: 'box', half: [.684, .127, .266], at: [0, .601, -1.712] })
  const height = sail ? 6.72 : 3.07
  b.cyl(.035, .072, height - roof, 0, (height + roof) / 2, .51, 0xb9b6a8, LOOK.metal, 9)
  shapes.push({ kind: 'post', r: .062, h: height - roof, at: [0, (height + roof) / 2, .51] })
  if (sail) {
    b.cyl(.081, .106, 2.67, 0, 1.955, -.81, TEAK, LOOK.wood, 9, { rx: Math.PI / 2 })
    b.cyl(.148, .091, 2.42, 0, 2.057, -.851, CREAM, LOOK.matte, 10, { rx: Math.PI / 2 })
    for (const z of [-1.73, -.9, -.12]) b.cyl(.157, .161, .058, 0, 2.05, z, tint, LOOK.paint, 9, { rx: Math.PI / 2 })
    b.box(1.396, .044, .067, 0, 4.18, .5, CREAM, LOOK.paint, 0)
    for (const e of [-1, 1]) {
      b.pipe([[e * .87, .526, -.04], [e * .68, 4.206, .49], [0, height - .16, .51]], .014, ROPE, LOOK.wood, 4)
    }
    b.pipe([[0, .54, -2.43], [0, height - .16, .51], [0, .534, 2.78]], .014, ROPE, LOOK.wood, 4)
    shapes.push({ kind: 'box', half: [.106, .124, 1.27], at: [0, 2.026, -.821] })
  } else {
    b.ring(.239, .076, 0, 1.37, -.47, 0xfc5424, LOOK.rubber, {}, 14)
    for (const e of [-1, 1]) b.box(.125, .156, .15, 0, 1.37 + .233 * e, -.47, CREAM, LOOK.paint, 0)
    b.cyl(.177, .185, .396, -.48, 2.063, .78, TRIM, LOOK.metal, 8)
    b.cyl(.187, .191, .125, -.48, 2.159, .78, tint, LOOK.paint, 8)
  }
  b.ball(.082, 0, height, .51, 0xffda92, LOOK.lamp)
  const pennant = flag(.884, .448, tint, phase, .97)
  pennant.position.set(.042, height - .345, .51)
  pennant.rotation.y = -phase + .76
  g.add(b.mesh(), pennant)
  return [g, shapes]
}

function marker(red: boolean): [THREE.Group, Shape[]] {
  const g = new THREE.Group(), tint = red ? 0xe6402f : 0x097e60
  g.add(prototype('channel-' + tint, b => {
    b.cyl(.49, .325, .53, 0, -.026, 0, tint, LOOK.gloss, 12)
    b.cyl(.524, .524, .144, 0, .034, 0, TRIM, LOOK.rubber, 12)
    b.cyl(.263, .406, .446, 0, .415, 0, tint, LOOK.gloss, 12)
    b.cyl(.322, .364, .116, 0, .45, 0, CREAM, LOOK.paint, 12)
    b.cyl(.316, .319, .056, 0, .536, 0, tint, LOOK.gloss, 12)
    for (const e of [-1, 1]) b.cyl(.033, .033, 1.05, e * .182, 1.158, 0, tint, LOOK.metal, 6)
    b.cyl(.24, .24, .094, 0, 1.65, 0, tint, LOOK.metal, 10)
    b.cyl(.156, .183, .224, 0, 1.8, 0, red ? 0xff3516 : 0x44fd98, LOOK.lamp, 10)
    b.ball(.124, 0, 1.181, 0, 0xc58938, LOOK.metal)
    b.cyl(.115, .205, .255, 0, 1.072, 0, 0xe0b054, LOOK.metal, 10)
    b.cyl(.026, .026, .45, 0, 1.409, 0, TRIM, LOOK.metal, 6)
  }))
  const clapper = prototype('buoy-clapper', b => {
    b.cyl(.018, .018, .307, 0, -.151, 0, TRIM, LOOK.metal, 6)
    b.ball(.056, 0, -.333, 0, 0xbc8236, LOOK.metal)
  })
  clapper.position.y = 1.236
  g.add(clapper)
  return [g, [
    { kind: 'post', r: .49, h: .522, at: [0, -.022, 0] },
    { kind: 'post', r: .367, h: .181, at: [0, .318, 0] },
    { kind: 'post', r: .319, h: .171, at: [0, .49, 0] },
    { kind: 'post', r: .264, h: .081, at: [0, .604, 0] },
    { kind: 'post', r: .218, h: 1.25, at: [0, 1.257, 0] },
  ]]
}

interface Float {
  thing: Thing
  phase: number
  kicked: number
  bell?: Swing
  tilt: THREE.Vector2
}

/** Even at anchor the deck follows the swell. Apply the same transform
 * to the actual body so a jumper can step onto a boat or miss it. */
export class Moorings {
  private readonly lines: Lines
  private readonly flags: THREE.Mesh[] = []
  private readonly hulls: Float[] = []
  private readonly p = new THREE.Vector3()
  private readonly q = new THREE.Quaternion()
  private readonly turn = new THREE.Euler(0, 0, 0, 'YXZ')

  private readonly s: Site

  constructor(s: Site, water: Water) {
    this.s = s
    const moor = (x: number, z: number, ry: number, kind: number) => {
      const buoy = kind === -1, phase = this.hulls.length * 1.743
      const [object, shapes] = buoy ? marker(x < 0) : yacht(kind % 3 !== 1, PAINT[kind % PAINT.length]!, ry)
      const bell = buoy ? new Swing() : undefined
      const tilt = new THREE.Vector2()
      const entry: Float = { phase, bell, tilt, kicked: -10, thing: s.add({
        name: buoy ? 'Channel bell' : kind % 3 !== 1 ? 'Weekend sloop' : 'Fishing boat', nature: 'moved',
        cover: 'street', value: buoy ? 360 : 1480, wilful: true, mass: buoy ? 46 : 340, grip: buoy ? 190 : 1800,
        at: [x, TIDE, z], ry, shapes, object, onReset: t => {
          t.before.set(0, 0, 0)
          entry.kicked = -10
          bell?.stop()
          if (bell) object.children[1]!.rotation.x = 0
        },
        onSmack: rock, onStrike: rock,
      }) }
      function rock(t: Thing, hit: Strike) {
        if (t.state !== 'home' || s.time - entry.kicked < .405) return 0
        entry.kicked = s.time
        const { x: u, z: v } = hit.v
        tilt.set(u * Math.sin(ry) + v * Math.cos(ry), v * Math.sin(ry) - u * Math.cos(ry)).normalize()
        if (buoy) bell!.pull(hit.speed)
        else s.sound.play('creak', { at: t.home.p })
        water.splash(hit.at.x, hit.at.z, .91)
        return .47
      }
      this.hulls.push(entry)
      if (!buoy) this.flags.push(object.children[1] as THREE.Mesh)
      water.reflection.add(object)
    }
    for (const e of [-1, 1]) {
      for (const z of [-169, -191.5]) moor(e * 4.32, z, e * .48, -1)
    }
    let i = 0
    for (const x of [LIGHT.x, WHARF]) for (const e of [-1, 1]) {
      for (const z of [-166.94, -171.06, -176.94, -181.06]) {
        if (i % 7 !== 3) moor(x + e * 5.76, z, e * (i % 2 ? -1 : 1) * Math.PI / 2 + Math.sin(i) * .049, i)
        i++
      }
    }
    this.lines = new Lines(s, this.hulls.filter(h => !h.bell).map(h => h.thing))
  }

  draw(eye: THREE.Vector3): void {
    this.lines.draw(eye)
    for (const pennant of this.flags) pennant.visible = eye.distanceToSquared(pennant.parent!.position) < 94 ** 2
  }

  step(time: number, h: number): void {
    for (const { thing: t, phase, kicked, bell, tilt } of this.hulls) {
      if (bell?.moving) {
        const contact = bell.step(h * 1.26)
        t.spec.object!.children[1]!.rotation.x = (bell.tongue - bell.shell) * 1.18
        if (contact && t.state !== 'gone') this.s.sound.play('toll', { at: t.body.translation(), k: contact })
      }
      if (t.state !== 'home') continue
      const swell = time * 1.85 + phase, age = time - kicked
      const roll = age > 4 ? 0 : Math.sin(age * 9) * Math.exp(-1.82 * age)
      const tip = roll * (bell ? .401 : .143)
      this.p.copy(t.home.p)
      this.p.y += (bell ? .071 : .042) * Math.sin(swell) - roll * .076
      const yaw = Math.atan2(t.home.q.y, t.home.q.w) * 2
      this.turn.set(Math.cos(swell) * .014 + tip * tilt.x, yaw + Math.sin(swell * .63) * .019,
        Math.sin(swell * .89) * (bell ? .07 : .028) + tip * tilt.y)
      this.q.setFromEuler(this.turn)
      t.before.set(0, (bell ? .071 : .042) * Math.cos(swell) * 1.85, 0)
      t.body.setNextKinematicTranslation(this.p)
      t.body.setNextKinematicRotation(this.q)
    }
  }
}
