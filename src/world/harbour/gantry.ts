import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { keepWithParent } from '../../gfx/pool.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Yards } from '../streets/yards.ts'
import { DECK } from './chart.ts'
import { TACKLE } from './dinghy.ts'
import type { Water } from './water.ts'
import { BERTH, type Winch } from './winch.ts'

const IRON = 0x24394c, BLUE = 0x167394, TEAL = 0x1b8b9e, STEEL = 0xa8b3b5
const AMBER = 0xffb41f, WHITE = 0xfff0ce, WOOD = 0x7b4932
const RAIL = 8.99, END = 4.208, FACE = { rx: Math.PI / 2 }
export const POST = { x: 51.056, z: BERTH.z + END + .407 }

function cradle(b: Batch, shapes: Shape[]): void {
  const { land: x, blocks } = BERTH
  for (const z of [-.723, .688]) {
    b.box(1.923, .137, .258, x, .084, z, WOOD, LOOK.wood, .018)
      .box(1.727, .059, .254, x, .166, z, IRON, LOOK.rubber, .014)
    shapes.push({ kind: 'box', at: [x, .092, z], half: [.965, .092, .132] })
  }
  const start = 2.06, run = 3.57, rise = blocks + .053
  const length = Math.hypot(run, rise), rx = Math.atan2(rise, run)
  const y = blocks - rise / 2 - .076 / Math.cos(rx), z = start + run / 2
  shapes.push({ kind: 'box', at: [x, y, z], half: [.922, .076, length / 2], rx })
  b.box(1.85, .126, length, x, y - .018, z, IRON, LOOK.metal, 0, { rx })
  for (let i = 0; i < 16; i++) {
    const k = (i + .5) / 16
    b.box(1.791, .061, length / 16 - .012, x, blocks - k * rise - .021, start + k * run,
      i % 2 ? 0xbc8055 : 0xcf9467, LOOK.wood, .008, { rx })
  }
  for (const e of [-1, 1]) {
    b.box(.086, .087, length, x + e * .885, y + .076, z, AMBER, LOOK.paint, .01, { rx })
    for (const k of [.09, .473]) {
      const height = blocks - k * rise - .066
      b.box(.115, height, .15, x + .789 * e, height / 2, start + run * k, IRON, LOOK.metal, .007)
    }
  }
}

/** The two legs by the harbour stand on the raised quay. The others
 * straddle the shore control, leaving the pavement and towpath open. */
