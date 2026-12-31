import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

type V3 = readonly [number, number, number]
type Tri = readonly [number, number, number]
type Colour = number

/** Flat-shaded closed polyhedron. Each face is wound away from the mesh centre. */
function solidGeometry(vertices: readonly V3[], faces: readonly Tri[]): BufferGeometry {
  let cx = 0, cy = 0, cz = 0
  for (const p of vertices) { cx += p[0]; cy += p[1]; cz += p[2] }
  cx /= vertices.length; cy /= vertices.length; cz /= vertices.length
  const positions: number[] = [], normals: number[] = []
  for (const [ia, ib, ic] of faces) {
    const a = vertices[ia], b = vertices[ib], c = vertices[ic]
    if (!a || !b || !c) continue
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const mx = (a[0] + b[0] + c[0]) / 3 - cx
    const my = (a[1] + b[1] + c[1]) / 3 - cy
    const mz = (a[2] + b[2] + c[2]) / 3 - cz
    const flip = nx * mx + ny * my + nz * mz < 0
    const tri: readonly V3[] = flip ? [a, c, b] : [a, b, c]
    if (flip) { nx = -nx; ny = -ny; nz = -nz }
    const len = Math.hypot(nx, ny, nz) || 1
    const sx = nx / len, sy = ny / len, sz = nz / len
    for (const p of tri) {
      positions.push(p[0], p[1], p[2])
      normals.push(sx, sy, sz)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  return geo
}

// Faceted pine bough, rooted at x=0 and sweeping to a drooping tip at x=1.
// Ten triangles, closed, with a five-ridged cross-section.
const SPRAY = solidGeometry(
  [
    [0, 0, 0], [1, -0.16, 0],
    [0.34, 0.21, 0], [0.46, 0.02, 0.43], [0.33, -0.23, 0.17],
    [0.35, -0.20, -0.23], [0.48, 0.05, -0.42],
  ],
  [
    [0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 6], [0, 6, 2],
    [1, 3, 2], [1, 4, 3], [1, 5, 4], [1, 6, 5], [1, 2, 6],
  ],
)

// Compact, irregular needle pad. Eight triangles, closed.
const CLUMP = solidGeometry(
  [
    [-0.50, 0, 0], [0.54, -0.07, 0],
    [0.01, 0.30, 0], [0.06, 0.02, 0.43],
    [-0.03, -0.27, 0], [0.09, 0, -0.41],
  ],
  [
    [0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 2],
    [1, 3, 2], [1, 4, 3], [1, 5, 4], [1, 2, 5],
  ],
)

function limb(b: Batch, a: V3, c: V3, ra: number, rb: number, color: Colour, seg: number): void {
  const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2]
  const len = Math.hypot(dx, dy, dz)
  if (len < 1e-4) return
  const nx = dx / len
  const rx = Math.atan2(dz, dy)
  const rz = -Math.asin(Math.max(-1, Math.min(1, nx)))
  b.cyl(rb, ra, len, (a[0] + c[0]) * 0.5, (a[1] + c[1]) * 0.5, (a[2] + c[2]) * 0.5,
    color, LOOK.wood, seg, { rx, rz })
}

function trunk(b: Batch, a: V3, c: V3, ra: number, rb: number, color: Colour): void {
  limb(b, a, c, ra, rb, color, 5)
}

function branch(b: Batch, a: V3, c: V3, ra: number, rb: number, color: Colour): void {
  limb(b, a, c, ra, rb, color, 4)
}

function spray(b: Batch, from: V3, to: V3, thick: number, wide: number, color: Colour): void {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2]
  const len = Math.hypot(dx, dy, dz)
  if (len < 1e-4) return
  const uy = Math.max(-1, Math.min(1, dy / len))
  b.put(SPRAY, color, LOOK.matte, from[0], from[1], from[2], {
    s: [len, thick, wide],
    rz: Math.asin(uy),
    ry: Math.atan2(-dz, dx),
  })
}

function clump(b: Batch, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: Colour, ry = 0): void {
  b.put(CLUMP, color, LOOK.matte, x, y, z, { s: [sx, sy, sz], ry })
}

