import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { LOOK, PATTERN } from '../../gfx/surface.ts'
import { notice } from '../../gfx/signs.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { timber } from '../timber.ts'
import { DECK, LIGHT } from './chart.ts'
import { lantern } from './lantern.ts'
import type { Reflection } from './reflection.ts'
import { ARC, GALLERY, inLight, radial, RISE, ROUND, stairwell, START, wedge } from './spiral.ts'

const { x: X, z: Z } = LIGHT
const INK = 0x213647, RED = 0xd6402a, CREAM = 0xffefd4, BRASS = 0xedb04d, COPPER = 0x237572
const SIDE = TAU / 20, FRONT = 3.592, WALL = 3.062
const radius = (y: number) => 3.831 - y * .031

/** A tapered masonry wall built around real rectangular openings. The
 * window sills rise by one quarter turn each time, just like the stairs. */
function shaft(s: Site, b: Batch, shapes: Shape[]): void {
  for (let i = 0; i < 20; i++) {
    const a = i * SIDE, mid = a + SIDE / 2
    const entrance = i === 0 || i === 19
    const solid = (lo: number, hi: number) => {
      const geo = wedge(a, SIDE, lo, hi, WALL, radius(lo), radius(hi))
      const v = geo.getAttribute('position'), points: THREE.Vector3[] = []
      for (let j = 0; j < 8; j++) points.push(new THREE.Vector3().fromBufferAttribute(v, j))
      shapes.push({ kind: 'hull', points })
      for (let band = 0; band < 3; band++) {
        const l = Math.max(lo, band * 6), h = Math.min(hi, (band + 1) * 6)
        if (h <= l) continue
        b.put(wedge(a, SIDE, l, h, WALL, radius(l), radius(h)), band === 1 ? RED : CREAM, [.91, 0, .091, PATTERN.plaster])
      }
    }
    let from = entrance ? 2.772 : 0
    if (i % 5 === 4) {
      const first = .89 + 6 * ((mid - START + TAU) % TAU) / TAU
      for (let y = first; y < RISE - 1.8; y += 6) {
        const height = 1.364, r = radius(y) * Math.cos(SIDE / 2)
        solid(from, y)
        from = y + height
        const h = y + height / 2
        const [px, , pz] = radial(mid, h, r - .13)
        s.pane({ name: 'Lantern window', value: 190, w: 1.012, h: height, at: [X + px, DECK + h, Z + pz], ry: mid, depth: .061 })
        b.at(0, h, 0, mid, () => {
          for (const e of [-1, 1]) {
            b.box(.15, height + .108, r - WALL + .25, e * .51, 0, (r + WALL) / 2, INK, LOOK.paint, 0)
            b.box(1.263, .108, r - WALL + .347, 0, e * .674, (r + WALL) / 2, INK, LOOK.paint, .01)
          }
          b.box(1.37, .12, .342, 0, -.772, r, 0xc7af87, LOOK.plaster, .023)
          b.box(1.064, .042, .091, 0, .134, r - .071, INK, LOOK.paint, 0)
          b.box(.034, 1.281, .08, 0, 0, r - .072, INK, LOOK.paint, 0)
        })
      }
    }
    solid(from, RISE - .195)
    if (!entrance) {
      b.put(wedge(a, SIDE, 0, .578, 3.729, 4.024, 3.959), 0x786f65, LOOK.setts)
      b.put(wedge(a, SIDE, .578, .711, 3.742, 3.982, 3.862), 0xd4bb93, LOOK.plaster)
    }
  }
  for (const e of [-1, 1]) {
    b.box(.235, 2.824, .98, e * 1.058, 1.412, 3.372, COPPER, LOOK.paint, .03)
    b.box(.124, 2.76, .122, e * 1.004, 1.38, 3.894, BRASS, LOOK.metal, .019)
    b.box(.303, .48, 1.096, e * 1.078, .24, 3.37, INK, LOOK.metal, .036)
    shapes.push({ kind: 'box', half: [.114, 1.392, .49], at: [e * 1.058, 1.392, 3.372] })
  }
  b.box(2.554, .33, 1.21, 0, 2.913, 3.388, COPPER, LOOK.paint, .043)
  b.box(2.734, .112, 1.31, 0, 3.102, 3.4, INK, LOOK.metal, .018)
  b.cyl(.23, .176, .24, 0, 3.213, 3.824, INK, LOOK.metal, 11)
  b.ball(.203, 0, 3.43, 3.824, 0xffdb91, LOOK.lamp)
  b.cyl(.106, .272, .159, 0, 3.649, 3.824, INK, LOOK.metal, 12)
  // The keeper's chequered floor leads from the door to the first riser.
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
    if (Math.hypot(i, j) > 6.45 || Math.hypot(i, j) < 1.8) continue
    b.box(.467, .022, .467, i * .47, .006, j * .47, (i + j) % 2 ? CREAM : INK, [.42, .05, .14, 0], 0)
  }
  const line = [[0, 3.6], [0, 3.01], [.133, 2.632], [.53, 2.18], [1.49, 1.49]] as const
  b.pipe(line.map(([x, z]) => [x, .022, z]), .042, 0xffc43c, LOOK.glow, 16)
}

