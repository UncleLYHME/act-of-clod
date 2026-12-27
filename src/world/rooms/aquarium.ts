import { SphereGeometry } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const FRESH: Look = [0.36, 0.03, 0.36, 0]
const LEAF = new SphereGeometry(1, 6, 4)

/** A planted tank. All the static parts stay in the same batch as the
 * furniture. Leave the central volume clear for the resident goldfish. */
export function aquarium(b: Batch): void {
  const edge = 0x182633
  b.box(1.124, 0.074, 0.421, 0, -0.563, 0, edge, LOOK.wood, 0)
  b.box(1.164, 0.53, 0.451, 0, -0.273, 0, 0x253842, LOOK.wood, 0.017)
  for (const side of [-1, 1]) {
    const x = side * 0.283
    b.box(0.548, 0.467, 0.026, x, -0.274, 0.228, 0x385460, LOOK.wood, 0.009)
    b.box(0.024, 0.126, 0.022, side * 0.065, -0.206, 0.245, 0xeebc73, LOOK.metal, 0.005)
    b.box(0.026, 0.55, 0.032, side * 0.568, 0.276, 0.217, edge, LOOK.gloss, 0)
    b.box(0.023, 0.55, 0.032, side * 0.568, 0.276, -0.21, edge, LOOK.gloss, 0)
  }
  for (const y of [-0.002, 0.563]) b.box(1.2, 0.07, 0.5, 0, y, 0, edge, LOOK.gloss, 0.012)
  b.box(1.147, 0.497, 0.01, 0, 0.278, -0.208, 0x086283, FRESH, 0)
  b.box(1.12, 0.013, 0.41, 0, 0.512, 0, 0x82eeee, LOOK.glow, 0)
  b.box(1.15, 0.048, 0.448, 0, 0.051, 0, 0xc9aa7d, LOOK.matte, 0)
  b.cyl(0.032, 0.036, 0.049, -0.114, 0.093, -0.068, 0x547583, LOOK.gloss, 9)
  b.pipe([[-0.114, 0.096, -0.068], [-0.151, 0.111, -0.169], [-0.24, 0.137, -0.195], [-0.282, 0.529, -0.195]], 0.008, edge, LOOK.rubber, 8)
  // River pebbles, including two clusters of stone at the back.
  const stone = [0xe7c794, 0x967060, 0xffddaf, 0xad8274, 0x867667] as const
  for (let i = 0; i < 32; i++) {
    const x = (i * 11 % 32 - 15.5) * 0.033
    const r = 0.022 + 0.012 * Math.sin(i * 2.31)
    b.gem(r, 0, x, 0.078, 0.09 + 0.089 * Math.sin(i * 3.7), stone[i % 5]!, FRESH, { s: [1.25, 0.74, 1], ry: i })
  }
  for (const x of [-0.406, 0.367]) {
    b.gem(0.106, 1, x, 0.097, -0.109, 0x6b6360, FRESH, { s: [1.13, 0.87, 0.64] })
    b.gem(0.059, 1, x + 0.082, 0.111, -0.055, 0x96817d, FRESH)
  }
  // Narrow swords behind the fish, broad leaves bending into the light.
  const shoots = [0x368e62, 0x8ed545, 0x269362, 0xe77d53] as const
  for (const [i, x] of [-0.464, -0.341, -0.202, 0.15, 0.263, 0.444].entries()) {
    for (let k = -2; k <= 2; k++) {
      const a = 0.228 * k + 0.1 * Math.sin(i + k)
      const h = (0.13 + 0.058 * Math.cos(i * 1.24 + k * 0.81)) * (1 - 0.076 * Math.abs(k))
      b.put(LEAF, shoots[(i + 3 * Math.abs(k)) % 4]!, FRESH, x - Math.sin(a) * h, 0.069 + Math.cos(a) * h,
        -0.164 + 0.016 * Math.cos(i + k), { rz: a, rx: 0.08, s: [0.024, h, 0.01] })
    }
  }
  for (const x of [-0.476, -0.32, 0.178, 0.407]) for (let i = 0; i < 5; i++) {
    const a = i * 2.4
    b.put(LEAF, i % 2 ? 0x317b4b : 0x86c640, FRESH, x + 0.027 * Math.sin(a), 0.089 + 0.008 * i, 0.092 + 0.054 * Math.cos(a),
      { ry: a, rx: 0.93, s: [0.027, 0.063, 0.011] })
  }
}
