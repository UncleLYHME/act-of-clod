import { BufferAttribute, BufferGeometry } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const { PI } = Math
type V3 = readonly [number, number, number]
type Tri = readonly [V3, V3, V3]

const H = 2.3, R = 2.12, EAVE = 2.72, PEAK = 3.94, CLOTH = .06
const WHITE = 0xf7f3e6, UNDER = 0xebe3d0, SEAM = 0xdcd5c5, SEAM_DARK = 0xd0c8b7
const STEEL = 0xbcc5c8, STEEL_DARK = 0x778186, STEEL_BLACK = 0x4d575b
const FOOT = 0x3c4448, ROPE = 0x7b6b52, STRAW = 0xb68148, STRAW_DARK = 0x6d492b
const LEAF = 0x4e8d48, LEAF_LIGHT = 0x6ba657, TOMATO = 0xe35d4b, ORANGE = 0xef9a3e
const CREAM = 0xfff7e4, CANVAS: Look = [.8, 0, 0, 0]

const VAL_Y = 2.52, VAL_H = .4, TRIM_Y = 2.3725, TRIM_H = .105
// [width, depth, x, z]
const VALANCES: readonly (readonly [number, number, number, number])[] = [
  [4.54, .028, 0, 2.256], [4.54, .028, 0, -2.256],
  [.028, 4.54, 2.256, 0], [.028, 4.54, -2.256, 0],
]
const TRIMS: readonly (readonly [number, number, number, number])[] = [
  [4.56, .022, 0, 2.265], [4.56, .022, 0, -2.265],
  [.022, 4.56, 2.265, 0], [.022, 4.56, -2.265, 0],
]

const APEX: V3 = [0, PEAK, 0]
const BASE_EDGES: readonly (readonly [V3, V3])[] = [
  [[-H, EAVE, H], [H, EAVE, H]],
  [[H, EAVE, H], [H, EAVE, -H]],
  [[H, EAVE, -H], [-H, EAVE, -H]],
  [[-H, EAVE, -H], [-H, EAVE, H]],
]
const SLOPE = PEAK - EAVE, ROOF_LEN = Math.hypot(H, SLOPE)
const INSET = CLOTH * SLOPE / ROOF_LEN, DROP = CLOTH * H / ROOF_LEN
const HIN = H - INSET, EIN = EAVE - DROP, INNER_APEX: V3 = [0, PEAK - CLOTH, 0]

function normal(a: V3, b: V3, c: V3): V3 {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
  const len = Math.hypot(nx, ny, nz) || 1
  return [nx / len, ny / len, nz / len]
}

function shellGeometry(tris: readonly Tri[]): BufferGeometry {
  const positions: number[] = [], normals: number[] = []
  for (const [a, b, c] of tris) {
    const [nx, ny, nz] = normal(a, b, c)
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], p[2])
      normals.push(nx, ny, nz)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  return geometry
}

interface RoofFace { a: V3; b: V3; n: V3; mid: V3 }
const FACES: readonly RoofFace[] = BASE_EDGES.map(([a, b]) => ({
  a, b, n: normal(a, b, APEX), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] as V3,
}))
const inside = (p: V3): V3 => [Math.sign(p[0]) * HIN, EIN, Math.sign(p[2]) * HIN]

const OUTER_TRIS: Tri[] = [], INNER_TRIS: Tri[] = []
for (const { a, b } of FACES) {
  const ai = inside(a), bi = inside(b)
  OUTER_TRIS.push([a, b, APEX], [a, ai, bi], [a, bi, b])
  INNER_TRIS.push([ai, INNER_APEX, bi])
}
const ROOF_OUT = shellGeometry(OUTER_TRIS), ROOF_IN = shellGeometry(INNER_TRIS)
const ROOF_DRAFT = shellGeometry([...OUTER_TRIS, ...INNER_TRIS])

const HIP_PATHS: (readonly V3[])[] = []
const RAFTER_PATHS: (readonly V3[])[] = []
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const u0 = .012, u1 = .972
  HIP_PATHS.push([
    [sx * H * (1 - u0), EAVE + SLOPE * u0, sz * H * (1 - u0)],
    [sx * H * (1 - u1), EAVE + SLOPE * u1, sz * H * (1 - u1)],
  ])
  RAFTER_PATHS.push([[sx * R, 2.675, sz * R], [0, 3.86, 0]])
}

