import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const { sin, cos, PI } = Math

const WALNUT = 0x3b2318, WALNUT2 = 0x472b1d, WALNUT_DARK = 0x2b1912
const OAK = 0xba8a55, OAK2 = 0xc2945e
const BRASS = 0xc8a04c
const MONITOR = 0x1c2026, MONITOR_BACK = 0x252930, MONITOR_BASE = 0x272b31, SCREEN = 0x080b10
const MIC_BASE = 0x1f2328, MIC_METAL = 0x262b31, MIC_HEAD = 0x171a1e
const MAPLE = 0xca9e62
const PAPER = 0xf4ecd9, PAPER2 = 0xe7dbc2
const RED = 0xc42a20

const SEATS = [-2.7, -0.9, 0.9, 2.7] as const

type BoxFn = (b: Batch, w: number, h: number, d: number, x: number, y: number, z: number, c: number, look: Look, bevel?: number, rx?: number) => void
const slabBox: BoxFn = (b, w, h, d, x, y, z, c, look, bevel = 0.01, rx) => {
  b.box(w, h, d, x, y, z, c, look, bevel, rx === undefined ? undefined : { rx })
}

/** Walnut and oak board dais for four councillors. Desktop y=0.844, monitors to y=1.43. */
export function councilDesk(b: Batch, draft: boolean): void {
  if (draft) {
    // 16 pieces: body, oak front panel, top, brass trim, four nameplates, four monitors, four mics.
    slabBox(b, 7.30, 0.78, 0.92, 0, 0.39, -0.01, WALNUT, LOOK.wood, 0.015)
    slabBox(b, 7.06, 0.46, 0.024, 0, 0.43, 0.459, OAK, LOOK.wood, 0.012)
    slabBox(b, 7.48, 0.064, 1.08, 0, 0.812, 0, WALNUT, LOOK.wood, 0.018)
    slabBox(b, 7.16, 0.016, 0.018, 0, 0.105, 0.459, BRASS, LOOK.metal, 0.006)
    for (const x of SEATS) slabBox(b, 0.46, 0.058, 0.016, x, 0.733, 0.458, BRASS, LOOK.metal, 0.006)
    for (const x of SEATS) slabBox(b, 0.62, 0.586, 0.058, x, 1.137, -0.20, MONITOR, LOOK.paint, 0.012)
    for (const x of SEATS) {
      b.pipe([[x, 0.848, -0.38], [x, 0.955, -0.385], [x, 1.065, -0.43], [x, 1.095, -0.485]], 0.012, MIC_METAL, LOOK.metal, 6)
    }
    return
  }

  // Recessed plinth and carcass.
  slabBox(b, 7.14, 0.06, 0.80, 0, 0.03, -0.03, WALNUT_DARK, LOOK.wood, 0.01)
  slabBox(b, 7.32, 0.72, 0.82, 0, 0.42, -0.03, WALNUT, LOOK.wood, 0.015)

  // Walnut deck with oak breadboard ends.
  slabBox(b, 7.16, 0.064, 1.08, 0, 0.812, 0, WALNUT, LOOK.wood, 0.015)
  for (const e of [-1, 1]) slabBox(b, 0.16, 0.064, 1.08, e * 3.66, 0.812, 0, OAK, LOOK.wood, 0.012)

  // Public-side walnut frame, with four recessed oak panels.
  slabBox(b, 7.32, 0.08, 0.07, 0, 0.74, 0.415, WALNUT2, LOOK.wood, 0.012)
  slabBox(b, 7.32, 0.13, 0.07, 0, 0.125, 0.415, WALNUT2, LOOK.wood, 0.012)
  for (const e of [-1, 1]) slabBox(b, 0.10, 0.51, 0.07, e * 3.61, 0.445, 0.415, WALNUT2, LOOK.wood, 0.01)
  for (const x of [-1.8, 0, 1.8]) slabBox(b, 0.10, 0.51, 0.07, x, 0.445, 0.415, WALNUT2, LOOK.wood, 0.01)
  const panels = [[-2.705, 1.71], [-0.9, 1.70], [0.9, 1.70], [2.705, 1.71]] as const
  for (let i = 0; i < panels.length; i++) {
    const [x, w] = panels[i]!
    slabBox(b, w, 0.51, 0.03, x, 0.445, 0.395, i % 2 ? OAK2 : OAK, LOOK.wood, 0.012)
  }

  // Brass trim and four blank nameplates on the audience face (+z).
  slabBox(b, 7.16, 0.012, 0.018, 0, 0.772, 0.459, BRASS, LOOK.metal, 0.005)
  slabBox(b, 7.16, 0.016, 0.018, 0, 0.105, 0.459, BRASS, LOOK.metal, 0.005)
  for (const x of SEATS) slabBox(b, 0.46, 0.054, 0.016, x, 0.732, 0.458, BRASS, LOOK.metal, 0.007)

  for (const x of SEATS) {
    // Flat dark monitor, screen facing the seated councillor (-z), back to the audience.
    slabBox(b, 0.36, 0.016, 0.22, x, 0.852, -0.15, MONITOR_BASE, LOOK.paint, 0.008)
    slabBox(b, 0.085, 0.19, 0.055, x, 0.953, -0.15, MONITOR_BACK, LOOK.metal, 0.008)
    slabBox(b, 0.64, 0.39, 0.048, x, 1.235, -0.20, MONITOR, LOOK.paint, 0.012)
    slabBox(b, 0.58, 0.33, 0.006, x, 1.235, -0.2255, SCREEN, LOOK.gloss, 0.003)

    // Little gooseneck microphone, leaning toward the speaker on -z.
    b.cyl(0.05, 0.06, 0.018, x, 0.853, -0.43, MIC_BASE, LOOK.paint, 12)
    b.pipe([[x, 0.86, -0.43], [x, 0.96, -0.44], [x, 1.07, -0.48], [x, 1.095, -0.51]], 0.011, MIC_METAL, LOOK.metal, 10)
    b.ball(0.027, x, 1.098, -0.51, MIC_HEAD, LOOK.matte)
  }
}