function gallery(b: Batch, shapes: Shape[]): void {
  const first = START - ARC * 16
  for (let i = 0; i < ROUND; i++) {
    const a = first + ARC * i, mid = a + ARC / 2
    // The last sixteen steps rise through this slot. A continuous
    // outside walk lets you circle the lantern without falling in.
    const inner = i < 16 ? WALL : 1.038
    const tile = wedge(a, ARC, RISE - .194, RISE, inner, 4.564)
    b.put(tile, i % 2 ? 0x6d7778 : 0x637273, LOOK.metal)
    shapes.push({ kind: 'mesh', geometry: tile })
    b.put(wedge(a, ARC, RISE - .84, RISE - .179, 3.17, 3.462, 4.532), INK, LOOK.metal)
    b.at(0, RISE, 0, a, () => {
      b.cyl(.033, .041, 1.068, 0, .534, 4.431, INK, LOOK.metal, 7)
      b.cyl(.081, .102, .149, 0, .074, 4.431, BRASS, LOOK.metal, 8)
      if (i % 3 === 0) b.box(.161, 1.354, .206, 0, -.882, 3.819, RED, LOOK.paint, 0, { rx: .827 })
    })
    shapes.push({ kind: 'box', half: [.403, .528, .044], at: radial(mid, RISE + .528, 4.416), ry: mid })
    if (i < 16) {
      b.cyl(.036, .036, .955, ...radial(a, RISE + .48, WALL), INK, LOOK.metal, 7)
      shapes.push({ kind: 'box', half: [.278, .464, .036], at: radial(mid, RISE + .464, WALL), ry: mid })
    }
  }
  for (const y of [-.186, .454, 1.016]) b.ring(4.442, y < 0 ? .127 : .043, 0, RISE + y, 0, y > .5 ? BRASS : INK, LOOK.metal, { rx: Math.PI / 2 }, 48)
  b.pipe(Array.from({ length: 17 }, (_, i) => radial(first + ARC * i, RISE + .944, WALL)), .052, BRASS, LOOK.metal, 32)
  b.at(0, RISE, 0, first, () => {
    b.box(.072, 1.021, 1.881, 0, .516, 2.16, INK, LOOK.metal, 0)
    b.box(.09, .075, 1.891, 0, 1.032, 2.16, BRASS, LOOK.metal, 0)
  })
  shapes.push({ kind: 'box', half: [.036, .521, .938], at: radial(first, RISE + .521, 2.16), ry: first })
}

export class Lighthouse {
  readonly door: Thing
  readonly horn: Thing
  private readonly stairs: THREE.Mesh
  private readonly rotor: THREE.Group
  private readonly s: Site
  private readonly button: THREE.Mesh
  private hit = -10

