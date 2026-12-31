import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const PETROL = 0x143f3b
const DEEP = 0x174650
const TEAL = 0x2b858b
const IVORY = 0xf3ead8
const TANGERINE = 0xf5822e
const GOLD = 0xe7b04b
const WARM = 0xffe2a6

const COL_X = 1.245
const COL_Z = 1.135
const HALF_PI = Math.PI / 2

/**
 * Toy-city transit station lift shaft.
 * Footprint x +/-1.36, z +/-1.25; top at height + 3.27.
 * Front (+Z) is open at y 0..2.47 and height..height+2.47,
 * with open steel guard for y 2.5..height. Interior stays clear
 * for x +/-1.13, z +/-1.038, y -0.18..height+2.48.
 */
export function shaft(b: Batch, height: number, draft = false): void {
  const h = height
  const yc = (h + 2.54) / 2

  if (draft) {
    // Columns, crown and light guard frame (18 box/cyl calls).
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.cyl(.095, .095, h + 2.58, sx * COL_X, (h + 2.58) / 2, sz * COL_Z, TEAL, LOOK.gloss, 10)
    }
    b.box(2.38, .11, .065, 0, 2.56, 1.12, TEAL, LOOK.gloss, .02)
    b.box(2.38, .12, .065, 0, h - .065, 1.12, TEAL, LOOK.gloss, .02)
    for (const sx of [-1, 1]) b.box(.055, h - 2.74, .055, sx * .44, h / 2 + 1.245, 1.12, TEAL, LOOK.gloss, .012)
    const rearL = Math.hypot(h - 2.82, 2.32), rearA = Math.atan2(2.32, h - 2.82)
    for (const s of [-1, 1]) b.box(.05, rearL, .055, 0, yc, -1.145, DEEP, LOOK.metal, .012, { rz: s * rearA })
    b.box(2.72, .16, 2.50, 0, h + 2.58, 0, TEAL, LOOK.gloss, .025)
    b.box(2.64, .36, 2.42, 0, h + 2.84, 0, IVORY, LOOK.gloss, .03)
    b.box(2.72, .07, 2.50, 0, h + 3.055, 0, TANGERINE, LOOK.paint, .015)
    b.box(2.62, .18, 2.40, 0, h + 3.18, 0, TEAL, LOOK.gloss, .025)
    b.box(1.50, .025, .08, 0, 2.495, 1.12, WARM, LOOK.lamp, .008)
    b.box(1.50, .025, .08, 0, h + 2.495, 1.12, WARM, LOOK.lamp, .008)
    return
  }

  // Cast feet, petrol-teal columns and gold collars.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * COL_X, z = sz * COL_Z
    b.cyl(.10, .11, .16, x, .08, z, PETROL, LOOK.metal, 8)
    b.cyl(.095, .095, h + 2.44, x, h / 2 + 1.36, z, TEAL, LOOK.gloss, 12)
    b.cyl(.108, .108, .055, x, .215, z, GOLD, LOOK.metal, 12)
  }

  // Front guard: sill, tangerine pin-stripe, head rail and twin mullions.
  b.box(2.38, .11, .065, 0, 2.56, 1.12, TEAL, LOOK.gloss, .02)
  b.box(2.34, .028, .022, 0, 2.58, 1.153, TANGERINE, LOOK.paint, .006)
  b.box(2.38, .12, .065, 0, h - .065, 1.12, TEAL, LOOK.gloss, .02)
  for (const sx of [-1, 1]) b.box(.055, h - 2.74, .055, sx * .44, h / 2 + 1.245, 1.12, TEAL, LOOK.gloss, .012)

  // Sparse horizontal transoms across the open front.
  const mid = Math.max(1, Math.round((h - 2.74) / 1.85 - 1))
  for (let i = 1; i <= mid; i++) {
    b.box(2.38, .045, .045, 0, 2.615 + ((h - 2.74) * i) / (mid + 1), 1.12, DEEP, LOOK.metal, .01)
  }

  // Narrow warm downlights over the lower and upper landings.
  for (const x of [-.42, .42]) {
    b.box(.50, .025, .08, x, 2.495, 1.12, WARM, LOOK.lamp, .008)
    b.box(.50, .025, .08, x, h + 2.495, 1.12, WARM, LOOK.lamp, .008)
  }

  // Open steel X-bracing on both sides and the rear.
  const sideL = Math.hypot(h - 2.78, 2.2), sideA = Math.atan2(2.2, h - 2.78)
  for (const sx of [-1, 1]) {
    b.box(.055, sideL, .05, sx * 1.295, yc, 0, DEEP, LOOK.metal, .012, { rx: sideA })
    b.box(.055, sideL, .05, sx * 1.295, yc, 0, DEEP, LOOK.metal, .012, { rx: -sideA })
    b.box(.05, .055, 2.20, sx * 1.295, yc, 0, TEAL, LOOK.gloss, .012)
  }
  b.box(2.38, .10, .055, 0, 2.56, -1.145, TEAL, LOOK.gloss, .018)
  b.box(2.38, .12, .055, 0, h - .065, -1.145, TEAL, LOOK.gloss, .018)
  const rearL = Math.hypot(h - 2.82, 2.32), rearA = Math.atan2(2.32, h - 2.82)
  for (const s of [-1, 1]) b.box(.05, rearL, .055, 0, yc, -1.145, DEEP, LOOK.metal, .012, { rz: s * rearA })

  // Ivory machine room cornice, tangerine band, teal cap and twin pulley hints.
  b.box(2.72, .16, 2.50, 0, h + 2.58, 0, TEAL, LOOK.gloss, .025)
  b.box(2.64, .36, 2.42, 0, h + 2.84, 0, IVORY, LOOK.gloss, .03)
  b.box(2.72, .07, 2.50, 0, h + 3.055, 0, TANGERINE, LOOK.paint, .015)
  b.box(2.62, .12, 2.40, 0, h + 3.15, 0, TEAL, LOOK.gloss, .025)
  b.box(.86, .06, .52, 0, h + 3.24, 0, TEAL, LOOK.gloss, .015)
  for (const sx of [-1, 1]) {
    const x = sx * .54
    b.cyl(.145, .145, .03, x, h + 2.84, 1.223, GOLD, LOOK.metal, 18, { rx: HALF_PI })
    b.cyl(.042, .042, .024, x, h + 2.84, 1.238, DEEP, LOOK.metal, 12, { rx: HALF_PI })
  }
}

