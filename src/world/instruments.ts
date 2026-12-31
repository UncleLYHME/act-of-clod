import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK, type Look } from '../gfx/surface.ts'
import type { Signals } from './cars/signals.ts'
import { Glovebox, lockerX } from './cars/glovebox.ts'
import { letter } from './plates.ts'

const BLACK = 0x252538, INK = 0x112836, IVORY = 0xfff0c5, CHROME = 0xc5cfce, TRIM = 0x4d5159
const FACE: Look = [.52, 0, .23, 0]
const FLAT = { rx: Math.PI / 2 }
const SPEED = { x: -.064, y: .035, r: .075, top: 100, steps: 5 }
const TRACK = { ...SPEED, top: 160, steps: 4 }
const REV = { x: -.215, y: .034, r: .046, top: 8, steps: 4 }
const cluster = (van: boolean) => van ? .174 : .079
const angle = (reading: number) => 2.29 - 4.58 * clamp(reading)

function print(b: Batch, text: string, x: number, y: number, z: number, height: number, color: number): void {
  Array.from(text).forEach((ch, i) => b.put(letter(ch), color, FACE,
    x + (i - (text.length - 1) / 2) * height * .765, y, z, { s: height / 12 }))
}

/** Both needles run clockwise from the mark at the lower left. */
function dial(b: Batch, { x, y, r, top, steps }: typeof SPEED): void {
  const main = top !== REV.top, ink = main ? INK : IVORY
  b.at(x, y, .025, 0, () => {
    b.cyl(r + .012, r + .017, .04, 0, 0, 0, BLACK, LOOK.rubber, 32, FLAT)
    b.ring(r + .004, .0044, 0, 0, .021, CHROME, LOOK.metal, undefined, 36)
    b.cyl(r, r, .005, 0, 0, .02, main ? IVORY : INK, FACE, 40, FLAT)
    for (let i = 0; i <= 4 * steps; ++i) {
      const a = angle(i / (4 * steps)), s = -Math.sin(a), c = Math.cos(a)
      const major = i % 4 === 0, edge = major ? .875 : .92
      const red = !main && i >= 13
      b.box(r * (major ? .043 : .023), r * (major ? .15 : .084), .001, r * s * edge, r * c * edge, .023,
        red ? 0xff5636 : ink, red ? LOOK.glow : FACE, 0, { rz: a })
      if (major) print(b, String(i * top / (4 * steps)), r * s * .636, r * c * .636, .024, r * (main ? .151 : .218), ink)
    }
    b.cyl(r * .114, r * .114, .013, 0, 0, .031, ink, FACE, 14, FLAT)
    b.cyl(r * .059, r * .059, .014, 0, 0, .032, CHROME, LOOK.metal, 12, FLAT)
  })
}

function vent(b: Batch, x: number): void {
  b.cyl(.049, .053, .02, x, .033, .016, BLACK, LOOK.rubber, 22, FLAT)
  b.ring(.047, .004, x, .033, .025, CHROME, LOOK.metal, undefined, 26)
  for (let i = -2; i <= 2; ++i) {
    b.box(.081 - .006 * i ** 2, .006, .009, x, .033 + .014 * i, .028, TRIM, LOOK.paint, .002, { rx: -.35 })
  }
  b.box(.02, .008, .012, x, .033, .033, CHROME, LOOK.metal, .002)
}

function fascia(b: Batch, van: boolean, scale: typeof SPEED): void {
  const width = van ? 1.64 : 1.414, wheel = van ? .42 : .36
  b.box(width, .354, .115, 0, -.052, -.058, BLACK, LOOK.rubber, .029)
  b.box(width - .006, .147, .033, 0, .027, -.001, van ? 0x728684 : 0x90513b, van ? LOOK.matte : LOOK.wood, .011)
  b.box(width, .034, .143, 0, .109, -.062, 0x3b4052, LOOK.rubber, .016)
  b.box(width - .015, .009, .014, 0, -.049, .014, CHROME, LOOK.metal, .004)
  // Glovebox recess and a padded grab rail.
  b.box(.256, .123, .009, lockerX(van), .026, .016, BLACK, LOOK.rubber, .006)
  for (const x of [-.08, .08]) b.box(.03, .045, .053, lockerX(van) + x, -.122, .02, TRIM, LOOK.metal, .007)
  b.box(.206, .031, .037, lockerX(van), -.122, .05, BLACK, LOOK.rubber, .013)
  for (const x of [-width / 2 + .076, cluster(van) + .121, width / 2 - .076]) vent(b, x)
  b.at(cluster(van), 0, 0, 0, () => {
    b.box(.35, .194, .044, -.11, .029, .014, BLACK, LOOK.rubber, .02)
    dial(b, scale)
    dial(b, REV)
  })
  b.box(.137, .135, .086, wheel, .055, .03, BLACK, LOOK.rubber, .032)
  // Push-button radio, two knurled knobs and a row of rocker switches.
  b.box(.255, .15, .058, 0, -.134, .027, 0x3b4150, LOOK.rubber, .017)
  b.box(.226, .078, .021, 0, -.112, .056, BLACK, LOOK.rubber, .009)
  b.box(.127, .039, .009, 0, -.111, .069, 0x152834, LOOK.gloss, .005)
  print(b, 'CLOD', 0, -.111, .075, .024, 0xffac50)
  for (const s of [-1, 1]) {
    b.cyl(.021, .023, .023, s * .086, -.111, .074, TRIM, LOOK.metal, 16, FLAT)
    b.cyl(.018, .018, .02, s * .086, -.111, .08, BLACK, LOOK.rubber, 16, FLAT)
    b.box(.003, .009, .003, s * .086, -.098, .091, IVORY, FACE, 0)
    b.cyl(.011, .013, .128, wheel + s * .11, .078, .069, BLACK, LOOK.rubber, 10, { rz: 1.44 * s })
    b.cyl(.016, .016, .046, wheel + s * .161, .073, .071, TRIM, LOOK.rubber, 12, { rz: 1.44 * s })
  }
  for (let i = -2; i <= 2; ++i) {
    b.box(.032, .029, .022, i * .039, -.174, .062, i ? BLACK : 0xd6392b, LOOK.gloss, .004, { rx: -.21 })
    b.box(.018, .003, .005, i * .039, -.168, .073, i ? CHROME : IVORY, FACE, 0)
  }
}