function frame(b: Batch, g: THREE.Group, shapes: Shape[]): void {
  const lo = 33.318, hi = POST.x + .54, span = hi - lo, middle = (hi + lo) / 2
  for (const side of [-1, 1]) {
    const z = END * side
    for (const x of [43.181, POST.x]) {
      const start = x < 45 ? DECK : 0, h = RAIL - start
      b.box(.509, h, .503, x, start + h / 2, z, BLUE, LOOK.paint, .021)
        .box(.87, .224, .838, x, start + .112, z, IRON, LOOK.metal, .036)
        .box(.723, .453, .715, x, start + .415, z, TEAL, LOOK.paint, .022)
        .box(.542, .319, .543, x, start + 1.188, z, AMBER, LOOK.paint, .008)
        .box(.627, .585, .61, x, RAIL - .498, z, TEAL, LOOK.paint, .017)
      shapes.push({ kind: 'box', at: [x, start + h / 2, z], half: [.272, h / 2, .272] },
        { kind: 'box', at: [x, start + .31, z], half: [.401, .31, .396] })
      for (const k of [-1, 1]) {
        b.box(.593, h - 1.82, .047, x, start + h / 2 + .54, z + k * .249, TEAL, LOOK.paint, 0)
          .box(.051, .205, .543, x + k * .133, start + 1.191, z, IRON, LOOK.paint, 0, { rz: -.419 })
        for (const e of [-1, 1]) b.cyl(.045, .047, .135, x + k * .335, start + .24, z + e * .324, STEEL, LOOK.metal, 6)
      }
      b.box(.234, .237, 2.33, x, RAIL - 1.152, z - side * .938, TEAL, LOOK.paint, .009, { rx: .731 * side })
      const e = x < 45 ? 1 : -1
      b.box(2.88, .28, .3, x + e * 1.098, RAIL - 1.313, z, BLUE, LOOK.paint, .01, { rz: .751 * e })
      if (x < 45) b.box(3.81, .3, .316, x - 1.472, RAIL - 1.671, z, TEAL, LOOK.paint, .012, { rz: -.712 })
    }
    b.box(span, .563, .286, middle, RAIL, z, WHITE, LOOK.paint, .013)
    for (const d of [-1, 1]) {
      b.box(span, .083, .562, middle, RAIL + d * .305, z, WHITE, LOOK.gloss, .008)
      b.box(.217, .681, .572, middle + d * (span / 2 - .105), RAIL, z, AMBER, LOOK.paint, .011)
    }
    b.box(span - .66, .083, .126, middle, RAIL + .362, z, STEEL, LOOK.metal, .006)
    for (let x = lo + .56; x < hi - .38; x += 1.38) b.box(.064, .554, .493, x, RAIL, z, 0xd6cdbf, LOOK.paint, 0)
    shapes.push({ kind: 'box', at: [middle, RAIL, z], half: [span / 2, .368, .262] })
    const sx = 46.988
    b.box(5.53, 1.195, .139, sx, RAIL - .17, z + .343 * side, IRON, LOOK.paint, .04)
    const name = sign(['CLOD BOAT LIFT'], 5.379, 1.067, { bg: '#124569', border: '#ffbc38', ink: '#fff1cf', res: 115, backlit: true })
    name.position.set(sx, RAIL - .17, z + .417 * side)
    if (side < 0) name.rotation.y = Math.PI
    g.add(name)
  }
  // Arch over the bogies on the two intermediate supports. A beam
  // beneath the track would run straight through the travelling ropes.
  for (const x of [43.181, POST.x]) {
    const span = END + .718
    for (const e of [-1, 1]) {
      b.box(.46, .306, .971, x, RAIL - .529, e * (END + .439), BLUE, LOOK.paint, .011)
        .box(.389, 2.462, .345, x, RAIL + .633, e * span, TEAL, LOOK.paint, .017)
        .box(.442, .157, .392, x, RAIL + 1.49, e * span, WHITE, LOOK.paint, .016)
      shapes.push({ kind: 'box', at: [x, RAIL + .633, e * span], half: [.195, 1.231, .172] })
    }
    b.box(.438, .363, span * 2 + .423, x, RAIL + 1.892, 0, BLUE, LOOK.paint, .022)
    shapes.push({ kind: 'box', at: [x, RAIL + 1.892, 0], half: [.219, .182, span] })
  }
  b.box(.42, .335, END * 2, lo + .23, RAIL - .478, 0, BLUE, LOOK.paint, .022)
  shapes.push({ kind: 'box', at: [lo + .23, RAIL - .478, 0], half: [.212, .173, END] })
  // Ladder and winch control on the landward leg.
  for (const k of [-1, 1]) b.cyl(.039, .039, RAIL - .36, POST.x + .472, RAIL * .5, -END + .25 * k, AMBER, LOOK.paint, 7)
  for (let j = 1; j <= 22; j++) b.cyl(.027, .027, .514, POST.x + .472, j * .381, -END, AMBER, LOOK.metal, 7, FACE)
  b.box(.92, .456, .297, POST.x, 1.894, END + .338, IRON, LOOK.paint, .024)
  const label = sign(['SHORE'], .863, .384, { ink: '#172f4a', bg: '#ffbb38', res: 238 })
  label.position.set(POST.x, 1.894, END + .491)
  g.add(label)
}

function spreader(): THREE.Mesh {
  const b = new Batch()
  for (const side of [-1, 1]) {
    b.box(.42, .42, END * 2 + .944, 1.189 * side, .699, 0, AMBER, LOOK.gloss, .019)
    for (const e of [-1, 1]) {
      const z = TACKLE.z * e
      b.box(.55, .635, .52, TACKLE.x * side, .287, z, IRON, LOOK.metal, .038)
        .cyl(.149, .172, .613, TACKLE.x * side, .25, z, STEEL, LOOK.metal, 12, FACE)
        .cyl(.279, .279, .251, side * 1.187, .665, e * END, IRON, LOOK.rubber, 12, FACE)
        .box(.718, .569, .157, side * 1.189, .655, (END + .273) * e, BLUE, LOOK.gloss, .03)
        .cyl(.152, .152, .2, side * 1.187, .665, e * (END + .307), STEEL, LOOK.metal, 10, FACE)
    }
    b.box(2.05, .27, .328, 0, .752, 2.334 * side, AMBER, LOOK.paint, .013)
  }
  b.box(1.555, .557, 1.11, 0, .845, 0, BLUE, LOOK.gloss, .063)
    .cyl(.252, .252, 2.386, 0, .805, 0, IRON, LOOK.metal, 12, FACE)
  return b.mesh()
}

