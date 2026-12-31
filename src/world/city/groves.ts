import { Vector3 } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

export type Kind = 'maple' | 'cherry' | 'fir' | 'plane'
type V3 = readonly [number, number, number]

interface Puff {
  x: number
  y: number
  z: number
  r: number
  c: number
  d: 0 | 1
  sx?: number
  sy?: number
  sz?: number
  ry?: number
  rx?: number
  rz?: number
}

interface Limb {
  a: V3
  c: V3
  ra: number
  rb: number
  color: number
  seg?: number
}

interface Tier extends Limb {
  seg: number
}

/** A tapered cylinder between two points. The cylinder's +Y follows a → c. */
function limb(b: Batch, a: V3, c: V3, ra: number, rb: number, color: number, look: Look = LOOK.wood, seg = 5): void {
  const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2]
  const len = Math.hypot(dx, dy, dz)
  if (len < 1e-4) return
  const nx = dx / len
  const rx = Math.atan2(dz, dy)
  const rz = -Math.asin(Math.max(-1, Math.min(1, nx)))
  b.cyl(rb, ra, len, (a[0] + c[0]) * 0.5, (a[1] + c[1]) * 0.5, (a[2] + c[2]) * 0.5, color, look, seg, { rx, rz })
}

function branch(b: Batch, l: Limb, segment = 5): void {
  limb(b, l.a, l.c, l.ra, l.rb, l.color, LOOK.wood, l.seg ?? segment)
}

function puff(b: Batch, p: Puff): void {
  b.gem(p.r, p.d, p.x, p.y, p.z, p.c, LOOK.matte, {
    s: [p.sx ?? 1, p.sy ?? 1, p.sz ?? 1],
    ry: p.ry ?? 0,
    rx: p.rx ?? 0,
    rz: p.rz ?? 0,
  })
}

// Rounded, broadly lobed crown; clear trunk to 2.5 m and a warm lime-gold top.
const MAPLE_F = {
  deep: 0x356244, shade: 0x487847, mid: 0x5f914b, leaf: 0x76a650,
  light: 0x95b95a, sun: 0xb5ca68, gold: 0xc8c66a,
} as const

const MAPLE_TRUNK: readonly Limb[] = [
  { a: [0, 0, 0], c: [0.04, 1.18, 0.02], ra: 0.25, rb: 0.205, color: 0x6e5341 },
  { a: [0.04, 1.18, 0.02], c: [-0.01, 2.86, 0], ra: 0.205, rb: 0.17, color: 0x624a3a },
]

const MAPLE_LIMBS: readonly Limb[] = [
  { a: [-0.01, 2.64, 0], c: [-1.15, 3.68, 0.16], ra: 0.13, rb: 0.06, color: 0x6e5341 },
  { a: [0, 2.64, 0], c: [1.18, 3.74, -0.1], ra: 0.13, rb: 0.06, color: 0x644b3b },
  { a: [0, 2.62, 0.01], c: [0.27, 3.56, 1.04], ra: 0.115, rb: 0.052, color: 0x6e5341 },
  { a: [-0.01, 2.64, -0.01], c: [-0.17, 3.52, -1.06], ra: 0.115, rb: 0.052, color: 0x5d4637 },
  { a: [0, 2.80, 0], c: [0.04, 4.55, 0.05], ra: 0.14, rb: 0.075, color: 0x6c5140 },
  { a: [-0.62, 3.05, 0.08], c: [-1.48, 4.10, -0.05], ra: 0.07, rb: 0.032, color: 0x644b3b },
  { a: [0.62, 3.08, -0.04], c: [1.50, 3.98, 0.22], ra: 0.07, rb: 0.032, color: 0x6c5140 },
  { a: [-0.16, 3.48, 0.02], c: [-0.84, 4.42, 0.24], ra: 0.06, rb: 0.028, color: 0x5d4637 },
]