const roofPoint = (f: RoofFace, t: number, out: number): V3 => [
  APEX[0] + (f.mid[0] - APEX[0]) * t + f.n[0] * out,
  APEX[1] + (f.mid[1] - APEX[1]) * t + f.n[1] * out,
  APEX[2] + (f.mid[2] - APEX[2]) * t + f.n[2] * out,
]
const PANEL_SEAMS: readonly (readonly V3[])[] = FACES.map((f) => [roofPoint(f, .985, .012), roofPoint(f, .028, .012)])

const buntY = (x: number): number => 2.288 + .047 * (x / 2.2) ** 2
const buntZ = (x: number): number => 2.288 - .006 * (x / 2.2) ** 2
const BUNTING_PATH: readonly V3[] = [-2.2, -1.1, 0, 1.1, 2.2].map((x): V3 => [x, buntY(x), buntZ(x)])
const PENNANT_X = [-1.65, -.825, 0, .825, 1.65] as const

function pennantGeometry(): BufferGeometry {
  const W = .075, HT = .14, ZF = .003, ZB = -.003
  const f0: V3 = [W, 0, ZF], f1: V3 = [-W, 0, ZF], f2: V3 = [0, -HT, ZF]
  const b0: V3 = [W, 0, ZB], b1: V3 = [-W, 0, ZB], b2: V3 = [0, -HT, ZB]
  const tris: Tri[] = [
    [f0, f1, f2], [b2, b1, b0],
    [f0, b0, b1], [f0, b1, f1],
    [f1, b1, b2], [f1, b2, f2],
    [f2, b2, b0], [f2, b0, f0],
  ]
  return shellGeometry(tris)
}
const PENNANT = pennantGeometry()

const BAR_Y = 2.53, BAR_L = 4.17, BAR_ANGLE = Math.atan2(.14, 2.08)
const BASKET_X = 1.58, BASKET_Z = 1.55, BASKET_Y = 2.24
const BASKET_PROFILE: readonly (readonly [number, number])[] = [[.085, 0], [.118, .038], [.154, .118], [.17, .16]]

/**
 * White peaked farmers' market pop-up tent, 4.6 m square around the origin with
 * +Z as the front. The folding corner poles sit at (+/-2.12, +/-2.12) and meet
 * the 2.72 m valance line; the canvas peak is at 3.94 m. Valance bands, the
 * peak finial, the medallion rim and one pennant use `stripe`. Everything below
 * the roof clears 2.12 m (lowest hanging pennant tip is 2.146 m).
 */