/** Wind the line onto four matching drums. The ochre stripe makes
 * their speed and reversal legible from the foot of the ramp. */
function drum(): THREE.Mesh {
  const b = new Batch()
  b.cyl(.175, .175, 2.872, 0, 0, 0, STEEL, LOOK.metal, 16, FACE)
  for (const e of [-1, 1]) {
    for (let j = -4; j <= 4; j++) b.ring(.189, .026, 0, 0, e * TACKLE.z + j * .051, IRON, LOOK.rubber, {}, 14)
    for (const f of [-1, 1]) b.cyl(.266, .266, .062, 0, 0, e * TACKLE.z + f * .259, AMBER, LOOK.gloss, 16, FACE)
    b.box(.371, .091, .032, 0, 0, e * 1.441, IRON, LOOK.paint, .006)
      .cyl(.061, .061, .071, 0, 0, e * 1.439, STEEL, LOOK.metal, 6, FACE)
  }
  return b.mesh()
}

/** The four cables share one shear transform so they land on the
 * sling eyes even when the boat is swinging behind the carriage. */
export class Gantry {
  readonly trolley = spreader()
  readonly ropes: THREE.Mesh
  private readonly drums = [drum(), drum()]
  private readonly light: THREE.Mesh
  constructor(s: Site, water: Water, yards: Yards) {
    const g = new THREE.Group(), b = new Batch(), shapes: Shape[] = []
    frame(b, g, shapes)
    cradle(b, shapes)
    yards.flags(49.157, BERTH.z + .861, 5.885, 11.82, 0xa39d8f, LOOK.setts)
    for (const side of [-1, 1]) b.box(.097, .012, 8.89, BERTH.land + side * 1.696, .019, -.111, 0xffd568, LOOK.paint, 0)
    b.cyl(.158, .178, .267, POST.x, 2.327, END + .308, 0x86481f, LOOK.gloss, 12)
      .cyl(.211, .214, .104, POST.x, 2.149, END + .308, IRON, LOOK.metal, 12)
    this.light = keepWithParent(new Batch().cyl(.166, .181, .276, POST.x, 2.328, END + .308, 0xffc234, LOOK.lamp, 12).mesh(false))
    this.light.visible = false
    g.add(b.mesh(), this.light)
    g.userData.stir = 0
    s.add({ name: 'Harbour gantry', cover: 'street', value: 1650, nature: 'fixed', at: [0, 0, BERTH.z], object: g, shapes })
    const wires = new Batch()
    for (const e of [-1, 1]) for (const k of [-1, 1]) {
      wires.cyl(.024, .024, 1, e * TACKLE.x, .5, k * TACKLE.z, IRON, LOOK.metal, 7)
    }
    this.ropes = wires.mesh()
    this.ropes.matrixAutoUpdate = false
    for (const [i, spool] of this.drums.entries()) {
      spool.position.set((i ? 1 : -1) * (TACKLE.x - .202), -.218, 0)
      this.trolley.add(spool)
    }
    s.scene.add(this.trolley, this.ropes)
    water.reflection.add(g)
    water.reflection.add(this.ropes)
    water.reflection.add(this.trolley)
  }

  follow(w: Winch, time: number): void {
    const lit = w.moving && time % (w.stopped ? .258 : .843) < (w.stopped ? .137 : .482)
    if (lit !== this.light.visible) {
      this.light.visible = lit
      this.light.parent!.userData.stir++
    }
    this.trolley.position.set(w.carriage, RAIL, BERTH.z)
    const y = w.y + TACKLE.y + .066
    const length = Math.hypot(RAIL - .218 - y, w.carriage - w.x)
    this.drums[0]!.rotation.z = length / .202
    this.drums[1]!.rotation.z = -length / .202
    this.ropes.matrix.set(1, w.carriage - w.x, 0, w.x,
      0, RAIL - .218 - y, 0, y,
      0, 0, 1, BERTH.z, 0, 0, 0, 1)
    this.ropes.matrixWorldNeedsUpdate = true
  }
}
