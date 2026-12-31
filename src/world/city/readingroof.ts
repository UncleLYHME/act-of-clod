import { Vector3 } from 'three'
import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'

const CREAM = 0xffedc6, SAND = 0xe4cfaa, TIMBER = 0x9a5c38
const HONEY = 0xc47e48, DARK = 0x633a29, BRASS = 0xd9a85a
const GLASS = 0xcfe7df
const BLOOM: Look = [.26, .08, .55, 0]
type P = readonly [number, number, number]

/** Side rolling timber ribbon: front corner, low roll, crest, dip, rear crest. */
const SIDE: readonly P[] = [
  [8.70, 5.46, 8.58],
  [8.82, 5.52, 7.55],
  [8.90, 5.94, 6.05],
  [8.92, 6.52, 4.35],
  [8.88, 6.80, 2.55],
  [8.88, 6.42, .55],
  [8.90, 6.18, -1.45],
  [8.88, 6.52, -3.55],
  [8.84, 6.95, -5.55],
  [8.68, 6.86, -7.05],
  [8.55, 6.55, -7.75],
]

/** Double-humped back crown joining the two side ribbons. */
const BACK: readonly P[] = [
  [-8.55, 6.55, -7.75],
  [-6.90, 6.72, -7.92],
  [-4.40, 6.90, -8.00],
  [-2.00, 6.84, -8.02],
  [0, 6.99, -8.03],
  [2.00, 6.84, -8.02],
  [4.40, 6.90, -8.00],
  [6.90, 6.72, -7.92],
  [8.55, 6.55, -7.75],
]

/** Sweeping entrance eyebrow above the bright roof lip. */
const FRONT: readonly P[] = [
  [-8.70, 5.46, 8.58],
  [-6.90, 5.50, 8.76],
  [-4.60, 5.80, 8.86],
  [-2.30, 6.10, 8.91],
  [0, 6.24, 8.92],
  [2.30, 6.10, 8.91],
  [4.60, 5.80, 8.86],
  [6.90, 5.50, 8.76],
  [8.70, 5.46, 8.58],
]

const SIDE_FINS: readonly (readonly [number, number])[] = [
  [7.20, 5.50], [5.70, 6.12], [3.90, 6.56], [1.90, 6.62],
  [-.20, 6.36], [-2.40, 6.32], [-4.60, 6.70], [-6.50, 6.83],
]
const BACK_FINS: readonly (readonly [number, number])[] = [
  [-7.20, 6.66], [-4.80, 6.87], [-2.40, 6.88], [0, 6.97],
  [2.40, 6.88], [4.80, 6.87], [7.20, 6.66],
]

/** Original Oodi-inspired roofscape: one flat reading terrace, three glowing
 * skylight ridges, and a rolling timber crown wrapped over a creamy lip. */
