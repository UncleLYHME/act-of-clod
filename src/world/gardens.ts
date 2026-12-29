import * as THREE from 'three'
import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import { place, type Site } from './context.ts'
import { doorLeaf } from './joinery.ts'
import { sash } from './glazing.ts'
import { workshop, wateringCan } from './pegboard.ts'
import { Mower } from './mower.ts'
import { CLIPPINGS, LAWNS } from './layout.ts'
import type { Meadow } from './meadow.ts'
import { Washing } from './washing.ts'
import type { Spot } from './props.ts'

const CREAM = 0xf6e6bd, DARK = 0x42394a, TEAL = 0x326965
const HALF = .68, H = 2.38, HEIGHT = 2.24, D = 1.65
const local = new THREE.Vector3()
interface Hut {
  x: number
  z: number
  w: number
  rise: number
  inverse: THREE.Quaternion
  cover: Thing[]
}

// The gables meet both pitches. Each is a solid triangular prism, thin
// enough to sit behind the bargeboards when seen from the path.
function gable(w: number, rise: number): THREE.BufferGeometry {
  const outline = new THREE.Shape()
  outline.moveTo(-w, 0)
  outline.lineTo(0, rise)
  outline.lineTo(w, 0)
  return new THREE.ExtrudeGeometry(outline, { bevelEnabled: false, depth: .091 }).translate(0, 0, -.0455)
}

function end(w: number, rise: number, z: number): Shape {
  const points = []
  for (const dz of [-.05, .05]) for (const x of [-w, 0, w]) points.push(new THREE.Vector3(x, H + (x ? 0 : rise), z + dz))
  return { kind: 'hull', points }
}

function footpath(s: Site, x: number, z: number, ry: number): void {
  const b = s.scenery
  b.at(x, 0, z, ry, () => {
    for (let j = 0; j < 4; ++j) for (const e of [-1, 1]) {
      const a = Math.sin(j * 7 + e)
      b.box(.68, .049, .58, e * .36 + .013 * a, -.011, D + j * .63 + .38, a < 0 ? 0xb9a998 : 0xc8ba9c, LOOK.matte, .025, { ry: a * .041 })
    }
  })
}

function boards(b: Batch, x: number, width: number, z: number, color: number): void {
  const n = Math.ceil(width / .225), step = width / n
  for (let i = 0; i < n; i++) {
    const c = new THREE.Color(color).multiplyScalar(.9 + .145 * Math.sin(4 * i + z))
    b.box(step + .002, H, .108, x + (i + .5) * step - width / 2, H / 2, z, c, LOOK.wood, .009)
  }
  for (const y of [.136, H - .075]) b.box(width, .145, .143, x, y, z, CREAM, LOOK.wood, .009)
}

/** Six outbuildings share the street door controls, but open towards
 * the path so the hinges never sweep across a plant or a mower. */
export class Gardens {
  readonly sheds: Thing[] = []
  readonly glazed: Thing[] = []
  private readonly rooms: Hut[] = []
  private readonly lines: Washing[] = []
  readonly mowers: Mower[] = []
  private readonly s: Site

  constructor(s: Site) { this.s = s }

  inside(p: THREE.Vector3): boolean {
    if (p.y > H + .92) return false
    for (const h of this.rooms) {
      if (Math.abs(p.x - h.x) > 3 || Math.abs(p.z - h.z) > 3) continue
      local.set(p.x - h.x, 0, p.z - h.z).applyQuaternion(h.inverse)
      if (Math.abs(local.x) > h.w || Math.abs(local.z) > D) continue
      // A prone claimant on a low eave is still out in the rain.
      if (p.y >= H + h.rise * (1 - Math.abs(local.x) / h.w)) return false
      if (h.cover.length === 1) return h.cover[0]!.state === 'home'
      const row = h.cover.length / 2
      const bay = Math.min(row - 1, Math.floor((local.z + D) * row / (2 * D)))
      return h.cover[(local.x > 0 ? row : 0) + bay]?.state === 'home'
    }
    return false
  }

  onLawn(): void {
    for (const { x, z } of LAWNS) this.mowers.push(new Mower(this.s, [x, .325, z], 0, true))
  }

  lawn(from: THREE.Vector3): THREE.Vector3 | undefined {
    let best: THREE.Vector3 | undefined
    for (const m of this.mowers) {
      const p = m.approach
      if (p && (!best || p.distanceToSquared(from) < best.distanceToSquared(from))) best = p
    }
    return best
  }