export function marketTent(b: Batch, draft: boolean, stripe: number): void {
  if (draft) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.cyl(.04, .04, EAVE, sx * R, EAVE / 2, sz * R, STEEL, LOOK.metal, 8)
    }
    b.put(ROOF_DRAFT, WHITE, CANVAS)
    for (const [w, d, x, z] of VALANCES) b.box(w, VAL_H, d, x, VAL_Y, z, WHITE, CANVAS, .008)
    for (const [w, d, x, z] of TRIMS) b.box(w, TRIM_H, d, x, TRIM_Y, z, stripe, LOOK.matte, .006)
    return
  }

  // Four folding legs: rubber foot, telescoping tube, hinge collars and top hub.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * R, z = sz * R
    b.box(.16, .05, .16, x, .025, z, FOOT, LOOK.rubber, .012)
    b.cyl(.032, .04, 2.6, x, 1.35, z, STEEL, LOOK.metal, 10)
    b.cyl(.048, .048, .075, x, 1.22, z, STEEL_DARK, LOOK.metal, 10)
    b.cyl(.05, .05, .06, x, 2.4, z, STEEL_BLACK, LOOK.metal, 10)
    b.box(.11, .08, .11, x, 2.68, z, STEEL_DARK, LOOK.metal, .015)
  }

  // Scissor trusses folded between the four upper hinges, with centre pivots.
  for (const e of [-1, 1]) {
    const z = e * R
    b.box(BAR_L, .024, .022, 0, BAR_Y, z, STEEL, LOOK.metal, .006, { rz: BAR_ANGLE })
    b.box(BAR_L, .024, .022, 0, BAR_Y, z, STEEL, LOOK.metal, .006, { rz: -BAR_ANGLE })
    b.cyl(.04, .04, .048, 0, BAR_Y, z, STEEL_BLACK, LOOK.metal, 8, { rx: PI / 2 })
  }
  for (const e of [-1, 1]) {
    const x = e * R
    b.box(.022, .024, BAR_L, x, BAR_Y, 0, STEEL, LOOK.metal, .006, { rx: BAR_ANGLE })
    b.box(.022, .024, BAR_L, x, BAR_Y, 0, STEEL, LOOK.metal, .006, { rx: -BAR_ANGLE })
    b.cyl(.04, .04, .048, x, BAR_Y, 0, STEEL_BLACK, LOOK.metal, 8, { rz: PI / 2 })
  }

  // Hip rafters run from the corner hubs to the under-peak spider.
  for (const path of RAFTER_PATHS) b.pipe(path, .024, STEEL_DARK, LOOK.metal, 10)
  b.cyl(.085, .135, .08, 0, 3.84, 0, STEEL_BLACK, LOOK.metal, 10)
  b.cyl(.045, .072, .075, 0, 3.9025, 0, stripe, LOOK.matte, 10)

  // Closed double-layer canvas pyramid: white outside, warm underside.
  b.put(ROOF_OUT, WHITE, CANVAS)
  b.put(ROOF_IN, UNDER, CANVAS)
  for (const path of HIP_PATHS) b.pipe(path, .018, SEAM, CANVAS, 8)
  for (const path of PANEL_SEAMS) b.pipe(path, .011, SEAM_DARK, CANVAS, 6)

  // Straight white valances with a broad colour band hugging the lower edge.
  for (const [w, d, x, z] of VALANCES) b.box(w, VAL_H, d, x, VAL_Y, z, WHITE, CANVAS, .008)
  for (const [w, d, x, z] of TRIMS) b.box(w, TRIM_H, d, x, TRIM_Y, z, stripe, LOOK.matte, .006)

  // Layered produce medallion on the front valance: leaves, tomato and orange.
  b.cyl(.165, .165, .02, 0, 2.55, 2.28, stripe, LOOK.gloss, 24, { rx: PI / 2 })
  b.cyl(.132, .132, .006, 0, 2.55, 2.289, CREAM, LOOK.matte, 24, { rx: PI / 2 })
  b.ball(.055, -.035, 2.592, 2.291, LEAF, LOOK.matte, { s: [.85, .45, .12], rz: .55 })
  b.ball(.055, .035, 2.592, 2.291, LEAF_LIGHT, LOOK.matte, { s: [.85, .45, .12], rz: -.55 })
  b.ball(.048, -.052, 2.527, 2.291, TOMATO, LOOK.gloss, { s: [1, .92, .13] })
  b.ball(.043, .056, 2.523, 2.291, ORANGE, LOOK.gloss, { s: [1, .9, .13] })

  // Swagged cord and five small pennants under the front valance.
  b.pipe(BUNTING_PATH, .006, ROPE, LOOK.matte, 8)
  const flags = [stripe, 0xf3bd45, 0xe7684f, 0xf7f1df, 0x3d9389]
  for (let i = 0; i < PENNANT_X.length; i++) {
    const x = PENNANT_X[i]!, colour = flags[i]!
    b.put(PENNANT, colour, LOOK.matte, x, buntY(x) - .002, buntZ(x) + .002)
  }

  // Two produce baskets under the front corners; their undersides sit at 2.24 m.
  for (const e of [-1, 1]) {
    const x = e * BASKET_X
    b.cyl(.007, .007, .645, x, 2.7225, BASKET_Z, ROPE, LOOK.matte, 6)
    b.spin(BASKET_PROFILE, x, BASKET_Y, BASKET_Z, STRAW, LOOK.straw, 12)
    b.ring(.17, .018, x, 2.4, BASKET_Z, STRAW_DARK, LOOK.straw, { rx: PI / 2 }, 16)
    b.ball(.1, x, 2.425, BASKET_Z, LEAF, LOOK.matte, { s: [1, .38, .9] })
    b.ball(.043, x - .055, 2.416, BASKET_Z + .04, TOMATO, LOOK.gloss, { s: [1, .9, 1] })
    b.ball(.038, x + .06, 2.416, BASKET_Z - .035, ORANGE, LOOK.gloss)
  }
}