  constructor(s: Site, mirror: Reflection, startle: (x: number, z: number) => void) {
    this.s = s
    const object = new THREE.Group(), b = new Batch(), shapes: Shape[] = []
    shaft(s, b, shapes)
    gallery(b, shapes)
    this.rotor = lantern(b, shapes)
    const label = notice(['BREAKWATER LIGHT'], 2.317, .244, { bg: '#164a49', ink: '#fff0ca', res: 152 }).face()
    label.position.set(0, 2.916, 4.003)
    this.stairs = stairwell(shapes)
    object.userData.stir = 0
    object.add(b.mesh(), this.rotor, label, this.stairs)
    s.add({ name: 'Breakwater Light', nature: 'fixed', stairs: true, value: 750, cover: 'building', at: [X, DECK, Z], shapes, object })
    mirror.add(object)
    this.door = timber(s, 'Lighthouse door', [X, DECK + 1.376, Z + FRONT], -1, true)

    const horn = new THREE.Group(), stand = new Batch()
    stand.cyl(.111, .158, 1.054, 0, -.568, 0, INK, LOOK.metal, 11)
    stand.cyl(.323, .336, .092, 0, -1.067, 0, BRASS, LOOK.metal, 12)
    stand.box(.633, .596, .486, 0, .077, 0, 0xf2a434, LOOK.paint, .058)
    stand.cyl(.215, .215, .086, 0, .078, .265, INK, LOOK.paint, 14, { rx: Math.PI / 2 })
    this.button = new Batch().cyl(.17, .179, .097, 0, 0, 0, 0xeb2c1a, LOOK.gloss, 16, { rx: Math.PI / 2 }).mesh()
    this.button.position.set(0, .078, .348)
    for (const e of [-1, 1]) {
      stand.cyl(.034, .034, .288, .164 * e, .497, 0, INK, LOOK.metal, 8)
      stand.cyl(.113, .05, .62, .164 * e, .633, -.12, BRASS, LOOK.metal, 13, { rx: -Math.PI / 2 })
      stand.cyl(.151, .109, .106, .164 * e, .633, -.459, RED, LOOK.gloss, 13, { rx: -Math.PI / 2 })
      stand.cyl(.124, .124, .011, .164 * e, .633, -.514, INK, LOOK.paint, 13, { rx: -Math.PI / 2 })
    }
    const sign = notice(['FOG HORN'], .874, .218, { bg: '#143344', ink: '#fff0ca', res: 176 }).face()
    sign.position.set(0, -.299, .265)
    stand.box(.926, .265, .17, 0, -.3, .175, INK, LOOK.paint, .017)
    horn.userData.stir = 0
    horn.add(stand.mesh(), this.button, sign)
    const press = () => {
      if (s.time - this.hit < 1.97) return 0
      this.hit = s.time
      const at = this.horn.home.p
      s.sound.play('tick', { at })
      s.sound.play('foghorn', { at })
      startle(at.x, at.z)
      if (!s.events.attribute() && !s.events.marked('foghorn')) {
        s.events.mark('foghorn')
        s.events.reward('Sound advice', 1875)
      }
      return 0
    }
    this.horn = s.add({ name: 'Fog horn', nature: 'fixed', value: 185, cover: 'street', at: [X + 2.194, GALLERY + 1.12, Z - .989],
      object: horn, shapes: [{ kind: 'post', r: .151, h: 1.12, at: [0, -.56, 0] },
        { kind: 'box', half: [.32, .302, .25], at: [0, .077, 0] },
        { kind: 'post', r: .17, h: .16, axis: 'z', at: [0, .078, .328] }],
      onSmack: press, onStrike: press, onReset: () => { this.hit = -10 },
    })
  }

  draw(eye: THREE.Vector3): void {
    this.stairs.visible = Math.abs(eye.x - X) < 35 && Math.abs(eye.z - Z) < 35
    this.rotor.rotation.y = -this.s.time * TAU / 9.4
    const t = this.s.time - this.hit
    this.rotor.parent!.userData.stir++
    if (t > .4 && this.button.position.z === .348) return
    this.button.parent!.userData.stir++
    this.button.position.z = .348 - .06 * Math.max(0, Math.min(t / .033, 1 - (t - .045) / .176))
  }

  hint(p: THREE.Vector3): string | undefined {
    if (Math.abs(p.x - X) > 5.62 || Math.abs(p.z - Z) > 5.62) return
    if (p.y > GALLERY + .66) return this.horn.home.p.distanceToSquared(p) < 1.93 ? 'Smack the fog horn' : 'Lantern gallery · Fog horn'
    if (inLight(p)) return 'Breakwater Light · ' + Math.round(Math.max(0, p.y - DECK - .88)) + ' m up'
    if (p.z > Z) return 'Breakwater Light · Climb to the lantern'
  }
}