/**
 * Lift car interior, floor top at local y=0, slab depth .16.
 * Footprint x +/-1.09, z +/-1.00; open front (+Z), three waist-high
 * railings, gold handrails, ceiling 2.28..2.42 with warm lights.
 */
export function cage(b: Batch, draft = false): void {
  if (draft) {
    // Floor slab, corner posts, waist rails, roof and one lamp (10 calls).
    b.box(2.16, .16, 1.98, 0, -.08, 0, PETROL, LOOK.metal, .025)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(.07, 2.28, .07, sx * 1.055, 1.14, sz * .965, TEAL, LOOK.gloss, .012)
    b.box(2.08, .055, .06, 0, 1.06, -.965, TEAL, LOOK.gloss, .012)
    for (const sx of [-1, 1]) b.box(.06, .055, 1.93, sx * 1.055, 1.06, 0, TEAL, LOOK.gloss, .012)
    b.box(2.16, .14, 1.98, 0, 2.35, 0, IVORY, LOOK.gloss, .02)
    b.box(1.20, .02, .16, 0, 2.27, 0, WARM, LOOK.lamp, .008)
    return
  }

  // Floor: petrol slab, ivory travel plate, tangerine toe strip (flush with front).
  b.box(2.16, .145, 1.98, 0, -.0875, 0, PETROL, LOOK.metal, .025)
  b.box(2.10, .015, 1.92, 0, -.0075, 0, IVORY, LOOK.gloss, .005)
  b.box(2.02, .04, .015, 0, -.085, .9925, TANGERINE, LOOK.paint, .006)

  // Four full-height teal corner posts frame the open front.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(.07, 2.28, .07, sx * 1.055, 1.14, sz * .965, TEAL, LOOK.gloss, .014)

  // Waist-high railings on the back and both sides.
  b.box(2.08, .055, .06, 0, 1.06, -.965, TEAL, LOOK.gloss, .014)
  for (const sx of [-1, 1]) b.box(.06, .055, 1.93, sx * 1.055, 1.06, 0, TEAL, LOOK.gloss, .014)
  b.box(2.08, .06, .05, 0, .17, -.965, DEEP, LOOK.metal, .012)
  for (const sx of [-1, 1]) b.box(.05, .06, 1.93, sx * 1.055, .17, 0, DEEP, LOOK.metal, .012)

  // Gold balusters and wrap-around handrails on back and sides.
  for (const x of [-.36, .36]) b.box(.035, .84, .035, x, .62, -.965, GOLD, LOOK.metal, .008)
  for (const sx of [-1, 1]) b.box(.035, .84, .035, sx * 1.055, .62, 0, GOLD, LOOK.metal, .008)
  b.cyl(.022, .022, 2.06, 0, .94, -.895, GOLD, LOOK.metal, 10, { rz: HALF_PI })
  for (const sx of [-1, 1]) b.cyl(.022, .022, 1.90, sx * .985, .94, 0, GOLD, LOOK.metal, 10, { rx: HALF_PI })

  // Ivory ceiling, teal roof cap, tangerine eyebrow and paired warm lights.
  b.box(2.16, .08, 1.98, 0, 2.32, 0, IVORY, LOOK.gloss, .02)
  b.box(2.16, .06, 1.98, 0, 2.39, 0, TEAL, LOOK.gloss, .02)
  b.box(2.04, .035, .02, 0, 2.39, .985, TANGERINE, LOOK.paint, .008)
  for (const sx of [-1, 1]) b.box(.56, .026, .16, sx * .44, 2.278, 0, WARM, LOOK.lamp, .008)
}