const MAPLE_PUFFS: readonly Puff[] = [
  // Main faceted masses (detail 1).
  { x: 0, y: 5.15, z: 0.05, r: 1.08, sx: 1.0, sy: 0.96, sz: 0.98, c: MAPLE_F.mid, d: 1, ry: 0.3 },
  { x: -0.98, y: 4.68, z: 0.28, r: 0.88, sx: 0.96, sy: 0.88, sz: 0.92, c: MAPLE_F.leaf, d: 1, ry: 1.1 },
  { x: 0.95, y: 4.78, z: -0.2, r: 0.9, sx: 0.95, sy: 0.86, sz: 0.94, c: MAPLE_F.mid, d: 1, ry: 2.0 },
  { x: 0.14, y: 4.78, z: 0.82, r: 0.78, sx: 0.96, sy: 0.86, sz: 0.9, c: MAPLE_F.leaf, d: 1, ry: 0.7 },
  { x: -0.18, y: 4.66, z: -0.84, r: 0.82, sx: 0.95, sy: 0.86, sz: 0.92, c: MAPLE_F.shade, d: 1, ry: 2.7 },
  { x: -1.68, y: 4.22, z: -0.12, r: 0.7, sx: 0.86, sy: 0.82, sz: 0.9, c: MAPLE_F.shade, d: 1, ry: 1.5 },
  { x: 1.72, y: 4.05, z: 0.28, r: 0.66, sx: 0.84, sy: 0.84, sz: 0.92, c: MAPLE_F.mid, d: 1, ry: 0.4 },
  { x: -1.26, y: 3.74, z: 0.22, r: 0.74, sx: 0.92, sy: 0.84, sz: 0.88, c: MAPLE_F.leaf, d: 1, ry: 2.2 },
  { x: 1.28, y: 3.82, z: -0.16, r: 0.7, sx: 0.9, sy: 0.82, sz: 0.94, c: MAPLE_F.mid, d: 1, ry: 1.2 },
  { x: 0.34, y: 3.64, z: 1.16, r: 0.74, sx: 0.94, sy: 0.86, sz: 0.92, c: MAPLE_F.shade, d: 1, ry: 0.9 },
  { x: -0.26, y: 3.58, z: -1.18, r: 0.72, sx: 0.94, sy: 0.88, sz: 0.9, c: MAPLE_F.deep, d: 1, ry: 2.5 },
  // Faceted accents: crown tip, sunlit shoulders and deep under-shadow.
  { x: 0.12, y: 5.65, z: 0.08, r: 0.62, sx: 0.94, sy: 0.88, sz: 0.94, c: MAPLE_F.sun, d: 0, ry: 0.6 },
  { x: -0.72, y: 5.22, z: 0.48, r: 0.5, sx: 0.95, sy: 0.82, sz: 0.9, c: MAPLE_F.light, d: 0, ry: 1.9 },
  { x: 0.78, y: 5.10, z: 0.36, r: 0.48, sx: 0.95, sy: 0.82, sz: 0.92, c: MAPLE_F.sun, d: 0, ry: 0.2 },
  { x: 1.10, y: 4.52, z: 0.78, r: 0.46, sx: 0.94, sy: 0.84, sz: 0.9, c: MAPLE_F.gold, d: 0, ry: 2.4 },
  { x: -0.36, y: 3.5, z: -0.46, r: 0.5, sx: 0.95, sy: 0.70, sz: 0.92, c: MAPLE_F.deep, d: 0, ry: 1.2 },
]

function maple(b: Batch, draft: boolean): void {
  if (draft) {
    limb(b, [0, 0, 0], [-0.01, 3.64, 0], 0.25, 0.17, 0x634b3b, LOOK.wood, 5)
    b.gem(1, 0, 0, 4.23, 0, MAPLE_F.shade, LOOK.matte, { s: [1.65, 1.31, 1.96] })
      .gem(1, 0, .04, 5.15, .06, MAPLE_F.light, LOOK.matte, { s: [1.48, 1.12, 1.26] })
      .gem(1, 0, -1.25, 4.22, .09, MAPLE_F.leaf, LOOK.matte, { s: [1.13, 1.17, .95] })
      .gem(1, 0, 1.25, 4.15, -.04, MAPLE_F.mid, LOOK.matte, { s: [1.14, 1.11, .91] })
    return
  }
  for (const t of MAPLE_TRUNK) branch(b, t, 7)
  for (const l of MAPLE_LIMBS) branch(b, l, 5)
  for (const p of MAPLE_PUFFS) puff(b, p)
}