const DOUGLAS = {
  bark: 0x5b4334, barkLit: 0x72543f,
  deep: 0x193f33, shade: 0x245240, mid: 0x30674a, leaf: 0x427e56,
  light: 0x5b9466, sun: 0x7fa672, tip: 0xa8bc86,
} as const

const HEMLOCK = {
  bark: 0x4d4842, barkLit: 0x625a50,
  deep: 0x183a40, shade: 0x214b4f, mid: 0x2c605d, leaf: 0x3c776d,
  light: 0x588f80, sun: 0x7da995, tip: 0xa6c2ad,
} as const

const PINE = {
  bark: 0x674535, barkLit: 0x7c5740, dead: 0x92785f,
  deep: 0x263c2c, shade: 0x344f38, mid: 0x465f42, leaf: 0x5c754d,
  light: 0x788b58, sun: 0x9aa267, tip: 0xc0b57a,
} as const

// The centre of each tier is continuous all the way to the trunk.
// Keep the same silhouette in the distance, omitting the individual
// sprays there. The folds of each skirt overlap the tier below.
const skirt = solidGeometry(
  [[0, -.05, 0], [.04, 1, -.05], [-1, .06, .02], [-.31, -.04, .9],
    [.59, .06, .71], [1.02, -.07, -.12], [.41, .15, -.82], [-.6, -.06, -.78]],
  [[0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 6], [0, 6, 7], [0, 7, 2],
    [1, 2, 3], [1, 3, 4], [1, 4, 5], [1, 5, 6], [1, 6, 7], [1, 7, 2]],
)

function crown(b: Batch, style: number) {
  const pine = style === 2, tall = style === 1
  const tones = pine ? PINE : tall ? HEMLOCK : DOUGLAS
  const h = pine ? 4.33 : tall ? 12 : 9
  for (const [i, tone] of [tones.deep, tones.shade, tones.mid, tones.leaf, tones.light].entries()) {
    const width = (pine ? 1.21 : tall ? 1.85 : 2.07) * (1 - .168 * i)
    b.put(skirt, tone, LOOK.matte, pine ? .24 + .118 * i : -.055 * Math.sin(i),
      2.87 + .18 * h * i, .041 * Math.cos(i),
      { s: [width, (.39 - i * .025) * h, width * (pine ? .78 : .96)], ry: i * 1.692 })
  }
}

/** All three trees keep the same five overlapping skirts near and far.
 * Use those corners for one convex canopy, including the leaning pine.
 * Only nine combinations of species and height grow on the mountain. */
const crowns = new Map<string, Vector3[]>()
export function mountainCrown(style: number, size: number) {
  const key = style + '/' + size
  const saved = crowns.get(key)
  if (saved) return saved
  const b = new Batch(), points: Vector3[] = []
  crown(b, style)
  const shape = b.bake(), vertices = shape.getAttribute('position')
  for (let i = 0; i < vertices.count; i++) {
    const p = new Vector3().fromBufferAttribute(vertices, i).multiplyScalar(size)
    p.y = Math.max(2.1, p.y)
    if (!points.some(q => p.equals(q))) points.push(p)
  }
  shape.dispose()
  crowns.set(key, points)
  return points
}

/** Douglas fir: 12 m, broad drooping lower boughs, uneven tiers, clear to 2.4 m.
 * Root to -0.75 m, trunk radius 0.31 m. */
