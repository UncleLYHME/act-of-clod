import * as THREE from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const Q = Math.PI / 2
const pick = <T,>(xs: readonly T[], i: number): T => xs[((i % xs.length) + xs.length) % xs.length]!
const TURQ = 0x164f54, CREAM = 0xf4e7c6, CORAL = 0xe66f51, BRASS = 0xcf9e48
const INK = 0x22282a, RUBBER = 0x262b2c, GREEN = 0x4bd579
const HOSE = [[.40,.654,.300],[.456,.56,.334],[.506,.438,.342],[.508,.318,.312],[.444,.238,.262],[.360,.228,.226],[.318,.306,.210]] as const
/** Arc of the checkup dial, measured from straight up; +a is to the right. */
const arc = (b: Batch, r0: number, r1: number, a0: number, a1: number, c: number, z: number, seg = 8): void => {
  b.put(new THREE.RingGeometry(r0, r1, seg, 1, Q - a1, a1 - a0), c, LOOK.gloss, 0, 1.36, z)
}

/**
 * Retro enamel self-service checkup kiosk, centred on x/z, floor y=0, front +Z.
 * Bounds: 1.19 wide, 1.77 high, .77 deep. Dial centre (0, 1.36, .366), face r=.282;
 * tallest ink reaches z=.379. Green button centre (0, .93, .38). Pointer sits above at z=.391.
 */
export function checkup(b: Batch, draft: boolean): void {
  if (draft) {
    // 10 primitives: plinth, body, cap, meter drum/face/arc, button pod, cuff and hose.
    b.box(1.19, .10, .77, 0, .05, 0, TURQ, LOOK.enamel, .03)
    b.box(.98, 1.54, .60, 0, .87, -.085, TURQ, LOOK.enamel, .10)
    b.box(1.08, .13, .62, 0, 1.705, -.075, CREAM, LOOK.enamel, .04)
    b.cyl(.306, .318, .155, 0, 1.36, .285, BRASS, LOOK.metal, 20, { rx: Q })
    b.cyl(.282, .282, .014, 0, 1.36, .366, CREAM, LOOK.gloss, 24, { rx: Q })
    arc(b, .162, .231, -1.16, 1.16, CORAL, .374, 18)
    b.box(.38, .28, .19, 0, .89, .275, CORAL, LOOK.enamel, .06)
    b.cyl(.052, .052, .010, 0, .93, .38, GREEN, LOOK.lamp, 16, { rx: Q })
    b.ring(.083, .030, .40, .80, .287, CREAM, LOOK.enamel, undefined, 16)
    b.pipe(HOSE, .019, RUBBER, LOOK.rubber, 12)
    return
  }
  // Plinth, sock stripe, enamel cabinet and cream cheeks with brass reveals.
  b.box(1.19, .10, .77, 0, .05, 0, TURQ, LOOK.enamel, .03)
  b.box(1.02, .030, .012, 0, .057, .379, CORAL, LOOK.enamel, .008)
  b.box(.98, 1.54, .60, 0, .87, -.085, TURQ, LOOK.enamel, .10)
  for (const e of [-1, 1]) {
    b.box(.10, .78, .42, e * .535, .76, -.09, CREAM, LOOK.enamel, .035)
    b.box(.016, .64, .012, e * .54, .76, .122, BRASS, LOOK.metal, .004)
  }
  // Cream cap, coral crown and brass brow.
  b.box(1.08, .09, .62, 0, 1.685, -.075, CREAM, LOOK.enamel, .04)
  b.box(.56, .06, .44, 0, 1.74, -.075, CORAL, LOOK.enamel, .025)
  b.box(1.06, .022, .024, 0, 1.65, .236, BRASS, LOOK.metal, .006)

  // Brass meter housing, cream face and bezel.
  b.cyl(.306, .318, .155, 0, 1.36, .285, BRASS, LOOK.metal, 28, { rx: Q })
  b.cyl(.282, .282, .014, 0, 1.36, .366, CREAM, LOOK.gloss, 32, { rx: Q })
  b.ring(.292, .014, 0, 1.36, .366, BRASS, LOOK.metal, undefined, 28)
  // Five arc sections from teal (left) through green and gold to red (right).
  const SCALE = [0x209c98, 0x74b86d, 0xf0c34c, 0xf18a4e, 0xdc4a44] as const
  const gap = .026, span = (2.32 - gap * 4) / 5
  for (let i = 0; i < 5; i++) {
    const a0 = -1.16 + i * (span + gap)
    arc(b, .162, .231, a0, a0 + span, SCALE[i]!, .374)
  }
  // Nine raised ink ticks; fronts finish at z=.379, leaving the pointer clear at .391.
  for (let i = 0; i < 9; i++) {
    const a = -1.16 + i * .29, big = i === 4
    b.box(big ? .016 : .012, big ? .044 : .036, .014, Math.sin(a) * .254, 1.36 + Math.cos(a) * .254, .372, INK, LOOK.matte, 0, { rz: -a })
  }
  b.cyl(.044, .048, .012, 0, 1.36, .371, BRASS, LOOK.metal, 20, { rx: Q })

  // Coral control pod with brass-rimmed green button centred at (0, .93, .38).
  b.box(.38, .28, .19, 0, .89, .275, CORAL, LOOK.enamel, .06)
  b.cyl(.052, .052, .010, 0, .93, .38, GREEN, LOOK.lamp, 18, { rx: Q })
  b.ring(.063, .009, 0, .93, .371, BRASS, LOOK.metal, undefined, 20)

  // Cream lower panel: coral cross, brass rule and coin/card slot.
  b.box(.62, .50, .05, -.06, .40, .228, CREAM, LOOK.enamel, .035)
  b.box(.052, .19, .014, -.24, .40, .259, CORAL, LOOK.enamel, .006)
  b.box(.19, .052, .012, -.24, .40, .258, CORAL, LOOK.enamel, .006)
  b.box(.56, .018, .012, -.06, .585, .258, BRASS, LOOK.metal, .005)
  b.box(.16, .045, .012, .085, .38, .259, BRASS, LOOK.metal, .006)
  b.box(.11, .012, .006, .085, .38, .267, INK, LOOK.matte, .003)

  // Moulded cuff, rubber lining, coral strap, brass nozzle and looping air hose.
  b.box(.20, .34, .05, .40, .80, .238, CORAL, LOOK.enamel, .045)
  b.cyl(.058, .058, .03, .40, .80, .278, RUBBER, LOOK.rubber, 14, { rx: Q })
  b.ring(.083, .030, .40, .80, .287, CREAM, LOOK.enamel, undefined, 22)
  b.box(.072, .072, .024, .40, .712, .300, CORAL, LOOK.enamel, .012)
  b.cyl(.019, .023, .045, .40, .672, .300, BRASS, LOOK.metal, 10)
  b.pipe(HOSE, .019, RUBBER, LOOK.rubber, 18)
}