// Low, spreading blossom cloud on a forked red-brown stem, clear to 2.5 m.
const CHERRY_F = {
  deep: 0x9b3f63, shade: 0xbc567d, mid: 0xd87599, blossom: 0xeb9ab7,
  light: 0xf7bfd0, blush: 0xffd9e2, cream: 0xfff0e9,
} as const

const CHERRY_TRUNK: readonly Limb[] = [
  { a: [0, 0, 0], c: [0.04, 1.25, 0.02], ra: 0.21, rb: 0.18, color: 0x5c3b39 },
  { a: [0.04, 1.25, 0.02], c: [-0.02, 2.68, 0], ra: 0.18, rb: 0.17, color: 0x4b3031 },
]

const CHERRY_LIMBS: readonly Limb[] = [
  { a: [-0.01, 2.64, 0], c: [-1.04, 3.36, 0.12], ra: 0.11, rb: 0.05, color: 0x5c3b39 },
  { a: [0, 2.64, 0], c: [1.04, 3.38, -0.08], ra: 0.11, rb: 0.05, color: 0x523436 },
  { a: [0, 2.64, 0.01], c: [0.18, 3.28, 1.02], ra: 0.10, rb: 0.045, color: 0x5c3b39 },
  { a: [-0.01, 2.64, -0.01], c: [-0.14, 3.28, -1.02], ra: 0.10, rb: 0.045, color: 0x4b3031 },
  { a: [-0.01, 2.67, 0], c: [-0.52, 3.74, 0.2], ra: 0.085, rb: 0.04, color: 0x66413d },
  { a: [0, 2.67, 0], c: [0.54, 3.72, -0.16], ra: 0.085, rb: 0.04, color: 0x5c3b39 },
  { a: [0, 2.66, 0], c: [0.04, 3.62, 0.04], ra: 0.11, rb: 0.055, color: 0x5c3b39 },
]

const CHERRY_PUFFS: readonly Puff[] = [
  { x: 0, y: 3.64, z: 0, r: 0.82, sx: 0.98, sy: 0.80, sz: 0.96, c: CHERRY_F.shade, d: 1, ry: 0.4 },
  { x: -0.62, y: 3.92, z: 0.22, r: 0.6, sx: 0.95, sy: 0.84, sz: 0.92, c: CHERRY_F.mid, d: 1, ry: 1.3 },
  { x: 0.64, y: 3.90, z: -0.18, r: 0.62, sx: 0.95, sy: 0.82, sz: 0.94, c: CHERRY_F.blossom, d: 1, ry: 2.1 },
  { x: -1.22, y: 3.54, z: 0.12, r: 0.64, sx: 0.92, sy: 0.80, sz: 0.94, c: CHERRY_F.mid, d: 1, ry: 0.8 },
  { x: 1.22, y: 3.58, z: -0.10, r: 0.62, sx: 0.94, sy: 0.82, sz: 0.92, c: CHERRY_F.blossom, d: 1, ry: 2.6 },
  { x: 0.20, y: 3.46, z: 1.14, r: 0.62, sx: 0.96, sy: 0.84, sz: 0.92, c: CHERRY_F.shade, d: 1, ry: 1.0 },
  { x: -0.16, y: 3.44, z: -1.14, r: 0.62, sx: 0.95, sy: 0.86, sz: 0.92, c: CHERRY_F.mid, d: 1, ry: 2.9 },
  { x: -0.82, y: 3.38, z: 0.76, r: 0.55, sx: 0.95, sy: 0.86, sz: 0.93, c: CHERRY_F.blossom, d: 1, ry: 0.2 },
  { x: 0.78, y: 3.42, z: -0.78, r: 0.54, sx: 0.95, sy: 0.86, sz: 0.94, c: CHERRY_F.shade, d: 1, ry: 1.7 },
  { x: 0.06, y: 3.94, z: 0.64, r: 0.55, sx: 0.94, sy: 0.86, sz: 0.92, c: CHERRY_F.mid, d: 1, ry: 2.4 },
  { x: -0.06, y: 3.84, z: -0.68, r: 0.52, sx: 0.94, sy: 0.88, sz: 0.92, c: CHERRY_F.mid, d: 1, ry: 0.9 },
  { x: 0.14, y: 4.10, z: 0.06, r: 0.55, sx: 0.94, sy: 0.92, sz: 0.94, c: CHERRY_F.blush, d: 0, ry: 0.5 },
  { x: -0.58, y: 4.08, z: 0.35, r: 0.42, sx: 0.95, sy: 0.82, sz: 0.9, c: CHERRY_F.light, d: 0, ry: 1.5 },
  { x: 0.66, y: 4.02, z: 0.25, r: 0.4, sx: 0.95, sy: 0.84, sz: 0.92, c: CHERRY_F.blush, d: 0, ry: 2.2 },
  { x: -0.32, y: 3.12, z: -0.38, r: 0.42, sx: 0.95, sy: 0.72, sz: 0.92, c: CHERRY_F.deep, d: 0, ry: 1.0 },
  { x: 0.36, y: 3.08, z: 0.18, r: 0.4, sx: 0.95, sy: 0.72, sz: 0.92, c: CHERRY_F.shade, d: 0, ry: 2.7 },
  { x: 1.55, y: 3.72, z: 0.15, r: 0.32, sx: 0.95, sy: 0.82, sz: 0.92, c: CHERRY_F.light, d: 0, ry: 0.3 },
]