function douglas(b: Batch, draft: boolean): void {
  if (draft) {
    limb(b, [0, -0.75, 0], [0, 11.72, 0], 0.31, 0.02, DOUGLAS.bark, 4)
    return
  }

  trunk(b, [0, -0.75, 0], [0, 1.05, 0], 0.31, 0.31, DOUGLAS.bark)
  trunk(b, [0, 1.05, 0], [-0.015, 2.70, 0.03], 0.31, 0.225, DOUGLAS.bark)
  trunk(b, [-0.015, 2.70, 0.03], [0.03, 4.55, -0.01], 0.225, 0.175, DOUGLAS.barkLit)
  trunk(b, [0.03, 4.55, -0.01], [-0.035, 6.55, -0.05], 0.175, 0.13, DOUGLAS.bark)
  trunk(b, [-0.035, 6.55, -0.05], [0.035, 8.55, 0.02], 0.13, 0.08, DOUGLAS.barkLit)
  trunk(b, [0.035, 8.55, 0.02], [-0.01, 11.72, -0.005], 0.08, 0.018, DOUGLAS.bark)

  // Low, wide, drooping limbs; each tier is rotated and one flank is left open.
  branch(b, [0.00, 3.25, 0.02], [-1.04, 2.90, 0.36], 0.095, 0.034, DOUGLAS.bark)
  spray(b, [-1.04, 2.90, 0.36], [-2.02, 2.76, 0.60], 0.82, 1.06, DOUGLAS.shade)
  clump(b, -1.28, 3.20, 0.64, 0.64, 0.72, 0.58, DOUGLAS.mid, 0.35)

  branch(b, [0.005, 3.72, 0.01], [1.12, 3.36, -0.38], 0.092, 0.032, DOUGLAS.barkLit)
  spray(b, [1.12, 3.36, -0.38], [2.02, 3.20, -0.60], 0.80, 1.04, DOUGLAS.mid)
  clump(b, 1.02, 3.72, -0.60, 0.60, 0.68, 0.56, DOUGLAS.leaf, -0.40)

  branch(b, [-0.01, 4.18, 0.01], [0.18, 3.80, 1.10], 0.088, 0.032, DOUGLAS.bark)
  spray(b, [0.18, 3.80, 1.10], [0.24, 3.62, 2.04], 0.78, 1.02, DOUGLAS.mid)
  clump(b, -0.60, 3.90, 0.86, 0.58, 0.66, 0.54, DOUGLAS.shade, 0.70)

  branch(b, [0.025, 4.42, -0.01], [-0.88, 4.10, -0.82], 0.086, 0.030, DOUGLAS.barkLit)
  spray(b, [-0.88, 4.10, -0.82], [-1.60, 3.94, -1.34], 0.76, 0.98, DOUGLAS.mid)
  clump(b, -1.10, 4.48, -0.48, 0.56, 0.64, 0.52, DOUGLAS.shade, -0.25)

  branch(b, [0.012, 5.02, -0.02], [0.92, 4.74, 0.52], 0.078, 0.028, DOUGLAS.bark)
  spray(b, [0.92, 4.74, 0.52], [1.68, 4.60, 0.92], 0.70, 0.94, DOUGLAS.leaf)
  clump(b, 0.82, 5.14, 0.18, 0.50, 0.58, 0.48, DOUGLAS.mid, 0.50)

  branch(b, [0.004, 5.58, -0.03], [-1.00, 5.38, 0.18], 0.072, 0.026, DOUGLAS.barkLit)
  spray(b, [-1.00, 5.38, 0.18], [-1.80, 5.22, 0.30], 0.66, 0.90, DOUGLAS.mid)
  clump(b, -0.74, 5.80, 0.42, 0.46, 0.54, 0.44, DOUGLAS.leaf, 0.20)

  branch(b, [-0.02, 6.22, -0.04], [0.26, 5.94, -1.00], 0.068, 0.025, DOUGLAS.bark)
  spray(b, [0.26, 5.94, -1.00], [0.44, 5.80, -1.78], 0.64, 0.88, DOUGLAS.shade)
  clump(b, 0.56, 6.38, -0.64, 0.44, 0.52, 0.42, DOUGLAS.mid, -0.60)

  branch(b, [-0.026, 6.62, -0.05], [0.82, 6.40, 0.50], 0.062, 0.024, DOUGLAS.barkLit)
  spray(b, [0.82, 6.40, 0.50], [1.46, 6.26, 0.88], 0.58, 0.82, DOUGLAS.leaf)
  clump(b, 0.62, 6.70, 0.36, 0.40, 0.48, 0.38, DOUGLAS.mid, 0.35)

  branch(b, [-0.006, 7.34, -0.024], [-0.84, 7.12, 0.16], 0.052, 0.020, DOUGLAS.bark)
  spray(b, [-0.84, 7.12, 0.16], [-1.38, 7.00, 0.26], 0.50, 0.74, DOUGLAS.light)
  clump(b, -0.52, 7.46, 0.40, 0.34, 0.42, 0.32, DOUGLAS.leaf, -0.30)

  branch(b, [0.014, 8.02, -0.003], [0.18, 7.80, -0.80], 0.044, 0.018, DOUGLAS.barkLit)
  spray(b, [0.18, 7.80, -0.80], [0.26, 7.70, -1.30], 0.44, 0.66, DOUGLAS.leaf)
  clump(b, 0.38, 8.10, -0.42, 0.28, 0.36, 0.28, DOUGLAS.light, 0.60)

  branch(b, [0.03, 8.72, 0.02], [0.60, 8.54, 0.34], 0.036, 0.015, DOUGLAS.bark)
  spray(b, [0.60, 8.54, 0.34], [0.96, 8.44, 0.58], 0.38, 0.58, DOUGLAS.sun)
  clump(b, 0.28, 8.80, 0.24, 0.24, 0.30, 0.24, DOUGLAS.mid, -0.20)

  branch(b, [0.02, 9.38, 0.013], [-0.50, 9.20, 0.14], 0.030, 0.012, DOUGLAS.barkLit)
  spray(b, [-0.50, 9.20, 0.14], [-0.86, 9.10, 0.22], 0.32, 0.50, DOUGLAS.sun)
  clump(b, -0.22, 9.44, 0.16, 0.20, 0.26, 0.20, DOUGLAS.light, 0.50)

  // Spire: sparse, slightly bent, with a pointed sunlit top.
  spray(b, [-0.01, 9.92, 0], [-0.38, 10.66, 0.20], 0.34, 0.38, DOUGLAS.mid)
  clump(b, 0.24, 10.34, -0.12, 0.26, 0.38, 0.24, DOUGLAS.leaf, 0.80)
  spray(b, [0, 10.52, 0.005], [0.30, 11.20, -0.16], 0.28, 0.34, DOUGLAS.light)
  clump(b, 0.18, 10.98, 0.10, 0.22, 0.34, 0.20, DOUGLAS.sun, 0.30)
  clump(b, 0.02, 11.30, 0.02, 0.18, 0.26, 0.18, DOUGLAS.light, 0.70)
  clump(b, 0, 11.67, 0, 0.28, 1.10, 0.25, DOUGLAS.tip, 0.25)
}

