import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { Batch, fine, prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { followCap, plunger } from '../plunger.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { Shutters, windows } from './shutters.ts'
import { SPACING, WHEEL } from './revolution.ts'

const INK = 0x17364a, IVORY = 0xffedbe, GOLD = 0xffba43, WALNUT = 0x935140
const CARS = [0xd43338, 0x058f98, 0xe18222, 0x305da6]
const { z, radius, floor, hanger } = WHEEL
// Only the length between the two sockets falls with a loose cabin.
const PIN = 2.68
const AISLE = 1.167 - .219, ROOF = 2.35 - .145, ENTRY = -1.064 + .081, BACK = 1.063 - .065
const cross = { rz: Math.PI / 2 }, out = { rx: Math.PI / 2 }

function shell(paint: number, first: boolean): THREE.Mesh {
  return prototype('gondola-' + paint + '-' + first, b => {
    b.box(2.79, .313, 2.195, 0, -.16, 0, INK, LOOK.paint, .13)
    b.box(2.864, .104, 2.237, 0, -.052, 0, GOLD, LOOK.gloss, .04)
    for (let i = -5; i <= 5; i++) b.box(.237, .072, 2.184, .241 * i, -.033, 0, i % 2 ? 0xbb8253 : 0xa36949, LOOK.wood, 0)
    for (const e of [-1, 1]) {
      // Oak benches, rolled sides, window posts.
      b.box(.32, .4, 1.785, 1.182 * e, .214, .014, paint, LOOK.paint, .044)
      for (let i = -1; i <= 1; i++) b.box(.123, .073, 1.897, (1.151 + i * .127) * e, .433, 0, WALNUT, LOOK.wood, .018)
      b.box(.101, 1.036, 2.188, e * 1.368, .507, 0, paint, LOOK.gloss, .04)
      b.box(.127, .127, 2.25, e * 1.368, 1.014, 0, IVORY, LOOK.gloss, .02)
      b.box(.122, .068, 2.216, e * 1.368, .217, 0, GOLD, LOOK.gloss, 0)
      b.box(.73, 1.016, .106, e * 1.047, .505, -1.064, paint, LOOK.paint, 0)
      b.box(.744, .118, .138, e * 1.047, 1.014, -1.065, IVORY, LOOK.gloss, .023)
      for (const side of [-1, 1]) {
        b.box(.093, 1.246, .105, e * 1.368, 1.678, side * 1.058, IVORY, LOOK.gloss, .012)
        b.box(.124, .951, .133, e * 1.375, .524, side * 1.058, IVORY, LOOK.gloss, .012)
        b.cyl(.046, .046, 2.282, e * .716, 1.148, side * 1.064, GOLD, LOOK.metal, 9)
      }
      if (!first) {
        b.box(.671, .993, .09, e * .34, .505, -1.064, paint, LOOK.paint, 0)
        b.box(.668, .118, .138, e * .34, 1.014, -1.065, IVORY, LOOK.gloss, .023)
      }
      // Trunnion between the two wheel rims.
      b.cyl(.059, .059, 1.207, e * .51, 2.58, 0, INK, LOOK.metal, 8, { rz: 1.034 * e })
      b.cyl(.056, .056, 1.19, 0, 2.58, e * .509, GOLD, LOOK.metal, 8, { rx: -1.03 * e })
      b.box(.078, .32, 2.405, e * 1.481, 2.363, 0, IVORY, LOOK.gloss, .031)
      b.box(3.011, .139, .125, 0, 2.236, e * 1.203, paint, LOOK.paint, .019)
      b.box(2.946, .047, .04, 0, 2.284, e * 1.262, 0xffbe58, LOOK.glow, 0)
      for (let i = -3; i <= 3; i++) {
        b.gem(.052, 0, i * .421, 2.244, e * 1.275, 0xffdb85, LOOK.lamp)
        b.box(.231, .044, .057, i * .423, 2.194, e * 1.208, GOLD, LOOK.gloss, .01)
      }
    }
    b.box(2.77, 1.029, .111, 0, .508, 1.061, paint, LOOK.gloss, .016)
    b.box(2.784, .111, .143, 0, 1.017, 1.066, IVORY, LOOK.gloss, .02)
    b.box(2.776, .082, .123, 0, .232, 1.062, GOLD, LOOK.gloss, 0)
    // Curved canopy with a warm white downlight.
    b.box(3.091, .251, 2.459, 0, 2.334, 0, IVORY, LOOK.paint, .114)
    b.box(2.884, .113, 2.348, 0, 2.47, 0, paint, LOOK.paint, .057)
    b.cyl(.138, .157, .065, 0, 2.196, 0, 0xffdb92, LOOK.glow, 10)
    b.cyl(.111, .111, PIN, 0, hanger, 0, INK, LOOK.metal, 10, out)
    b.cyl(.151, .151, 1.76, 0, hanger, 0, paint, LOOK.gloss, 10, out)
  })
}

/** Cabin one has a sliding guard rail on its street side. Slide the
 * actual rail collider with the brasswork so there is no invisible door. */
export class Gondola {
  readonly body: Thing
  private readonly shutters?: Shutters
  private readonly guard?: THREE.Mesh
  private readonly button?: THREE.Mesh

  constructor(s: Site, i: number, press: () => void) {
    const g = new THREE.Group(), a = SPACING * i, first = i === 0
    g.add(shell(CARS[i % CARS.length]!, first), windows(first))
    const shapes: Shape[] = [
      { kind: 'box', half: [1.421, .153, 1.11], at: [0, -.153, 0] },
      { kind: 'box', half: [1.52, .145, 1.228], at: [0, 2.35, 0] },
      { kind: 'box', half: [1.39, ROOF / 2, .065], at: [0, ROOF / 2, 1.063] },
      { kind: 'post', r: .124, h: PIN, axis: 'z', at: [0, hanger, 0] },
    ]
    for (const e of [-1, 1]) {
      shapes.push({ kind: 'box', half: [.075, ROOF / 2, 1.112], at: [1.355 * e, ROOF / 2, 0] },
        { kind: 'box', half: [.219, .229, .962], at: [1.167 * e, .229, 0] },
        { kind: 'box', half: [.375, ROOF / 2, .067], at: [1.04 * e, ROOF / 2, -1.062] })
      for (const side of [-1, 1]) shapes.push({ kind: 'post', r: .055, h: 1.19, at: [.716 * e, 1.614, side * 1.064] })
    }
    if (first) {
      this.shutters = new Shutters(g, shapes)
      const unit = new Batch(), bar = new Batch()
      unit.box(.753, .683, .123, 0, 1.116, .97, INK, LOOK.gloss, .053)
      fine(() => unit.cyl(.211, .211, .065, 0, 1.228, .908, GOLD, LOOK.metal, 44, out)
        .cyl(.177, .177, .084, 0, 1.228, .879, 0x7f211a, LOOK.rubber, 44, out))
      for (const u of [-1, 1]) for (const v of [-1, 1]) {
        const x = u * .315, y = 1.116 + v * .269
        unit.cyl(.019, .018, .008, x, y, .906, 0xceced1, LOOK.metal, 14, out)
        unit.box(.024, .004, .002, x, y, .902, 0x332e39, LOOK.paint, 0, { rz: 2.2 * u + v })
      }
      this.button = plunger('RIDE')
      this.button.rotation.y = Math.PI
      this.button.position.set(0, 1.228, .814)
      bar.cyl(.063, .063, 1.38, 0, 0, 0, GOLD, LOOK.gloss, 12, cross)
      bar.cyl(.076, .076, .879, 0, 0, 0, INK, LOOK.rubber, 12, cross)
      for (const e of [-1, 1]) bar.cyl(.091, .091, .148, e * .716, 0, 0, INK, LOOK.metal, 10)
      this.guard = bar.mesh()
      this.guard.position.set(0, 2.115, -1.064)
      g.add(unit.mesh(), this.button, this.guard)
      shapes.push({ kind: 'box', half: [.371, .335, .061], at: [0, 1.11, .963] },
        { kind: 'post', r: .154, h: .162, axis: 'z', at: [0, 1.228, .845] },
        { kind: 'post', r: .081, h: 1.405, axis: 'x', at: [0, 2.115, -1.064] })
    } else shapes.push({ kind: 'box', half: [.693, ROOF / 2, .059], at: [0, ROOF / 2, -1.064] })
    this.body = s.add({
      name: 'Skywheel carriage', nature: 'moved', mass: 810, grip: Infinity, wilful: true, value: 1510, cover: 'motor',
      at: [Math.sin(a) * radius, floor + radius * (1 - Math.cos(a)), z], object: g, shapes,
      plunger: (t, at) => this.button && this.onButton(at) ? followCap(t, this.button) : undefined,
      onSmack: first ? (_, hit) => {
        if (this.onButton(hit.at)) press()
      } : undefined,
    })
  }

  onButton(p: THREE.Vector3): boolean {
    return Math.abs(p.x) < .246 && Math.abs(p.y - floor - 1.228) < .225 && p.z - z > .72 && p.z - z < .925
  }

  get ceiling(): number { return this.body.body.translation().y + ROOF }

  /** With the bar down, the benches and the rail run the full length
   * of each side. Round the two corners where the button sticks out. */
  enclose(p: THREE.Vector3, radius: number, half: number): boolean {
    p.x = clamp(p.x, radius - AISLE, AISLE - radius)
    const round = (width: number, end: number) => {
      const dx = Math.max(0, Math.abs(p.x) - width)
      return dx > radius ? Infinity : end - Math.sqrt(Math.max(0, radius * radius - dx * dx))
    }
    const back = Math.min(BACK - radius, round(.371, .963 - .061), round(.154, .845 - .081))
    p.z = clamp(p.z, ENTRY + radius, back)
    p.y = clamp(p.y, half, ROOF - half)
    return p.y === half
  }

  panel(shut: number, depth: number): void {
    if (!this.guard || !this.button) return
    this.button.position.z = .814 + depth * .063
    const y = 2.115 - 1.169 * shut
    if (this.guard.position.y === y) return
    this.shutters?.close(shut, this.body)
    this.guard.position.y = y
    this.body.colliders.at(-1)!.setTranslationWrtParent(this.guard.position)
  }
}