function pointer({ x, y, r }: typeof SPEED): THREE.Mesh {
  const arm = prototype('dial needle', b => {
    b.box(.052, 1.101, .04, 0, .344, 0, 0xf44423, LOOK.glow, 0)
    b.box(.088, .19, .044, 0, -.127, 0, BLACK, LOOK.rubber, 0)
  })
  arm.position.set(x, y, .054)
  arm.scale.setScalar(r)
  arm.rotation.z = angle(0)
  return arm
}

/** The fascia sits under the screen, with room for the steering column
 * and the occupant's knees. One layout for each width of cab. */
export class Instruments {
  readonly group = new THREE.Group()
  private readonly glovebox: Glovebox
  private readonly van: boolean
  private readonly board: THREE.Mesh
  private scale = SPEED
  readonly speed = pointer(SPEED)
  readonly revs = pointer(REV)
  private readonly dipped = prototype('dipped beam telltale', b => {
    const green = 0x56fc9b
    b.cyl(.008, .008, .002, .007, 0, 0, green, LOOK.glow, 14, FLAT)
    b.box(.008, .016, .002, .004, 0, 0, green, LOOK.glow, .001)
    for (const i of [-1, 0, 1]) b.box(.011, .0024, .002, -.009, i * .006 - .002, 0, green, LOOK.glow, 0, { rz: .29 })
  })
  // The fascia faces back into the cab. Mirror the local direction
  // so the left arrow appears on the driver's left.
  private readonly arrows = [-1, 1].map(side => {
    const green = 0x65ff9d, e = -side
    return prototype('direction arrow:' + side, b => {
      b.box(.022, .006, .002, .041 * e, 0, 0, green, LOOK.glow, 0)
      for (const d of [-1, 1]) {
        b.box(.015, .005, .002, .047 * e, .0043 * d, 0, green, LOOK.glow, 0, { rz: -.75 * d * e })
      }
    })
  })
  private fascia(): THREE.Mesh {
    return prototype('fascia:' + this.van + ':' + this.scale.top, b => fascia(b, this.van, this.scale))
  }
  constructor(van: boolean) {
    this.van = van
    this.glovebox = new Glovebox(van)
    this.group.add(this.glovebox.lid)
    this.group.position.set(0, van ? .664 : .339, van ? 1.478 : .592)
    this.speed.position.x += cluster(van)
    this.revs.position.x += cluster(van)
    this.dipped.position.set(REV.x + cluster(van), -.035, .038)
    this.dipped.visible = false
    for (const arrow of this.arrows) {
      arrow.position.copy(this.dipped.position)
      arrow.visible = false
    }
    this.group.rotation.set(-.24, Math.PI, 0, 'YXZ')
    this.board = this.fascia()
    for (const m of [this.board, this.speed, this.revs, this.dipped, ...this.arrows]) {
      m.castShadow = false
      this.group.add(m)
    }
  }
  draw(near: boolean, reading: number, rpm: number, headlights: boolean, signals: Signals, open: number, fast: boolean): boolean {
    let changed = this.group.visible !== near || this.dipped.visible !== headlights
    this.dipped.visible = headlights
    for (let i = 0; i < this.arrows.length; i++) {
      const arrow = this.arrows[i]!, on = signals.bulbs[i]!.visible
      if (arrow.visible !== on) changed = true
      arrow.visible = on
    }
    this.group.visible = near
    if (!near) return changed
    if (this.glovebox.draw(open)) changed = true
    const scale = fast ? TRACK : SPEED
    if (this.scale !== scale) {
      this.scale = scale
      this.board.geometry = this.fascia().geometry
      changed = true
    }
    const speed = angle(reading / this.scale.top), revs = angle(rpm / REV.top)
    if (speed === this.speed.rotation.z && revs === this.revs.rotation.z) return changed
    this.speed.rotation.z = speed
    this.revs.rotation.z = revs
    return true
  }
}