function cherry(b: Batch, draft: boolean): void {
  if (draft) {
    limb(b, [0, 0, 0], [-0.015, 3.38, 0], 0.21, 0.17, 0x5c3b39, LOOK.wood, 5)
    b.gem(1, 0, 0, 3.54, 0, CHERRY_F.shade, LOOK.matte, { s: [1.43, .78, 1.82] })
      .gem(1, 0, -.05, 3.98, .04, CHERRY_F.blush, LOOK.matte, { s: [1.13, .68, .94] })
      .gem(1, 0, -.98, 3.62, .1, CHERRY_F.mid, LOOK.matte, { s: [.94, .65, .88] })
      .gem(1, 0, 1.02, 3.56, -.09, CHERRY_F.blossom, LOOK.matte, { s: [.96, .62, .89] })
    return
  }
  for (const t of CHERRY_TRUNK) branch(b, t, 7)
  for (const l of CHERRY_LIMBS) branch(b, l, 5)
  for (const p of CHERRY_PUFFS) puff(b, p)
}

// Narrow blue-green conifer: five layered skirts, lower branches groomed
// and kept tidy, with small outward boughs and dappled low-poly clumps.
const FIR_F = {
  deep: 0x1f463a, shade: 0x285a46, mid: 0x336b50, leaf: 0x417d5a,
  light: 0x578f65, sun: 0x74a574, tip: 0x94b684,
} as const

const FIR_TRUNK: Limb = { a: [0, 0, 0], c: [0.02, 2.10, 0], ra: 0.22, rb: 0.17, color: 0x5a4a3e }

const FIR_TIERS: readonly Tier[] = [
  { a: [-0.05, 1.95, 0.03], c: [0.03, 4.00, -0.02], ra: 1.55, rb: 0.72, color: FIR_F.shade, seg: 8 },
  { a: [0.03, 3.45, -0.02], c: [-0.04, 5.55, 0.03], ra: 2.02, rb: 0.60, color: FIR_F.mid, seg: 8 },
  { a: [0.06, 5.05, 0.04], c: [-0.03, 6.95, -0.03], ra: 1.62, rb: 0.44, color: FIR_F.leaf, seg: 8 },
  { a: [-0.04, 6.50, -0.03], c: [0.02, 8.25, 0.02], ra: 1.10, rb: 0.30, color: FIR_F.light, seg: 7 },
  { a: [0.03, 7.90, 0.02], c: [-0.02, 9.00, -0.01], ra: 0.56, rb: 0.035, color: FIR_F.sun, seg: 7 },
]

/** The street fir is twice as tall as the other crowns. Follow its
 * tapered outline from the first skirt to the tip. The short trees
 * still need clearance for a pedestrian below the lowest fronds. */