/** Western hemlock: 15 m, cool blue-green, drooping boughs and a soft leader.
 * Root to -0.75 m, trunk radius 0.31 m. */
function hemlock(b: Batch, draft: boolean): void {
  if (draft) {
    limb(b, [0, -0.75, 0], [0, 14.72, 0], 0.31, 0.01, HEMLOCK.bark, 4)
    return
  }

  trunk(b, [0, -0.75, 0], [0, 1.20, 0], 0.31, 0.31, HEMLOCK.bark)
  trunk(b, [0, 1.20, 0], [-0.03, 3.20, 0.01], 0.31, 0.215, HEMLOCK.bark)
  trunk(b, [-0.03, 3.20, 0.01], [0.025, 5.60, -0.04], 0.215, 0.16, HEMLOCK.barkLit)
  trunk(b, [0.025, 5.60, -0.04], [-0.02, 8.20, -0.01], 0.16, 0.105, HEMLOCK.bark)
  trunk(b, [-0.02, 8.20, -0.01], [0.035, 10.90, 0.03], 0.105, 0.06, HEMLOCK.barkLit)
  trunk(b, [0.035, 10.90, 0.03], [-0.05, 13.40, 0.02], 0.06, 0.026, HEMLOCK.bark)
  trunk(b, [-0.05, 13.40, 0.02], [0, 14.72, 0], 0.026, 0.008, HEMLOCK.barkLit)

  branch(b, [-0.015, 3.15, 0.018], [-0.98, 2.80, 0.36], 0.085, 0.030, HEMLOCK.bark)
  spray(b, [-0.98, 2.80, 0.36], [-1.88, 2.68, 0.64], 0.80, 1.00, HEMLOCK.shade)
  clump(b, -1.20, 3.08, 0.52, 0.62, 0.68, 0.56, HEMLOCK.mid, 0.30)

  branch(b, [-0.005, 3.68, 0.004], [0.98, 3.30, -0.34], 0.082, 0.028, HEMLOCK.barkLit)
  spray(b, [0.98, 3.30, -0.34], [1.86, 3.18, -0.56], 0.76, 0.96, HEMLOCK.mid)
  clump(b, 0.94, 3.64, -0.54, 0.58, 0.64, 0.52, HEMLOCK.shade, -0.35)

  branch(b, [-0.008, 4.20, -0.011], [0.18, 3.82, 0.96], 0.076, 0.026, HEMLOCK.bark)
  spray(b, [0.18, 3.82, 0.96], [0.26, 3.68, 1.74], 0.72, 0.92, HEMLOCK.shade)
  clump(b, -0.50, 3.92, 0.80, 0.56, 0.62, 0.54, HEMLOCK.deep, 0.60)

  branch(b, [0.010, 4.86, -0.026], [-0.92, 4.54, -0.66], 0.074, 0.025, HEMLOCK.barkLit)
  spray(b, [-0.92, 4.54, -0.66], [-1.58, 4.38, -1.04], 0.70, 0.90, HEMLOCK.mid)
  clump(b, -1.02, 4.88, -0.42, 0.52, 0.58, 0.50, HEMLOCK.shade, -0.25)

  branch(b, [0.023, 5.52, -0.038], [0.88, 5.20, 0.56], 0.068, 0.024, HEMLOCK.bark)
  spray(b, [0.88, 5.20, 0.56], [1.56, 5.04, 0.86], 0.64, 0.86, HEMLOCK.leaf)
  clump(b, 0.78, 5.58, 0.30, 0.48, 0.54, 0.46, HEMLOCK.mid, 0.45)

  branch(b, [0.013, 6.36, -0.032], [-0.78, 6.06, -0.68], 0.062, 0.022, HEMLOCK.barkLit)
  spray(b, [-0.78, 6.06, -0.68], [-1.38, 5.94, -1.08], 0.60, 0.82, HEMLOCK.mid)
  clump(b, -0.74, 6.42, -0.46, 0.44, 0.50, 0.42, HEMLOCK.shade, -0.50)

  branch(b, [0.001, 7.10, -0.023], [0.92, 6.86, 0.42], 0.056, 0.020, HEMLOCK.bark)
  spray(b, [0.92, 6.86, 0.42], [1.50, 6.74, 0.66], 0.54, 0.76, HEMLOCK.leaf)
  clump(b, 0.70, 7.18, 0.28, 0.38, 0.46, 0.38, HEMLOCK.mid, 0.30)

  branch(b, [-0.011, 7.86, -0.015], [-0.84, 7.64, 0.22], 0.050, 0.018, HEMLOCK.barkLit)
  spray(b, [-0.84, 7.64, 0.22], [-1.36, 7.54, 0.34], 0.48, 0.70, HEMLOCK.leaf)
  clump(b, -0.56, 7.94, 0.38, 0.34, 0.42, 0.34, HEMLOCK.mid, -0.30)

  branch(b, [-0.014, 8.84, 0], [0.30, 8.62, -0.82], 0.044, 0.016, HEMLOCK.bark)
  spray(b, [0.30, 8.62, -0.82], [0.46, 8.50, -1.24], 0.42, 0.62, HEMLOCK.mid)
  clump(b, 0.44, 8.94, -0.50, 0.28, 0.36, 0.30, HEMLOCK.leaf, 0.60)

  branch(b, [0.011, 9.82, 0.012], [-0.58, 9.58, 0.44], 0.036, 0.014, HEMLOCK.barkLit)
  spray(b, [-0.58, 9.58, 0.44], [-0.94, 9.48, 0.68], 0.36, 0.54, HEMLOCK.light)
  clump(b, -0.36, 9.92, 0.36, 0.24, 0.32, 0.26, HEMLOCK.leaf, -0.20)

  branch(b, [0.033, 10.74, 0.028], [0.54, 10.52, -0.20], 0.030, 0.012, HEMLOCK.bark)
  spray(b, [0.54, 10.52, -0.20], [0.86, 10.42, -0.34], 0.30, 0.46, HEMLOCK.light)
  clump(b, 0.40, 10.88, -0.10, 0.20, 0.28, 0.22, HEMLOCK.leaf, 0.50)

  // Spire: slender, cool-tinted, slightly drooping at the top.
  spray(b, [0.012, 11.55, 0.027], [-0.34, 12.26, 0.20], 0.32, 0.36, HEMLOCK.shade)
  clump(b, 0.26, 11.92, -0.16, 0.24, 0.36, 0.24, HEMLOCK.leaf, 0.80)
  spray(b, [-0.014, 12.32, 0.024], [0.32, 12.96, -0.18], 0.28, 0.32, HEMLOCK.mid)
  clump(b, -0.22, 12.74, 0.14, 0.21, 0.33, 0.20, HEMLOCK.light, -0.30)
  spray(b, [-0.035, 13.05, 0.021], [0.18, 13.76, -0.12], 0.24, 0.28, HEMLOCK.leaf)
  clump(b, 0.18, 13.55, 0.10, 0.18, 0.30, 0.18, HEMLOCK.sun, 0.40)
  clump(b, 0.02, 14.32, -0.02, 0.16, 0.28, 0.16, HEMLOCK.light, 0.20)
  clump(b, 0.08, 14.685, 0.01, 0.24, 1.05, 0.20, HEMLOCK.tip, 0.30)
}