const OAK = 0xc8965e, OAK_D = 0x996a42, BONE = 0xf2eee2, SAGE = 0xdfe8dc, FOREST = 0x1e463f
const PAPER = 0xfff6e6
const SH = [.17, .56, .95, 1.34] as const
const BX = [-.765, -.255, .255, .765] as const
const ROSE = [0xe56b63, 0xf08a78, 0xf2a38d, 0xd95760] as const
const MINT = [0x2a9d8f, 0x5bb8a7, 0x82cdbd, 0x318b84] as const
const AMBER = [0xf2b84b, 0xef8f3c, 0xffd166, 0xe89e38] as const
const BLUE = [0x5d7bd0, 0x7d6ac8, 0xa58bd8, 0x4767b5] as const
const CAPS = [0xf7f2e6, 0x214a44, 0xf7f2e6, 0xdfb05c] as const
const TABS = [0xdf5a5a, 0x2a9d8f, 0xe6a23a, 0x6675c9] as const
const SECTION = [0xe56b63, 0x2a9d8f, 0xf2b84b, 0x5d7bd0] as const

/**
 * Modern pharmacy shelving unit, centred on x/z, floor y=0, front +Z.
 * Bounds: 2.20 wide, 1.84 high, .56 deep. Four bays of stock, dividers and price cards.
 */