function firCrown(size: number) {
  const points = [new Vector3(...FIR_TIERS.at(-1)!.c).multiplyScalar(size)]
  for (const { a: [x, y, z], ra, seg } of FIR_TIERS) for (let i = 0; i < seg; i++) {
    const angle = 2 * Math.PI * i / seg
    points.push(new Vector3((x + ra * Math.sin(angle)) * size, Math.max(1.91, y * size), (z + ra * Math.cos(angle)) * size))
  }
  return points
}

const FIR_BOUGHS: readonly Limb[] = [
  { a: [-0.10, 3.55, 0.05], c: [-1.80, 2.95, 0.22], ra: 0.30, rb: 0.018, color: FIR_F.shade },
  { a: [0.12, 4.65, -0.10], c: [1.78, 4.02, -0.42], ra: 0.28, rb: 0.018, color: FIR_F.mid },
  { a: [0.05, 5.75, 0.12], c: [-0.24, 5.15, 1.42], ra: 0.25, rb: 0.016, color: FIR_F.leaf },
  { a: [-0.08, 6.90, -0.06], c: [-1.05, 6.35, 0.28], ra: 0.21, rb: 0.014, color: FIR_F.light },
  { a: [0.07, 7.60, 0.05], c: [0.58, 7.05, 0.55], ra: 0.16, rb: 0.012, color: FIR_F.sun },
  { a: [0.08, 3.35, 0.10], c: [0.55, 2.85, 1.58], ra: 0.26, rb: 0.018, color: FIR_F.deep },
]

const FIR_PUFFS: readonly Puff[] = [
  { x: -1.30, y: 2.80, z: 0.62, r: 0.40, sx: 0.95, sy: 0.72, sz: 0.90, c: FIR_F.shade, d: 0, ry: 0.4 },
  { x: 1.32, y: 3.08, z: -0.56, r: 0.42, sx: 0.95, sy: 0.70, sz: 0.92, c: FIR_F.mid, d: 0, ry: 1.5 },
  { x: -0.44, y: 4.94, z: 1.34, r: 0.44, sx: 0.95, sy: 0.66, sz: 0.90, c: FIR_F.leaf, d: 0, ry: 2.2 },
  { x: 0.72, y: 6.18, z: 0.56, r: 0.38, sx: 0.94, sy: 0.72, sz: 0.92, c: FIR_F.light, d: 0, ry: 0.9 },
  { x: 0.15, y: 7.48, z: -0.46, r: 0.32, sx: 0.94, sy: 0.78, sz: 0.92, c: FIR_F.sun, d: 0, ry: 2.7 },
]

function fir(b: Batch, draft: boolean): void {
  const trunkSeg = draft ? 5 : 7
  limb(b, FIR_TRUNK.a, FIR_TRUNK.c, FIR_TRUNK.ra, FIR_TRUNK.rb, FIR_TRUNK.color, LOOK.wood, trunkSeg)
  for (const t of FIR_TIERS) limb(b, t.a, t.c, t.ra, t.rb, t.color, LOOK.matte, draft ? 5 : t.seg)
  if (draft) return
  for (const l of FIR_BOUGHS) branch(b, l, 5)
  for (const p of FIR_PUFFS) puff(b, p)
}

// Wide London-plane crown with mottled pale bark, layered green-gold masses
// and deep under-shadow; clear stem and lower limbs above 2.5 m.
const PLANE_F = {
  deep: 0x365c46, shade: 0x477549, mid: 0x5f8e4d, leaf: 0x82a856,
  light: 0xa9bf62, sun: 0xc6c86b, gold: 0xd1bd67,
} as const

const PLANE_TRUNK: readonly Limb[] = [
  { a: [0, 0, 0], c: [0.04, 1.22, 0.02], ra: 0.25, rb: 0.21, color: 0x9a917c },
  { a: [0.04, 1.22, 0.02], c: [-0.02, 2.86, 0], ra: 0.21, rb: 0.18, color: 0x817a68 },
]