/** Windswept ridge pine: 7.3 m, leaning trunk, open windward side, one long
 * branch blown to +X, and a silver dead stub. */
function ridgePine(b: Batch, draft: boolean): void {
  if (draft) {
    limb(b, [0, -0.75, 0], [0, 2.75, 0], 0.31, 0.20, PINE.bark, 4)
    limb(b, [0, 2.75, 0], [0.58, 7.02, -0.02], 0.20, 0.04, PINE.barkLit, 4)
    return
  }

  trunk(b, [0, -0.75, 0], [0, 0.95, 0], 0.31, 0.31, PINE.bark)
  trunk(b, [0, 0.95, 0], [-0.07, 2.45, 0.05], 0.31, 0.225, PINE.bark)
  trunk(b, [-0.07, 2.45, 0.05], [0.06, 3.85, -0.03], 0.225, 0.175, PINE.barkLit)
  trunk(b, [0.06, 3.85, -0.03], [0.22, 5.15, 0.06], 0.175, 0.125, PINE.bark)
  trunk(b, [0.22, 5.15, 0.06], [0.48, 6.25, 0.02], 0.125, 0.075, PINE.barkLit)
  trunk(b, [0.48, 6.25, 0.02], [0.76, 7.03, -0.04], 0.075, 0.032, PINE.bark)

  // The long leeward limb, nearly horizontal and swept out to +X.
  branch(b, [-0.04, 2.86, 0.03], [1.12, 2.80, 0.20], 0.105, 0.045, PINE.bark)
  spray(b, [1.12, 2.80, 0.20], [1.98, 3.10, 0.34], 0.64, 0.82, PINE.mid)
  clump(b, 1.62, 3.08, 0.42, 0.54, 0.62, 0.52, PINE.leaf, 0.30)
  clump(b, 1.34, 3.22, 0.30, 0.46, 0.48, 0.42, PINE.light, -0.40)
  clump(b, 1.46, 3.42, 0.16, 0.42, 0.40, 0.38, PINE.leaf, 0.20)

  // Short windward limbs and an exposed silver stub.
  branch(b, [-0.06, 3.35, 0.004], [-0.46, 3.50, -0.22], 0.080, 0.035, PINE.bark)
  clump(b, -0.56, 3.68, -0.26, 0.52, 0.56, 0.48, PINE.shade, -0.30)
  clump(b, -0.34, 3.42, -0.10, 0.28, 0.34, 0.28, PINE.deep, 0.60)

  branch(b, [0.04, 3.72, -0.02], [0.52, 3.55, 0.72], 0.085, 0.038, PINE.bark)
  spray(b, [0.52, 3.55, 0.72], [0.94, 3.66, 1.24], 0.58, 0.76, PINE.mid)
  clump(b, 0.52, 3.82, 0.78, 0.46, 0.52, 0.44, PINE.shade, 0.50)
  clump(b, 1.04, 3.60, 1.06, 0.38, 0.44, 0.36, PINE.leaf, -0.20)
  clump(b, 0.26, 4.06, 0.90, 0.34, 0.40, 0.32, PINE.leaf, 0.70)

  branch(b, [0.09, 4.22, -0.015], [0.16, 4.08, -0.82], 0.078, 0.032, PINE.barkLit)
  spray(b, [0.16, 4.08, -0.82], [0.22, 4.20, -1.44], 0.56, 0.72, PINE.leaf)
  clump(b, 0.38, 4.36, -0.64, 0.40, 0.46, 0.38, PINE.mid, -0.40)
  clump(b, 0.04, 4.42, -1.22, 0.32, 0.38, 0.30, PINE.shade, 0.30)
  clump(b, 0.56, 4.06, -1.08, 0.32, 0.38, 0.30, PINE.mid, 0.80)

  branch(b, [0.12, 4.85, 0.035], [-0.58, 4.96, 0.14], 0.060, 0.014, PINE.dead)

  branch(b, [0.15, 4.62, 0.02], [0.94, 4.96, 0.32], 0.090, 0.040, PINE.bark)
  spray(b, [0.94, 4.96, 0.32], [1.52, 5.34, 0.48], 0.62, 0.80, PINE.leaf)
  clump(b, 0.94, 5.16, 0.22, 0.44, 0.50, 0.42, PINE.mid, 0.20)
  clump(b, 1.46, 5.26, 0.42, 0.38, 0.44, 0.36, PINE.light, -0.50)
  clump(b, 1.02, 5.54, 0.06, 0.32, 0.38, 0.30, PINE.leaf, 0.40)

  branch(b, [0.28, 5.38, 0.05], [0.76, 5.62, -0.64], 0.080, 0.032, PINE.barkLit)
  spray(b, [0.76, 5.62, -0.64], [1.12, 5.96, -1.04], 0.58, 0.74, PINE.mid)
  clump(b, 0.78, 5.82, -0.44, 0.38, 0.44, 0.36, PINE.shade, -0.20)
  clump(b, 1.22, 6.00, -0.78, 0.32, 0.38, 0.30, PINE.leaf, 0.50)
  clump(b, 0.52, 6.10, -0.82, 0.30, 0.36, 0.28, PINE.shade, 0.70)

  branch(b, [0.34, 5.72, 0.042], [-0.10, 5.94, 0.22], 0.065, 0.028, PINE.bark)
  spray(b, [-0.10, 5.94, 0.22], [-0.48, 6.14, 0.36], 0.52, 0.68, PINE.shade)
  clump(b, -0.04, 6.06, 0.14, 0.30, 0.36, 0.30, PINE.deep, 0.40)
  clump(b, -0.30, 6.34, 0.22, 0.26, 0.32, 0.26, PINE.shade, -0.60)

  branch(b, [0.58, 6.52, 0], [1.02, 6.78, 0.18], 0.070, 0.030, PINE.barkLit)
  spray(b, [1.02, 6.78, 0.18], [1.34, 7.00, 0.24], 0.46, 0.60, PINE.light)
  clump(b, 0.94, 6.96, 0.04, 0.36, 0.42, 0.34, PINE.mid, 0.30)
  clump(b, 1.28, 6.92, 0.18, 0.30, 0.36, 0.28, PINE.sun, -0.40)

  // Flat, wind-pruned crown, all gathered on the leeward side.
  spray(b, [0.42, 6.30, 0.04], [0.74, 6.94, 0.10], 0.38, 0.48, PINE.mid)
  clump(b, 0.98, 7.03, -0.08, 0.34, 0.90, 0.30, PINE.tip, 0.50)
  clump(b, 0.64, 6.76, -0.12, 0.38, 0.44, 0.36, PINE.shade, -0.30)
  clump(b, 1.16, 6.64, -0.06, 0.36, 0.42, 0.34, PINE.light, 0.60)
  clump(b, 0.86, 6.54, 0.34, 0.34, 0.40, 0.32, PINE.leaf, 0.20)
  clump(b, 0.50, 6.90, -0.14, 0.28, 0.36, 0.28, PINE.shade, 0.80)
}

/** Add an original wild conifer at the batch origin (x = z = 0, floor y = 0).
 * 0 Douglas fir, 1 Western hemlock, 2 windswept ridge pine. */
export function alpine(b: Batch, draft: boolean, style: number): void {
  crown(b, style)
  if (style === 1) hemlock(b, draft)
  else if (style === 2) ridgePine(b, draft)
  else douglas(b, draft)
}
