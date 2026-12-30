import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape } from '../physics/thing.ts'
import { FLIGHT, HALL_END, type Well } from './interiors.ts'
import { exitPlate, letter } from './plates.ts'

const NAVY = 0x233346, GOLD = 0xffbc36, MILK = 0xffedc1
const flat = { rx: -Math.PI / 2 }

/** The dark kickboard, horizontal rails and posts share a single solid per
 * side. The short front panel ends at the centre rail of the two flights. */
function guard(b: Batch, shapes: Shape[], x: number, y: number, z: number, length: number, along = false): void {
  const half = length / 2
  shapes.push({ kind: 'box', half: along ? [.063, .51, half] : [half, .51, .063], at: [x, y + .51, z] })
  b.at(x, y, z, along ? Math.PI / 2 : 0, () => {
    b.box(length, .155, .098, 0, .07, 0, NAVY, LOOK.metal, 0)
    b.box(length, .035, .109, 0, .146, 0, GOLD, LOOK.paint, 0)
    b.box(length, .057, .063, 0, .51, 0, NAVY, LOOK.metal, 0)
    b.box(length, .082, .127, 0, .985, 0, GOLD, LOOK.paint, .018)
    const n = Math.ceil(length / 1.57)
    for (let i = 0; i <= n; i++) {
      const at = (length - .09) * (i / n - .5)
      b.box(.086, .98, .082, at, .47, 0, NAVY, LOOK.metal, 0)
      b.box(.143, .19, .141, at, .091, 0, NAVY, LOOK.metal, 0)
      b.box(.108, .083, .107, at, .884, 0, MILK, LOOK.paint, 0)
    }
  })
}

/** Leave room for the pencils to turn. The painted lane meets the line
 * on the descending tread, even when the sling points away from town. */
export function roofWalk(b: Batch, shapes: Shape[], { x, end }: Well, y: number): void {
  const entry = x + FLIGHT / 2, closed = x - FLIGHT / 2
  for (const side of [-1, 1]) {
    guard(b, shapes, x + side * FLIGHT, y, -(end + HALL_END) / 2, end - HALL_END, true)
  }
  guard(b, shapes, x, y, -end + .06, 2 * FLIGHT - .12)
  guard(b, shapes, closed, y, -HALL_END, FLIGHT - .12)
  b.at(closed, y, -HALL_END + .065, 0, () => {
    b.box(1.12, .48, .061, 0, .581, 0, GOLD, LOOK.paint, 0)
    b.at(0, .58, .013, 0, () => exitPlate(b, 0), 1.12)
  })
  for (const side of [-1, 1]) {
    const a = entry + side * FLIGHT / 2
    b.box(.151, .13, .151, a, 1.037 + y, -HALL_END, NAVY, LOOK.metal, 0)
    b.box(.117, .108, .117, a, 1.14 + y, -HALL_END, 0xffdb72, LOOK.lamp, .016)
  }
  const near = 3.5, length = HALL_END - near, mid = -near - length / 2
  b.box(1.16, .012, length, entry, y + .006, mid, NAVY, LOOK.paint, 0)
  for (const side of [-1, 1]) b.box(.057, .009, length, entry + side * .529, y + .015, mid, GOLD, LOOK.paint, 0)
  for (const d of [4, 5.95, 6.92]) b.put(letter('>'), GOLD, LOOK.glow, entry, y + .02, -d, { ...flat, rz: Math.PI / 2, s: .05 })
  Array.from('EXIT').forEach((ch, i) => b.put(letter(ch), MILK, LOOK.glow, entry + (i - 1.5) * .234, y + .02, -4.96, { ...flat, s: .023 }))
  b.box(.081, .012, .52, entry, y + .017, -HALL_END + .26, GOLD, LOOK.paint, 0)
}

/** At ground level the gold line turns along the corridor and through the
 * lobby. It ends before the swing of the street door. */
export function streetLine(b: Batch, well: Well, at: number, y: number): void {
  const from = well.x - FLIGHT / 2, z = -HALL_END + .96
  for (const x of [from, at]) {
    b.box(.078, .008, .98, x, y, z + (x === from ? -.48 : .48), GOLD, LOOK.glow, 0)
  }
  b.box(at - from, .008, .078, (from + at) / 2, y, z, GOLD, LOOK.glow, 0)
  for (let x = from + .84; x < at - .33; x += 1.89) b.put(letter('>'), GOLD, LOOK.glow, x, y + .007, z, { ...flat, s: .032 })
  b.put(letter('>'), GOLD, LOOK.glow, at, y + .007, z + .54, { ...flat, rz: -Math.PI / 2, s: .032 })
}
