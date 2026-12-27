import { CircleGeometry, PlaneGeometry, SphereGeometry } from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK, type Look } from '../gfx/surface.ts'
import type { Hole } from './facade.ts'
import { INDOORS } from './rooms/decor.ts'

const INK = 0x202436, GOLD = 0xe5ac55, PARCHMENT = 0xffedc1
const BLOCK = new PlaneGeometry(), DISC = new CircleGeometry(1, 32)
const LEAF = new SphereGeometry(1, 7, 5)
const LITHO: Look = [0.93, 0, 0.46, 0]

/** The landmarks in the local travel prints are all within walking distance.
 * A few layers of ink in the wall mesh keep them sharp even at arm's length. */
function print(b: Batch, design: number): void {
  const rect = (w: number, h: number, x: number, y: number, layer: number, color: number, rz = 0): void => {
    b.put(BLOCK, color, LITHO, x, y, layer * 0.003, { s: [w, h, 1], rz })
  }
  const oval = (x: number, y: number, a: number, d: number, layer: number, color: number, rz = 0): void => {
    b.put(DISC, color, LITHO, x, y, layer * 0.003, { s: [a, d, 1], rz })
  }
  rect(0.78, 0.91, 0, 0, 0, [0x3a7880, 0xe98359, 0x485584][design]!)
  if (design === 0) {
    oval(0, 0.079, 0.29, 0.29, 1, 0xb9e2c4)
    oval(-0.025, -0.08, 0.244, 0.156, 2, 0xf6aa1c)
    oval(-0.064, -0.081, 0.126, 0.076, 3, 0xffdf57, -0.19)
    oval(0.115, 0.103, 0.133, 0.135, 3, 0xffd647)
    oval(0.15, 0.14, 0.019, 0.025, 4, INK)
    oval(0.264, 0.083, 0.078, 0.029, 4, 0xd9562f)
    rect(0.78, 0.307, 0, -0.3015, 4, 0x153f59)
    for (let i = 0; i < 4; i++) {
      rect(0.31 - 0.062 * i, 0.024, i % 2 ? -0.03 : 0.068, -0.193 - i * 0.057, 5, i ? 0x3e9d9e : GOLD)
    }
  } else {
    const dusk = design === 1
    oval(dusk ? -0.104 : 0.15, 0.158, 0.186, 0.186, 1, dusk ? 0xffda79 : 0xffbe89)
    for (let i = 0; i < 5; i++) rect(0.17, 0.013, i % 2 ? 0.247 : -0.256, i * 0.066 - 0.062, 2, PARCHMENT)
    // Windows in a common strip, framed by the skyline.
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.086, h = 0.206 + ((i * 5 + design) % 7) * 0.029
      rect(0.088, h, x, h / 2 - 0.455, 3, 0x293755)
      for (const e of [-1, 1]) rect(0.014, 0.037, x + e * 0.019, h - 0.51, 4, GOLD)
    }
    if (dusk) {
      rect(0.192, 0.57, 0.053, -0.17, 5, INK)
      rect(0.15, 0.15, 0.053, 0.108, 6, INK, Math.PI / 4)
      rect(0.012, 0.15, 0.053, 0.225, 5, INK)
      oval(0.053, 0.036, 0.073, 0.073, 7, PARCHMENT)
      rect(0.01, 0.05, 0.053, 0.056, 8, INK)
      rect(0.038, 0.01, 0.071, 0.036, 8, INK)
      for (const x of [-0.046, 0, 0.046]) rect(0.019, 0.23, 0.053 + x, -0.25, 6, 0xdf7754)
    } else {
      rect(0.12, 0.126, -0.245, 0.1, 5, 0xcc463b)
      rect(0.126, 0.06, -0.025, 0.024, 5, INK)
      oval(-0.008, 0.124, 0.269, 0.102, 6, 0xef5f3d, 0.11)
      oval(-0.008, 0.124, 0.248, 0.029, 7, PARCHMENT, 0.11)
    }
  }
}

/** The shallow recess, reveal and sill belong to the masonry, not the glass. */
function sill(b: Batch, { w, h, lo }: Hole, paint: number, seed: number): void {
  const frame = 0x714127, mid = lo + h / 2
  for (const e of [-1, 1]) {
    b.box(0.079, h + 0.066, 0.2, e * (w / 2 + 0.02), mid, -0.048, frame, LOOK.wood, 0)
    b.box(0.052, h + 0.068, 0.045, e * (w / 2 + 0.08), mid, 0.014, PARCHMENT, INDOORS, 0)
  }
  b.box(w + 0.24, 0.082, 0.14, 0, lo + h + 0.024, -0.015, frame, LOOK.wood, 0)
  b.box(w + 0.21, 0.085, 0.32, 0, lo - 0.043, -0.003, frame, LOOK.wood, 0)
  b.box(w + 0.22, 0.016, 0.026, 0, lo - 0.018, 0.158, GOLD, INDOORS, 0)
  b.box(w - 0.02, 0.048, 0.05, 0, lo + 0.68 * h, -0.093, frame, LOOK.wood, 0)
  // A short, folded fabric blind. Keep the centre of the pane clear.
  for (let i = 0; i < 3; i++) {
    b.box(w + 0.008, 0.067, 0.035, 0, lo + h - 0.035 - i * 0.057, 0.02 - i * 0.015, paint, INDOORS, 0, { rx: -0.26 })
  }
  b.box(w, 0.018, 0.026, 0, lo + h - 0.18, 0.002, GOLD, INDOORS, 0)
  const x = (seed % 2 ? 1 : -1) * 0.125
  const terracotta = seed % 3 ? 0xce6641 : 0xeaa337
  b.cyl(0.079, 0.056, 0.124, x, lo + 0.062, 0.058, terracotta, INDOORS, 10)
  b.cyl(0.086, 0.086, 0.031, x, lo + 0.12, 0.058, terracotta, INDOORS, 10)
  b.cyl(0.069, 0.069, 0.01, x, lo + 0.133, 0.058, 0x372b2a, INDOORS, 10)
  for (let i = -2; i <= 2; i++) {
    const a = 0.55 * i, l = 0.132 - 0.024 * Math.abs(i)
    b.put(LEAF, i % 2 ? 0x357550 : 0x76a045, INDOORS, x + l * Math.sin(a), lo + 0.129 + l * Math.cos(a), 0.059 - 0.014 * i,
      { rz: -a, rx: -0.15 * i, s: [0.036, l, 0.016] })
  }
}

export function hallEnd(b: Batch, window: Hole | null, paint: number, seed: number): void {
  if (window) return sill(b, window, paint, seed)
  b.at(0, 1.845, 0, 0, () => {
    b.box(1.02, 1.16, 0.062, 0, 0, 0.03, INK, LOOK.wood, 0)
    b.box(0.956, 1.096, 0.012, 0, 0, 0.064, GOLD, INDOORS, 0)
    b.box(0.914, 1.054, 0.01, 0, 0, 0.074, PARCHMENT, INDOORS, 0)
    b.at(0, 0, 0.082, 0, () => print(b, seed % 3))
    b.box(0.05, 0.046, 0.19, 0, 0.653, 0.093, INK, LOOK.metal, 0)
    b.box(0.52, 0.062, 0.08, 0, 0.634, 0.19, GOLD, LOOK.metal, 0)
    b.box(0.46, 0.015, 0.057, 0, 0.599, 0.19, 0xffe4ab, LOOK.lamp, 0)
  })
}