export function pharmacyRack(b: Batch, draft: boolean): void {
  if (draft) {
    // 10 primitives: plinth, cap, back, three shelf bars and four colour bays.
    b.box(2.2, .09, .56, 0, .045, 0, FOREST, LOOK.matte, .025)
    b.box(2.2, .10, .56, 0, 1.79, 0, BONE, LOOK.matte, .035)
    b.box(2.2, 1.65, .10, 0, .915, -.23, SAGE, LOOK.matte, .02)
    for (const y of [.56, .95, 1.34]) b.box(2.12, .045, .48, 0, y - .0225, .02, OAK, LOOK.wood, .012)
    for (let i = 0; i < 4; i++) b.box(.44, 1.56, .34, BX[i]!, .88, -.01, SECTION[i]!, LOOK.matte, .04)
    return
  }
  // Forest plinth, bone cap, uprights, sage back and oak shelves with dark nosings.
  b.box(2.2, .09, .56, 0, .045, 0, FOREST, LOOK.matte, .025)
  b.box(2.2, .10, .56, 0, 1.79, 0, BONE, LOOK.matte, .035)
  for (const e of [-1, 1]) b.box(.08, 1.65, .54, e * 1.06, .915, -.01, BONE, LOOK.matte, .03)
  b.box(2.04, 1.65, .04, 0, .915, -.255, SAGE, LOOK.matte, 0)
  for (let i = 0; i < 4; i++) {
    const y = SH[i]!, h = i ? .045 : .08
    b.box(2.04, h, .50, 0, y - h / 2, 0, OAK, LOOK.wood, .012)
    b.box(2.04, .045, .028, 0, y - .024, .262, OAK_D, LOOK.wood, .007)
  }
  for (const x of [-.51, 0, .51]) b.box(.035, 1.58, .44, x, .92, -.01, BONE, LOOK.matte, .012)

  const boxStock = (x: number, y: number, w: number, h: number, c: number, lab: boolean): void => {
    b.box(w, h, .15, x, y + h / 2, .145, c, LOOK.gloss, .016)
    if (lab) b.box(w * .66, h * .23, .012, x, y + h * .57, .225, PAPER, LOOK.matte, .003)
  }
  const bottleStock = (x: number, y: number, r: number, h: number, c: number, cap: number, lab: boolean): void => {
    b.cyl(r * .86, r, h, x, y + h / 2, .145, c, LOOK.gloss, 12)
    b.cyl(r * .52, r * .52, .045, x, y + h + .0225, .145, cap, LOOK.gloss, 10)
    if (lab) b.box(r * 1.25, .062, .012, x, y + h * .45, .145 + r - .001, PAPER, LOOK.matte, .003)
  }

  // Four colour-coded bays: rose boxes, mint bottles, amber mixed, blue mixed.
  for (let bay = 0; bay < 4; bay++) {
    const bx = BX[bay]!
    for (let row = 0; row < 4; row++) {
      const y = SH[row]!, k = row * 2
      for (let slot = 0; slot < 2; slot++) {
        const x = bx + (slot ? .112 : -.112)
        const vh = (slot ? .012 : -.006) + (row === 3 ? .01 : 0)
        if (bay === 0) boxStock(x, y, .145 + (slot ? .012 : 0), .265 + vh, pick(ROSE, k + slot + 1), (row + slot) % 2 === 0)
        else if (bay === 1) bottleStock(x, y, .052 + (slot ? .004 : 0), .195 + (row % 2) * .012 - slot * .008, pick(MINT, k + slot + 2), pick(CAPS, k + slot), (row + slot) % 2 === 0)
        else if (bay === 2) {
          if (slot === 0) boxStock(x, y, .15, .258 + vh, pick(AMBER, row + 1), row % 2 === 0)
          else bottleStock(x, y, .056, .188 + (row % 2) * .012, pick(AMBER, row + 3), pick(CAPS, row + 1), row % 2 === 1)
        } else {
          if (slot === 0) bottleStock(x, y, .054, .192 + (row % 2) * .01, pick(BLUE, row + 2), pick(CAPS, row + 3), row % 2 === 1)
          else boxStock(x, y, .14, .25 + vh, pick(BLUE, row), row % 2 === 0)
        }
      }
      b.box(.105, .050, .006, bx, y - .029, .273, PAPER, LOOK.matte, .003)
      b.box(.050, .010, .004, bx, y - .022, .277, pick(TABS, bay), LOOK.gloss, 0)
    }
  }
}