  hint(from: THREE.Vector3, cut: number, pushing: boolean): string | undefined {
    const p = this.lawn(from)
    if (!p || p.distanceToSquared(from) > 4.2 ** 2) return
    if (cut >= CLIPPINGS) return 'Lawn patrol · ' + cut + ' tufts cut'
    if (pushing) return 'Mow fresh grass · ' + cut + '/' + CLIPPINGS
    return 'Lawn patrol · Take the handle or smack it'
  }

  step(h: number, grass: Meadow): void {
    const before = grass.clippings
    for (const mower of this.mowers) mower.step(h, grass)
    if (before < CLIPPINGS && grass.clippings >= CLIPPINGS && !this.s.events.marked('mown')) {
      this.s.events.mark('mown')
      this.s.events.reward('A cut above', 2000)
      this.s.sound.play('found')
    }
    for (const line of this.lines) line.step(h)
  }

  line(spot: Spot): void {
    this.lines.push(new Washing(this.s, spot))
  }

  draw(wind: number): void {
    for (const line of this.lines) line.draw(wind)
  }

  private door(x: number, z: number, ry: number, w: number, rise: number, glazed: boolean, cover: Thing[]): Thing {
    const id = -2 - this.rooms.length, inverse = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -ry, 0))
    this.rooms.push({ x, z, w, rise, inverse, cover })
    footpath(this.s, x, z, ry)
    this.s.add({
      name: glazed ? 'Potting tiles' : 'Floorboards', nature: 'fixed', cover: 'building', value: 0, at: [x, 0, z], ry,
      shapes: [{ kind: 'box', half: [w + .04, .038, D + .04], at: [0, -.021, 0] }],
      object: prototype('gardenFloor' + glazed, b => {
        if (glazed) b.box(2 * w + .08, .077, 2 * D + .08, 0, -.021, 0, 0xaa7150, LOOK.paving, 0)
        else {
          for (let i = -7; i <= 7; i++) {
            b.box(w * 2 + .08, .079, .222, 0, -.021, .224 * i, i % 3 ? 0x986342 : 0x885038, LOOK.wood, .007)
          }
        }
      }),
    })
    const door = this.s.add({
      name: glazed ? 'Greenhouse door' : 'Shed door', nature: 'bolted', value: 205, cover: 'building',
      at: place(x, z, ry)(0, HEIGHT / 2 + .023, D), ry, mass: 17, grip: 39, inward: true, tally: { what: 'doors', id },
      shapes: [{ kind: 'box', half: [HALF, HEIGHT / 2, .055] }], debris: { bit: 'crumb', color: [glazed ? TEAL : 0x79442b], n: 14 },
      onOpen: glazed ? () => this.s.events.mark('glasshouse') : undefined,
      onKnock: t => this.s.sound.play('door', { at: t.body.translation() }),
      object: prototype('gardenDoor' + glazed, b => doorLeaf(b, HALF * 2, HEIGHT, glazed ? 1 : 0, glazed)),
    })
    if (glazed) this.glazed.push(door)
    else this.sheds.push(door)
    return door
  }

  shed([x, z, ry = 0]: Spot, color: number): void {
    const w = 1.72, rise = .72, side = w - HALF - .04, cover: Thing[] = []
    const s = this.s, door = this.door(x, z, ry, w, rise, false, cover)
    const roof = Math.hypot(w, rise), pitch = Math.atan2(rise, w)
    const shapes: Shape[] = [
      { kind: 'box', half: [.775, .461, .353], at: [-.879, .461, -1.248] },
      { kind: 'box', half: [w, H / 2, .07], at: [0, H / 2, -D] },
      { kind: 'box', half: [HALF + .04, .055, .09], at: [0, H - .055, D] },
    ]
    for (const e of [-1, 1]) {
      shapes.push(
        { kind: 'box', half: [side / 2, H / 2, .08], at: [e * (w - side / 2), H / 2, D] },
        { kind: 'box', half: [.07, H / 2, D], at: [e * w, H / 2, 0] },
        { kind: 'box', half: [D + .18, (roof + .34) / 2, .065], ry: e * Math.PI / 2, rx: pitch - Math.PI / 2, at: [e * w / 2, H + rise / 2, 0] },
        end(w, rise, e * D),
      )
    }
    // The empty interior stays hollow when a crash lifts the whole shell.
    cover.push(s.add({
      name: 'Garden shed', cover: 'building', value: 915, nature: 'bolted', at: [x, 0, z], ry, mass: 96, grip: 175, shapes,
      debris: { bit: 'crumb', color: [color, 0xc79a62], n: 34 },
      onKnock: t => {
        // Bruising a shin on the wall can't rip the door off its hinges.
        if (t.state === 'home') { t.knocked = false; return }
        s.sound.play('snap', { at: door.home.p })
        if (door.state === 'home') door.loosen()
      },
      object: prototype('potting' + color, b => {
        const triangle = gable(w, rise)
        workshop(b)
        boards(b, 0, w * 2, -D, color)
        for (const e of [-1, 1]) {
          boards(b, e * (w - side / 2), side, D, color)
          b.at(0, 0, 0, e * Math.PI / 2, () => boards(b, 0, D * 2, w, color))
          b.box(.115, H, .192, e * (HALF + .086), H / 2, D, CREAM, LOOK.wood, .011)
          for (const k of [-1, 1]) b.box(.147, H, .16, e * w, H / 2, k * D, CREAM, LOOK.wood, .009)
          b.put(triangle, color, LOOK.wood, 0, H, e * D)
          b.box(roof + .33, .119, D * 2 + .46, e * w / 2, H + rise / 2, 0, DARK, LOOK.tiles, 0, { rz: -e * pitch })
          for (const k of [-1, 1]) b.box(roof + .33, .12, .074, e * w / 2, H + rise / 2 - .033, k * (D + .226), CREAM, LOOK.wood, .007, { rz: -e * pitch })
          for (let i = 0; i < 4; i++) {
            b.box(.58 - .055 * i, .053, .085, 0, H + .13 + i * .08, e * (D + .023), DARK, LOOK.matte, 0)
          }
          b.box(.105, .052, D * 2 + .2, e * (w + .059), .046, 0, 0x765047, LOOK.wood, .006)
        }
        b.box(1.67, .144, .21, 0, H - .039, D, CREAM, LOOK.wood, .012)
        b.box(.15, .14, 2 * D + .48, 0, H + rise + .04, 0, 0x3b343b, LOOK.metal, .013)
      }),
    }))
    wateringCan(s, x, z, ry)
    this.mowers.push(new Mower(s, place(x, z, ry)(1, .345, -.51), ry))
  }

  greenhouse([x, z, ry = 0]: Spot): void {
    const w = 2.5, rise = .91, pitch = Math.atan2(rise, w), slope = Math.hypot(w, rise)
    const s = this.s, at = place(x, z, ry), cover: Thing[] = []
    this.door(x, z, ry, w, rise, true, cover)
    const shapes: Shape[] = [
      { kind: 'box', half: [.755, .069, .069], at: [0, H - .042, D] },
      { kind: 'box', half: [.065, .061, D + .073], at: [0, H + rise, 0] },
      { kind: 'box', half: [.034, H / 2, .051], at: [0, H / 2, -D] },
    ]
    for (const e of [-1, 1]) {
      const edge = w - .063, jamb = HALF + .288
      sash(s, at(e * (edge + jamb) / 2, 0, D), ry, edge - jamb, 2, 60)
      sash(s, at(e * (edge + .034) / 2, 0, -D), ry, edge - .034, 3, 40)
      sash(s, at(e * w, 0, 0), ry + Math.PI / 2, 2 * (D - .064), 4, 33)
      const angle = e * Math.PI / 2, rx = pitch - Math.PI / 2
      for (let i = -2; i <= 2; i++) {
        shapes.push({ kind: 'box', half: [Math.abs(i) === 2 ? .0445 : .027, (slope + .15) / 2, .04],
          at: [e * w / 2, H + rise / 2, i * D / 2], ry: angle, rx })
        if (i < 2) cover.push(s.pane({
          name: 'Greenhouse roof', value: 95, w: D / 2 - .05, h: slope, depth: .016, solid: true,
          at: at(e * w / 2, H + rise / 2, (i + .5) * D / 2), ry: ry + angle, rx,
        }))
      }
      for (const y of [.081, H - .052]) shapes.push(
        { kind: 'box', half: [(w - HALF) / 2, .0635, .0435], at: [e * (w + HALF) / 2, y, D] },
        { kind: 'box', half: [w / 2, .0635, .0435], at: [e * w / 2, y, -D] },
        { kind: 'box', half: [.0435, .0635, D], at: [e * w, y, 0] },
      )
      shapes.push(end(w, rise, e * D),
        { kind: 'box', half: [.126, H / 2, .059], at: [e * (HALF + .155), H / 2, D] },
        { kind: 'box', half: [.48, .224, 1.44], at: [e * 1.743, .224, 0] })
      for (const f of [-1, 1]) shapes.push({ kind: 'box', half: [.0625, H / 2, .064], at: [e * w, H / 2, f * D] })
      for (const f of [-1, 1]) marrow(s, at(e * 1.66, .719, f * .678), ry + Math.PI / 2 + f * .144)
    }
    s.add({
      name: 'Greenhouse frame', cover: 'building', nature: 'fixed', value: 0, at: at(0, 0, 0), ry, shapes,
      object: prototype('glasshouse', b => {
        const triangle = gable(w, rise)
        const rail = (w: number, h: number, d: number, x: number, y: number, z: number) =>
          b.box(w, h, d, x, y, z, 0xdce4ce, LOOK.paint, 0)
        for (const e of [-1, 1]) {
          // The player's shoulders follow the latch around this jamb.
          rail(.258, H, .136, e * (HALF + .159), H / 2, D)
          b.box(.143, H - .18, .15, e * (HALF + .16), H / 2, D, TEAL, LOOK.paint, .01)
          for (const f of [-1, 1]) rail(.125, H, .128, w * e, H / 2, D * f)
          for (const y of [.081, H - .052]) {
            rail(w - HALF, .127, .087, e * (w + HALF) / 2, y, D)
            rail(w, .127, .087, e * w / 2, y, -D)
            rail(.087, .127, D * 2, e * w, y, 0)
          }
          b.put(triangle, TEAL, LOOK.wood, 0, H, e * D)
          for (let i = -2; i <= 2; i++) {
            const a = i * .46, z = e * (D + .048)
            b.pipe([[0, H, z], [Math.sin(a) * 1.31, H + .69 * Math.cos(a), z]], .023, CREAM, LOOK.paint, 4)
          }
          for (let i = -2; i <= 2; i++) {
            const pz = i * D / 2, width = Math.abs(i) === 2 ? .089 : .054
            b.box(slope + .15, .08, width, e * w / 2, H + rise / 2, pz, CREAM, LOOK.paint, 0, { rz: -e * pitch })
          }
          b.at(e * 1.743, 0, 0, e * Math.PI / 2, () => planting(b))
        }
        rail(.068, H, .102, 0, H / 2, -D)
        rail(1.51, .138, .137, 0, H - .042, D)
        rail(.13, .122, 2 * D + .146, 0, H + rise, 0)
      }),
    })
  }
}