/** Freestanding maple-trimmed public lectern. Front (+z) faces the speaker; red button at (0, 0.84, 0.289). */
export function lectern(b: Batch, draft: boolean): void {
  const tilt = 0.30, ct = cos(tilt), st = sin(tilt), topY = 1.26, topZ = 0.04, topH = 0.05
  // Position on the inclined deck, in its local y/z coordinates.
  const onTop = (dy: number, dz: number): readonly [number, number] => [topY + dy * ct - dz * st, topZ + dy * st + dz * ct]
  const apron = onTop(-0.08, 0)

  // Plinth, maple cap and cabinet.
  slabBox(b, 0.98, 0.07, 0.84, 0, 0.035, 0, WALNUT_DARK, LOOK.wood, 0.015)
  if (!draft) slabBox(b, 0.90, 0.035, 0.76, 0, 0.0875, 0, MAPLE, LOOK.wood, 0.012)
  slabBox(b, 0.78, draft ? 1.03 : 0.995, 0.52, 0, draft ? 0.585 : 0.6025, -0.02, WALNUT, LOOK.wood, 0.02)

  // Front (+z) inset panel with maple trim in full detail; simplified maple panel in draft.
  if (draft) {
    slabBox(b, 0.56, 0.62, 0.020, 0, 0.62, 0.249, MAPLE, LOOK.wood, 0.01)
  } else {
    slabBox(b, 0.56, 0.62, 0.020, 0, 0.62, 0.249, WALNUT2, LOOK.wood, 0.01)
    for (const e of [-1, 1]) slabBox(b, 0.04, 0.71, 0.025, e * 0.31, 0.62, 0.2525, MAPLE, LOOK.wood, 0.008)
    slabBox(b, 0.58, 0.04, 0.025, 0, 0.955, 0.2525, MAPLE, LOOK.wood, 0.008)
    slabBox(b, 0.58, 0.04, 0.025, 0, 0.285, 0.2525, MAPLE, LOOK.wood, 0.008)
  }

  // Inclined reading deck: dark walnut field framed in maple when detailed.
  if (draft) {
    slabBox(b, 1.12, topH, 0.64, 0, topY, topZ, WALNUT, LOOK.wood, 0.015, tilt)
  } else {
    slabBox(b, 0.96, topH, 0.50, 0, topY, topZ, WALNUT, LOOK.wood, 0.012, tilt)
    for (const e of [-1, 1]) slabBox(b, 0.08, topH, 0.64, e * 0.52, topY, topZ, MAPLE, LOOK.wood, 0.012, tilt)
    const front = onTop(0, 0.285), back = onTop(0, -0.285)
    slabBox(b, 0.96, topH, 0.07, 0, front[0], front[1], MAPLE, LOOK.wood, 0.012, tilt)
    slabBox(b, 0.96, topH, 0.07, 0, back[0], back[1], MAPLE, LOOK.wood, 0.012, tilt)
  }

  // Support apron under the inclined deck.
  slabBox(b, 1.02, 0.14, 0.60, 0, apron[0], apron[1], WALNUT2, LOOK.wood, 0.018, tilt)

  // Blank speech notes on the slope.
  if (draft) {
    const [py, pz] = onTop(0.0265, 0.035)
    slabBox(b, 0.56, 0.003, 0.38, 0, py, pz, PAPER, LOOK.matte, 0.002, tilt)
  } else {
    const notes = [
      { w: 0.56, d: 0.38, x: 0, dz: 0.035, dy: 0.0265, c: PAPER },
      { w: 0.54, d: 0.36, x: 0.012, dz: 0.045, dy: 0.0295, c: PAPER2 },
      { w: 0.52, d: 0.34, x: -0.009, dz: 0.030, dy: 0.0325, c: PAPER },
    ]
    for (const n of notes) {
      const [py, pz] = onTop(n.dy, n.dz)
      slabBox(b, n.w, 0.003, n.d, n.x, py, pz, n.c, LOOK.matte, 0.002, tilt)
    }
  }

  // Brass microphone base, gooseneck curved toward the speaker (+z), and capsule topping out at y=1.61.
  if (!draft) {
    const [my, mz] = onTop(0.035, -0.18)
    b.cyl(0.052, 0.058, 0.020, 0, my, mz, BRASS, LOOK.metal, 14, { rx: tilt })
  }
  b.pipe([[0, draft ? 1.337 : 1.355, draft ? -0.124 : -0.117], [0, 1.455, -0.120], [0, 1.540, -0.070], [0, 1.572, 0.040], [0, 1.574, 0.130]], 0.012, BRASS, LOOK.metal, draft ? 6 : 12)
  b.ball(0.028, 0, 1.582, 0.160, BRASS, LOOK.metal)

  // Red system button on the front face (+z), centered x=0, y=0.84; cap front at z=0.289.
  if (!draft) b.cyl(0.060, 0.060, 0.018, 0, 0.84, 0.268, BRASS, LOOK.metal, 16, { rx: PI / 2 })
  b.cyl(0.044, 0.044, 0.030, 0, 0.84, 0.274, RED, LOOK.gloss, draft ? 12 : 16, { rx: PI / 2 })
}