const PLANE_LIMBS: readonly Limb[] = [
  { a: [-0.02, 2.68, 0.02], c: [-1.62, 4.45, 0.16], ra: 0.16, rb: 0.07, color: 0x8f8874 },
  { a: [0, 2.68, 0], c: [1.65, 4.38, -0.14], ra: 0.16, rb: 0.07, color: 0x7f7866 },
  { a: [-0.01, 2.66, 0.02], c: [-1.05, 3.85, 0.98], ra: 0.13, rb: 0.06, color: 0x9a917c },
  { a: [0, 2.68, 0], c: [1.08, 3.90, 0.88], ra: 0.13, rb: 0.06, color: 0x89826e },
  { a: [-0.02, 2.68, -0.01], c: [-0.98, 3.98, -1.04], ra: 0.13, rb: 0.06, color: 0x7f7866 },
  { a: [0, 2.70, -0.01], c: [0.94, 4.02, -1.12], ra: 0.13, rb: 0.06, color: 0x8f8874 },
  { a: [0, 2.74, 0], c: [0.04, 4.72, 0.02], ra: 0.16, rb: 0.08, color: 0x8a836f },
  { a: [-0.2, 3.62, 0.05], c: [-0.9, 5.1, 0.3], ra: 0.07, rb: 0.035, color: 0x9a917c },
  { a: [0.2, 3.66, -0.05], c: [1.0, 5.16, -0.24], ra: 0.07, rb: 0.035, color: 0x817a68 },
]

const PLANE_PUFFS: readonly Puff[] = [
  { x: 0.04, y: 6.38, z: 0.02, r: 1.15, sx: 1.0, sy: 1.06, sz: 0.98, c: PLANE_F.mid, d: 1, ry: 0.5 },
  { x: -1.04, y: 5.38, z: 0.34, r: 0.92, sx: 0.96, sy: 0.86, sz: 0.94, c: PLANE_F.leaf, d: 1, ry: 1.4 },
  { x: 1.12, y: 5.44, z: -0.28, r: 0.94, sx: 0.95, sy: 0.84, sz: 0.92, c: PLANE_F.mid, d: 1, ry: 2.3 },
  { x: 0.42, y: 5.56, z: 0.98, r: 0.88, sx: 0.95, sy: 0.86, sz: 0.92, c: PLANE_F.shade, d: 1, ry: 0.9 },
  { x: -0.38, y: 5.50, z: -1.02, r: 0.90, sx: 0.95, sy: 0.85, sz: 0.92, c: PLANE_F.shade, d: 1, ry: 2.8 },
  { x: -1.95, y: 4.72, z: 0.22, r: 0.72, sx: 0.96, sy: 0.82, sz: 0.94, c: PLANE_F.shade, d: 1, ry: 0.2 },
  { x: 1.98, y: 4.62, z: -0.18, r: 0.70, sx: 0.95, sy: 0.84, sz: 0.92, c: PLANE_F.mid, d: 1, ry: 1.8 },
  { x: -1.28, y: 4.02, z: 1.18, r: 0.78, sx: 0.94, sy: 0.80, sz: 0.92, c: PLANE_F.leaf, d: 1, ry: 2.5 },
  { x: 1.32, y: 4.08, z: 1.05, r: 0.76, sx: 0.94, sy: 0.82, sz: 0.92, c: PLANE_F.leaf, d: 1, ry: 1.1 },
  { x: -1.18, y: 4.15, z: -1.25, r: 0.78, sx: 0.94, sy: 0.82, sz: 0.92, c: PLANE_F.mid, d: 1, ry: 0.6 },
  { x: 1.12, y: 4.22, z: -1.32, r: 0.76, sx: 0.94, sy: 0.82, sz: 0.92, c: PLANE_F.shade, d: 1, ry: 2.0 },
  { x: 0.15, y: 3.72, z: 1.55, r: 0.76, sx: 0.95, sy: 0.82, sz: 0.92, c: PLANE_F.shade, d: 1, ry: 2.7 },
  { x: -0.18, y: 3.68, z: -1.58, r: 0.74, sx: 0.95, sy: 0.84, sz: 0.92, c: PLANE_F.deep, d: 1, ry: 1.3 },
  { x: 0.12, y: 6.90, z: 0.08, r: 0.58, sx: 0.94, sy: 0.92, sz: 0.94, c: PLANE_F.sun, d: 0, ry: 0.4 },
  { x: -1.42, y: 5.25, z: 0.68, r: 0.44, sx: 0.94, sy: 0.84, sz: 0.92, c: PLANE_F.light, d: 0, ry: 1.6 },
  { x: 1.52, y: 5.18, z: 0.42, r: 0.42, sx: 0.94, sy: 0.84, sz: 0.92, c: PLANE_F.light, d: 0, ry: 2.4 },
  { x: -0.45, y: 3.38, z: -0.52, r: 0.52, sx: 0.95, sy: 0.72, sz: 0.92, c: PLANE_F.deep, d: 0, ry: 0.8 },
  { x: 0.55, y: 3.44, z: 0.35, r: 0.48, sx: 0.95, sy: 0.72, sz: 0.92, c: PLANE_F.shade, d: 0, ry: 2.1 },
  { x: 0.68, y: 4.72, z: 1.42, r: 0.42, sx: 0.94, sy: 0.84, sz: 0.92, c: PLANE_F.gold, d: 0, ry: 0.3 },
]

