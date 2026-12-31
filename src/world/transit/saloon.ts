import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const IVORY = 0xfff0d2, ROOF = 0xf7e7c7
const TEAL = 0x0d515b, TEAL_DARK = 0x08363e
const TANGERINE = 0xf26a2b
const MARINE = 0x2f73a8, MARINE_DEEP = 0x235b87, MARINE_PLINTH = 0x173b58
const DARK_STEEL = 0x27343a, GUNMETAL = 0x3c4b50, UNDER = 0x1c272b
const GOLD = 0xd9aa52
const FLOOR = 0x756c60
const WARM = 0xffe5a0

const SIDES = [-1, 1] as const
const AXLES = [-2.68, -1.64, 1.64, 2.68] as const
const BOGIES = [-2.16, 2.16] as const
const SEGMENTS = [-2.135, 2.135] as const
const PAIRS = [-1.995, 1.995] as const
const PIERS = [
  [-3.15, .18], [-2.12, .12], [-1.04, .16],
  [1.04, .16], [2.12, .12], [3.15, .18],
] as const
const QZ = Math.PI / 2

/**
 * Open-windowed electric passenger coach saloon.
 * Deck y = 0, body 2.52 x 6.80, roof top 2.86, wheel bottoms -0.68.
 * Side doorways stay clear at z = -0.96..+0.96, y = 0..2.22, x = +/-1.21.
 * Everything stays inside x +/-1.26, z +/-3.40, y -0.68..2.86.
 */