export function readingRoof(b: Batch | undefined, draft: boolean): Shape[] {
  const shapes: Shape[] = []
  const put = (w: number, h: number, d: number, x: number, y: number, z: number, color: number,
    look: Look = LOOK.matte, t?: Turn, collide = true): void => {
    b?.box(w, h, d, x, y, z, color, look, 0, t)
    if (collide) shapes.push({ kind: 'box', half: [w / 2, h / 2, d / 2] as const, at: [x, y, z] as const, ...(t?.rx ? { rx: t.rx } : {}), ...(t?.ry ? { ry: t.ry } : {}) })
  }

  /** Short convex beams along the curve of the timber tube. */
  const tubeColliders = (points: readonly P[], r: number): void => {
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = new Vector3(...points[i]!), p1 = new Vector3(...points[i + 1]!)
      const mid = p0.clone().add(p1).multiplyScalar(.5)
      const dir = p1.clone().sub(p0), len = dir.length()
      dir.normalize()
      const side = new Vector3().crossVectors(dir, new Vector3(0, 1, 0))
      if (side.lengthSq() < 1e-4) side.crossVectors(dir, new Vector3(1, 0, 0))
      side.normalize()
      const up = new Vector3().crossVectors(side, dir).normalize()
      const reach = len / 2 + r * .45, corners: Vector3[] = []
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        corners.push(mid.clone().addScaledVector(side, sx * r).addScaledVector(up, sy * r).addScaledVector(dir, sz * reach))
      }
      shapes.push({ kind: 'hull', points: corners })
    }
  }

  const pipe = (points: readonly P[], r: number, color: number, look: Look = LOOK.matte, collide = true, seg = 20): void => {
    b?.pipe(points, r, color, look, draft ? Math.max(8, Math.round(seg * .6)) : seg)
    if (collide) tubeColliders(points, r)
  }

  // Layered roof slab and deep timber soffit, bottom on the 4.74 wall head.
  put(18.50, .14, 17.40, 0, 4.81, .50, DARK)             // 4.74..4.88
  put(18.56, .15, 17.46, 0, 4.945, .50, SAND)            // 4.87..5.02, walkable deck

  // Bright creamy perimeter lip with a fine brass reveal beneath it.
  put(18.68, .34, .36, 0, 5.13, 9.16, CREAM)
  put(18.68, .36, .36, 0, 5.14, -8.14, CREAM)
  for (const s of [-1, 1]) put(.36, .34, 17.12, s * 9.16, 5.13, .43, CREAM)
  put(18.69, .05, .022, 0, 4.985, 9.328, BRASS, LOOK.metal, undefined, false)
  put(18.69, .05, .022, 0, 4.985, -8.326, BRASS, LOOK.metal, undefined, false)
  for (const s of [-1, 1]) put(.022, .05, 17.10, s * 9.328, 4.985, .43, BRASS, LOOK.metal, undefined, false)

  // Inner timber curb framing the flat roofscape.
  put(17.10, .12, .16, 0, 5.08, 8.76, TIMBER)
  put(17.10, .12, .16, 0, 5.08, -7.82, TIMBER)
  for (const s of [-1, 1]) put(.16, .12, 16.42, s * 8.50, 5.08, .47, TIMBER)

  // Mostly flat, clear central reading terrace with a pale inlaid field.
  if (!draft) {
    put(7.00, .012, 8.60, 0, 5.028, .45, 0xf0dfbd, LOOK.matte, undefined, false)
    for (const s of [-1, 1]) {
      put(.10, .014, 8.86, s * 3.62, 5.029, .45, TIMBER, LOOK.matte, undefined, false)
      put(7.34, .014, .10, 0, 5.029, s * 4.26 + .45, TIMBER, LOOK.matte, undefined, false)
    }
  }

  // Two long flanking skylights: low glowing gables with timber spines.
  for (const s of [-1, 1]) {
    const cx = s * 5.55, cz = -.25, half = 1.30, z0 = -4.10, z1 = 3.60
    const eave = 5.18, ridge = 5.82, rise = ridge - eave, angle = Math.atan2(rise, 1.12)
    put(2.60, .16, 7.70, cx, 5.10, cz, TIMBER, LOOK.matte, undefined, false)
    for (const side of [-1, 1]) {
      put(1.34, .07, 7.34, cx + side * .56, 5.50, cz, GLASS, BLOOM, { rz: -side * angle }, false)
      put(.07, .055, 7.44, cx + side * 1.16, 5.21, cz, BRASS, LOOK.metal, undefined, false)
      if (!draft) for (const z of [-2.20, -.25, 1.70]) {
        put(1.36, .055, .10, cx + side * .56, 5.53, z, BRASS, LOOK.metal, { rz: -side * angle }, false)
      }
    }
    put(.17, .14, 7.68, cx, 5.86, cz, TIMBER, LOOK.matte, undefined, false)
    put(.25, .05, 7.76, cx, 5.945, cz, BRASS, LOOK.metal, undefined, false)
    if (!draft) for (const z of [z0 + .055, z1 - .055]) {
      put(.18, .66, .09, cx, 5.50, z, TIMBER, LOOK.matte, undefined, false)
    }
    const corners = [
      new Vector3(cx - half, 5.02, z0), new Vector3(cx + half, 5.02, z0),
      new Vector3(cx + half, 5.02, z1), new Vector3(cx - half, 5.02, z1),
      new Vector3(cx - half, 5.24, z0), new Vector3(cx + half, 5.24, z0),
      new Vector3(cx + half, 5.24, z1), new Vector3(cx - half, 5.24, z1),
      new Vector3(cx, 5.98, z0), new Vector3(cx, 5.98, z1),
    ]
    shapes.push({ kind: 'hull', points: corners })
  }

  // Transverse rear skylight completing the three-ridge roof lantern.
  {
    const cz = -5.85, half = 1.10, x0 = -7.10, x1 = 7.10
    const eave = 5.18, ridge = 5.62, angle = Math.atan2(ridge - eave, .96)
    put(14.20, .16, 2.20, 0, 5.10, cz, TIMBER, LOOK.matte, undefined, false)
    for (const side of [-1, 1]) {
      put(13.50, .07, 1.10, 0, 5.40, cz + side * .48, GLASS, BLOOM, { rx: side * angle }, false)
      put(13.56, .055, .07, 0, 5.21, cz + side * .96, BRASS, LOOK.metal, undefined, false)
      if (!draft) for (const x of [-4.80, -2.40, 0, 2.40, 4.80]) {
        put(.09, .055, 1.12, x, 5.44, cz + side * .48, BRASS, LOOK.metal, { rx: side * angle }, false)
      }
    }
    put(14.00, .14, .17, 0, 5.68, cz, TIMBER, LOOK.matte, undefined, false)
    put(14.06, .05, .25, 0, 5.765, cz, BRASS, LOOK.metal, undefined, false)
    shapes.push({
      kind: 'hull',
      points: [
        new Vector3(x0, 5.02, cz - half), new Vector3(x1, 5.02, cz - half),
        new Vector3(x1, 5.02, cz + half), new Vector3(x0, 5.02, cz + half),
        new Vector3(x0, 5.24, cz - half), new Vector3(x1, 5.24, cz - half),
        new Vector3(x1, 5.24, cz + half), new Vector3(x0, 5.24, cz + half),
        new Vector3(x0, 5.80, cz), new Vector3(x1, 5.80, cz),
      ],
    })
  }

  // Rolling timber wave wrapping both flanks and curling around the back.
  for (const s of [-1, 1]) {
    const side = SIDE.map(([x, y, z]) => [s * x, y, z] as const)
    const inner = side.map(([x, y, z]) => [x - s * .28, y - .22, z] as const)
    pipe(side, .22, TIMBER, LOOK.matte, true, 22)
    pipe(inner, .09, HONEY, LOOK.matte, true, 18)
    for (const [z, top] of SIDE_FINS) {
      const h = top - 5.02
      put(.16, h, .22, s * 8.78, 5.02 + h / 2, z, DARK)
    }
  }
  pipe(BACK, .20, TIMBER, LOOK.matte, true, 22)
  const backInner = BACK.map(([x, y, z]) => [x * .985, y - .18, z + .32] as const)
  pipe(backInner, .09, HONEY, LOOK.matte, true, 18)
  for (const [x, top] of BACK_FINS) {
    const h = top - 5.02
    put(.20, h, .24, x, 5.02 + h / 2, -7.86, DARK)
  }

  // Sweeping front eyebrow, carried on four short timber posts.
  pipe(FRONT, .19, TIMBER, LOOK.matte, true, 22)
  for (const s of [-1, 1]) {
    const nearH = 5.64 - 5.02, farH = 6.06 - 5.02
    put(.14, nearH, .18, s * 5.60, 5.02 + nearH / 2, 8.84, TIMBER)
    put(.14, farH, .18, s * 2.80, 5.02 + farH / 2, 8.84, TIMBER)
  }
  if (!draft) {
    // A thin golden thread riding beneath the front eyebrow.
    const thread = FRONT.map(([x, y, z]) => [x * .996, y - .17, z - .02] as const)
    pipe(thread, .055, BRASS, LOOK.metal, false, 22)
  }

  return shapes
}