function planting(b: Batch): void {
  const oak = 0xaa7046
  b.box(2.83, .41, .91, 0, .203, 0, 0x5e402f, LOOK.matte, 0)
  for (const e of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      b.box(2.87, .144, .051, 0, .074 + .151 * j, .459 * e, oak, LOOK.wood, .005)
      b.box(.05, .144, .91, 1.42 * e, .074 + .151 * j, 0, oak, LOOK.wood, .005)
    }
    for (const f of [-1, 1]) b.box(.082, .51, .083, e * 1.314, .253, f * .487, 0x72442c, LOOK.wood, .006)
  }
  // Tomatoes strung up from canes in the back of each bed.
  for (let i = -2; i <= 2; i++) {
    const x = i * .54, h = 1.78 + .213 * Math.sin(i * 7 + .6)
    b.cyl(.022, .028, 1.55, x, 1.184, .346, 0xbc9447, LOOK.wood, 6)
    b.pipe([[x, .405, .278], [x - .071, .91, .245], [x + .042, 1.313, .213], [x, h, .299]], .016, 0x467444, LOOK.matte, 5)
    for (let j = 0; j < 8; j++) {
      const e = j % 2 ? 1 : -1, y = .61 + j * (h - .636) / 7
      b.gem(.115, 0, x + e * .107, y, .228, (i + j) % 3 ? 0x438342 : 0x739b39, LOOK.matte, { s: [1.44, .21, .75], rz: e * .49, ry: e * .28 })
      if (j === 3 || j === 4 || j === 6) {
        b.gem(.078, 1, x + e * .064, y - .091, .144, j === 6 ? 0xff982e : 0xd72f16, LOOK.gloss)
      }
    }
  }
}

function marrow(s: Site, at: [number, number, number], ry: number): void {
  s.add({
    name: 'Prize marrow', cover: 'food', value: 420, nature: 'loose', at, ry, mass: 7, bounce: .5,
    shapes: [{ kind: 'post', r: .263, h: 1.04, axis: 'x' }], debris: { bit: 'crumb', color: [0x7fae4a, 0xf0e6b0], n: 20 },
    object: prototype('marrow', b => {
      for (let j = 0; j < 7; j++) {
        const a = j * Math.PI * 2 / 7
        b.ball(.173, 0, .103 * Math.sin(a), .103 * Math.cos(a), j % 2 ? 0x7bb644 : 0x598d38, LOOK.gloss, { s: [3.11, 1, 1] })
      }
      b.cyl(.032, .057, .186, .526, .029, 0, 0xbfa551, LOOK.wood, 7, { rz: -1.25 })
    }),
  })
}