export function saloon(b: Batch, draft = false): void {
  if (draft) {
    b.box(2.52, .12, 6.78, 0, -.06, 0, FLOOR, LOOK.matte, .02)
    b.box(2.08, .16, 6.05, 0, -.19, 0, UNDER, LOOK.metal, .03)
    for (const z of AXLES) for (const s of SIDES) b.cyl(.32, .32, .14, s * .765, -.36, z, 0x2a3338, LOOK.metal, 12, { rz: QZ })

    for (const s of SIDES) {
      for (const z of SEGMENTS) {
        b.box(.12, .88, 2.35, s * 1.20, .44, z, TEAL, LOOK.gloss, .03)
        b.box(.12, .16, 2.35, s * 1.20, .96, z, TANGERINE, LOOK.gloss, .03)
      }
      b.box(.12, .22, 6.62, s * 1.20, 2.33, 0, IVORY, LOOK.gloss, .03)
    }
    for (const e of SIDES) {
      b.box(2.52, 1.04, .15, 0, .52, e * 3.31, TEAL, LOOK.gloss, .03)
      b.box(2.52, 1.40, .15, 0, 1.74, e * 3.31, IVORY, LOOK.gloss, .03)
    }
    b.box(2.52, .34, 6.80, 0, 2.61, 0, ROOF, LOOK.gloss, .10)
    for (const s of SIDES) for (const p of PAIRS) b.box(.56, .12, 1.64, s * .868, .43, p, MARINE, LOOK.paint, .045)
    for (const s of SIDES) b.box(.05, .05, 5.90, s * .86, 2.15, 0, GOLD, LOOK.metal, .02)
    return
  }

  // Flat deck, underframe equipment, bogies and matching motorcab wheelsets.
  b.box(2.52, .12, 6.78, 0, -.06, 0, FLOOR, LOOK.matte, .02)
  b.box(2.08, .16, 6.05, 0, -.19, 0, UNDER, LOOK.metal, .03)
  b.box(1.16, .25, 1.15, 0, -.22, -.38, 0x2b3a3e, LOOK.metal, .04)
  b.box(.46, .20, .50, 0, -.20, .55, 0x344549, LOOK.metal, .03)
  b.cyl(.11, .11, 1.10, -.46, -.24, .88, TEAL_DARK, LOOK.metal, 12, { rx: QZ })
  b.cyl(.10, .10, 1.10, .46, -.24, .88, DARK_STEEL, LOOK.metal, 12, { rx: QZ })
  for (const z of BOGIES) {
    for (const s of SIDES) {
      b.box(.12, .20, 1.38, s * .575, -.40, z, 0x263237, LOOK.metal, .04)
      b.cyl(.10, .10, .20, s * .575, -.22, z, 0x7f8c8b, LOOK.metal, 10)
    }
    b.box(1.16, .14, .38, 0, -.30, z, 0x2f3d41, LOOK.metal, .035)
  }
  for (const z of AXLES) {
    b.cyl(.055, .055, 1.56, 0, -.36, z, 0x1f282c, LOOK.metal, 10, { rz: QZ })
    for (const s of SIDES) {
      b.cyl(.32, .32, .14, s * .765, -.36, z, 0x2a3338, LOOK.metal, 14, { rz: QZ })
      b.cyl(.105, .105, .036, s * .842, -.36, z, GOLD, LOOK.metal, 10, { rz: QZ })
    }
  }

  // Side walls: teal lower panels, tangerine waist band, ivory window surround.
  // Segments stop at z = +/-0.96, with clear sliding door bays on both sides.
  for (const s of SIDES) {
    for (const z of SEGMENTS) {
      b.box(.12, .88, 2.35, s * 1.20, .44, z, TEAL, LOOK.gloss, .03)
      b.box(.12, .16, 2.35, s * 1.20, .96, z, TANGERINE, LOOK.gloss, .03)
      b.box(.12, .38, 2.35, s * 1.20, 2.25, z, IVORY, LOOK.gloss, .03)
    }
    for (const [z, w] of PIERS) b.box(.12, 1.02, w, s * 1.20, 1.55, z, IVORY, LOOK.gloss, .02)
    b.box(.12, .22, 1.92, s * 1.20, 2.33, 0, IVORY, LOOK.gloss, .03)
    b.box(.04, .045, 2.12, s * 1.24, 2.265, 0, GUNMETAL, LOOK.metal, .015)
  }

  // End bulkheads with open paired gangway windows, tangerine waist and bumper sills.
  for (const e of SIDES) {
    b.box(2.52, .88, .15, 0, .44, e * 3.31, TEAL, LOOK.gloss, .03)
    b.box(2.52, .16, .15, 0, .96, e * 3.31, TANGERINE, LOOK.gloss, .03)
    b.box(2.52, .36, .15, 0, 2.26, e * 3.31, IVORY, LOOK.gloss, .03)
    b.box(.20, 1.04, .15, 0, 1.56, e * 3.31, IVORY, LOOK.gloss, .025)
    for (const s of SIDES) b.box(.28, 1.04, .15, s * 1.12, 1.56, e * 3.31, IVORY, LOOK.gloss, .025)
    b.box(2.34, .14, .09, 0, .25, e * 3.355, DARK_STEEL, LOOK.metal, .04)
  }

  // Cream roof to y = 2.86, lit interior strip in an ivory ceiling housing.
  b.box(2.52, .34, 6.80, 0, 2.61, 0, ROOF, LOOK.gloss, .10)
  b.box(1.86, .14, 5.90, 0, 2.79, 0, IVORY, LOOK.gloss, .06)
  b.box(.48, .036, 5.00, 0, 2.422, 0, IVORY, LOOK.matte, .015)
  b.box(.26, .045, 4.86, 0, 2.40, 0, WARM, LOOK.lamp, .018)

  // Eight marine blue inward-facing seats in two pairs per side.
  for (const s of SIDES) {
    for (const p of PAIRS) {
      b.box(.36, .37, 1.56, s * .868, .185, p, MARINE_PLINTH, LOOK.paint, .035)
      for (const dz of [-.415, .415] as const) {
        const z = p + dz
        b.box(.56, .12, .76, s * .868, .43, z, MARINE, LOOK.paint, .05)
        b.box(.16, .68, .76, s * 1.06, .78, z, MARINE_DEEP, LOOK.paint, .05)
      }
    }
  }

  // Gold overhead grab rails and stanchions, kept out of the door bays and aisle.
  for (const s of SIDES) {
    for (const z of [-2.15, 2.15] as const) {
      b.box(.05, .05, 2.14, s * .86, 2.15, z, GOLD, LOOK.metal, .02)
      b.cyl(.028, .028, 2.13, s * .86, 1.065, z > 0 ? 1.10 : -1.10, GOLD, LOOK.metal, 8)
    }
  }
}

/** One sliding door half leaf, centred at the origin: x +/-0.035, z +/-0.48, y 0..2.22. */
export function slider(b: Batch): void {
  b.box(.07, .88, .96, 0, .44, 0, TEAL, LOOK.gloss, .025)
  b.box(.07, .16, .96, 0, .96, 0, TANGERINE, LOOK.gloss, .025)
  for (const z of [-.43, .43] as const) b.box(.07, 1.18, .10, 0, 1.63, z, IVORY, LOOK.gloss, .025)
  b.box(.07, .10, .96, 0, 2.17, 0, IVORY, LOOK.gloss, .02)
}