function plane(b: Batch, draft: boolean): void {
  if (draft) {
    limb(b, [0, 0, 0], [-0.01, 3.78, 0], 0.25, 0.18, 0x958c77, LOOK.wood, 5)
    b.gem(1, 0, 0, 4.63, .02, PLANE_F.shade, LOOK.matte, { s: [1.86, 1.65, 2.43] })
      .gem(1, 0, .04, 6.12, .06, PLANE_F.light, LOOK.matte, { s: [1.44, 1.56, 1.39] })
      .gem(1, 0, -1.38, 4.76, .1, PLANE_F.leaf, LOOK.matte, { s: [1.31, 1.4, 1.12] })
      .gem(1, 0, 1.38, 4.64, -.06, PLANE_F.mid, LOOK.matte, { s: [1.34, 1.38, 1.18] })
    return
  }
  for (const t of PLANE_TRUNK) branch(b, t, 7)
  for (const l of PLANE_LIMBS) branch(b, l, 6)
  for (const p of PLANE_PUFFS) puff(b, p)
}

/**
 * Add an original street tree at the batch origin (x = z = 0, floor y = 0).
 * `draft` builds the distant LOD from the same stem and crown proportions.
 */
export function streetTree(b: Batch, draft: boolean, kind: Kind): void {
  if (kind === 'maple') maple(b, draft)
  else if (kind === 'cherry') cherry(b, draft)
  else if (kind === 'fir') fir(b, draft)
  else plane(b, draft)
}

/** Sample the outermost leaf clusters around each broadleaf crown.
 * The three rings follow its underside, shoulders and top. A single
 * hull can then move with the trunk if the whole tree falls. */
function broadleaf(puffs: readonly Puff[], size: number) {
  const points: Vector3[] = []
  for (const slope of [-1, 0, 1]) for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, x = Math.cos(a), z = Math.sin(a)
    let best = -Infinity
    const point = new Vector3()
    for (const p of puffs) {
      const w = p.r * (p.sx ?? 1), h = p.r * (p.sy ?? 1), d = p.r * (p.sz ?? 1)
      const length = Math.hypot(x * w, slope * h, z * d)
      const reach = p.x * x + p.y * slope + p.z * z + length
      if (reach <= best) continue
      best = reach
      point.set(p.x + x * w * w / length, p.y + slope * h * h / length, p.z + z * d * d / length)
    }
    points.push(point.multiplyScalar(size))
  }
  for (const side of [-1, 1]) {
    const end = (p: Puff) => p.y + side * p.r * (p.sy ?? 1)
    const p = puffs.reduce((best, p) => side * end(p) > side * end(best) ? p : best)
    points.push(new Vector3(p.x, end(p), p.z).multiplyScalar(size))
  }
  return points
}

const crowns = new Map<string, Vector3[]>()
export function crown(kind: Kind, size: number) {
  const key = kind + size
  let points = crowns.get(key)
  if (!points) {
    points = kind === 'fir' ? firCrown(size) :
      broadleaf(kind === 'plane' ? PLANE_PUFFS : kind === 'maple' ? MAPLE_PUFFS : CHERRY_PUFFS, size)
    crowns.set(key, points)
  }
  return points
}
