import * as THREE from 'three'
import type { Batch } from '../../gfx/batch.ts'
import type { Look } from '../../gfx/surface.ts'

type V3 = readonly [number, number, number]
type Tri = readonly [V3, V3, V3]
type RGB = number

const TAU = Math.PI * 2
const LEAF: Look = [0.68, 0, 0, 0]
const RIB: Look = [0.82, 0, 0, 0]
const WAX: Look = [0.34, 0, 0, 0]
const PETAL: Look = [0.58, 0, 0, 0]
const STEM: Look = [0.8, 0, 0, 0]
const BERRY: Look = [0.3, 0, 0, 0]

interface Layer { readonly geo: THREE.BufferGeometry; readonly color: RGB; readonly look: Look }

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** Flat-shaded, indexed geometry; thin foliage is doubled so its backs show. */
function build(tris: readonly Tri[], doubled: boolean): THREE.BufferGeometry {
  const pos: number[] = []
  const push = (a: V3, b: V3, c: V3): void => {
    pos.push(a[0], Math.max(0, a[1]), a[2], b[0], Math.max(0, b[1]), b[2], c[0], Math.max(0, c[1]), c[2])
  }
  for (const [a, b, c] of tris) {
    push(a, b, c)
    if (doubled) push(a, c, b)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i))
  geo.computeVertexNormals()
  return geo
}

function upTri(a: V3, b: V3, c: V3): Tri {
  const n = cross(sub(b, a), sub(c, a))
  return n[1] >= 0 ? [a, b, c] : [a, c, b]
}

function outwardTri(a: V3, b: V3, c: V3, center: V3): Tri {
  const n = cross(sub(b, a), sub(c, a))
  const m: V3 = [(a[0] + b[0] + c[0]) / 3 - center[0], (a[1] + b[1] + c[1]) / 3 - center[1], (a[2] + b[2] + c[2]) / 3 - center[2]]
  return dot(n, m) >= 0 ? [a, b, c] : [a, c, b]
}

/** One ribbon of quads along a centre line; `doubled` returns the sunlit side only when true. */
function strip(c: readonly V3[], side: V3, w: readonly number[], doubled: boolean, lift = 0): Tri[] {
  const n = c.length
  const left: V3[] = [], right: V3[] = []
  for (let i = 0; i < n; i++) {
    const p = c[i]!, half = (w[i] ?? 0) * 0.5
    left.push([p[0] + side[0] * half, p[1] + lift, p[2] + side[2] * half])
    right.push([p[0] - side[0] * half, p[1] + lift, p[2] - side[2] * half])
  }
  const out: Tri[] = []
  for (let i = 0; i < n - 1; i++) {
    const l0 = left[i]!, r0 = right[i]!, l1 = left[i + 1]!, r1 = right[i + 1]!
    if (doubled) out.push([l0, r0, l1], [r0, r1, l1])
    else out.push(upTri(l0, r0, l1), upTri(r0, r1, l1))
  }
  return out
}

/** Open tapered tube along a bent centre line, faces pointing out. */
function tubeTris(pts: readonly V3[], radii: readonly number[], sides: number): Tri[] {
  const rings: V3[][] = []
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const p = pts[i]!, prev = pts[Math.max(0, i - 1)]!, next = pts[Math.min(n - 1, i + 1)]!
    let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2]
    const tl = Math.hypot(tx, ty, tz) || 1
    tx /= tl; ty /= tl; tz /= tl
    const t: V3 = [tx, ty, tz]
    const ref: V3 = Math.abs(ty) > 0.92 ? [1, 0, 0] : [0, 1, 0]
    let u = cross(ref, t)
    const ul = Math.hypot(u[0], u[1], u[2]) || 1
    u = [u[0] / ul, u[1] / ul, u[2] / ul]
    const v = cross(t, u)
    const r = radii[i] ?? radii[radii.length - 1] ?? 0.012
    const ring: V3[] = []
    for (let k = 0; k < sides; k++) {
      const ang = (k / sides) * TAU, ca = Math.cos(ang), sa = Math.sin(ang)
      ring.push([
        p[0] + (u[0] * ca + v[0] * sa) * r,
        p[1] + (u[1] * ca + v[1] * sa) * r,
        p[2] + (u[2] * ca + v[2] * sa) * r,
      ])
    }
    rings.push(ring)
  }
  const out: Tri[] = []
  for (let i = 0; i < n - 1; i++) {
    const a = rings[i]!, b = rings[i + 1]!, p0 = pts[i]!, p1 = pts[i + 1]!
    const mid: V3 = [(p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.5]
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides
      const a0 = a[k]!, a1 = a[k2]!, b0 = b[k]!, b1 = b[k2]!
      out.push(outwardTri(a0, a1, b1, mid), outwardTri(a0, b1, b0, mid))
    }
  }
  return out
}

function octaTris(center: V3, r: number): Tri[] {
  const xp: V3 = [center[0] + r, center[1], center[2]]
  const xn: V3 = [center[0] - r, center[1], center[2]]
  const yp: V3 = [center[0], center[1] + r * 1.12, center[2]]
  const yn: V3 = [center[0], center[1] - r * 1.12, center[2]]
  const zp: V3 = [center[0], center[1], center[2] + r]
  const zn: V3 = [center[0], center[1], center[2] - r]
  const eq: readonly V3[] = [xp, zp, xn, zn]
  const out: Tri[] = []
  for (let i = 0; i < 4; i++) {
    const a = eq[i]!, b = eq[(i + 1) % 4]!
    out.push(outwardTri(a, b, yp, center), outwardTri(b, a, yn, center))
  }
  return out
}

function layer(tris: readonly Tri[], color: RGB, look: Look, doubled: boolean): Layer {
  return { geo: build(tris, doubled), color, look }
}

// ----- 0: western sword fern -----
const FERN_S = [0, 0.16, 0.34, 0.52, 0.68, 0.84, 1] as const
const FERN_W = [0.03, 0.185, 0.085, 0.225, 0.095, 0.165, 0.012] as const
const ARCH = [0, 0.46, 0.82, 1, 0.9, 0.66, 0.34] as const
const UPRIGHT = [0, 0.48, 0.82, 0.97, 1, 0.96, 0.86] as const
const FERN_COLS = [0x2d5c3a, 0x3e7a43, 0x5b9948, 0x7fb356] as const
const RIB_COLS = [0x5b3c26, 0x7a4d2d] as const

interface Frond { readonly a: number; readonly reach: number; readonly h: number; readonly w: number; readonly grade: 0 | 1 | 2 | 3; readonly rib: 0 | 1; readonly up: boolean }
const FERNS: readonly Frond[] = [
  { a: 0.10, reach: 0.79, h: 0.72, w: 1.04, grade: 0, rib: 0, up: false },
  { a: 1.14, reach: 0.74, h: 0.76, w: 0.94, grade: 1, rib: 1, up: false },
  { a: 2.22, reach: 0.78, h: 0.69, w: 1.08, grade: 2, rib: 0, up: false },
  { a: 3.22, reach: 0.80, h: 0.73, w: 0.96, grade: 0, rib: 1, up: false },
  { a: 4.30, reach: 0.75, h: 0.76, w: 1.02, grade: 1, rib: 0, up: false },
  { a: 5.36, reach: 0.78, h: 0.71, w: 0.98, grade: 2, rib: 1, up: false },
  { a: 0.66, reach: 0.60, h: 0.85, w: 1.0, grade: 2, rib: 0, up: false },
  { a: 2.48, reach: 0.64, h: 0.87, w: 0.92, grade: 1, rib: 1, up: false },
  { a: 4.12, reach: 0.58, h: 0.83, w: 1.02, grade: 2, rib: 1, up: false },
  { a: 1.58, reach: 0.40, h: 0.95, w: 0.92, grade: 3, rib: 1, up: true },
  { a: 3.92, reach: 0.37, h: 0.92, w: 0.88, grade: 3, rib: 0, up: true },
]

function fern(): Layer[] {
  const blades: Tri[][] = [[], [], [], []]
  const ribs: Tri[][] = [[], []]
  for (const f of FERNS) {
    const prof = f.up ? UPRIGHT : ARCH
    const dx = Math.cos(f.a), dz = Math.sin(f.a)
    const side: V3 = [-dz, 0, dx]
    const c: V3[] = FERN_S.map((s, i): V3 => [dx * f.reach * s, f.h * prof[i]!, dz * f.reach * s])
    const ws = FERN_W.map((w) => w * f.w)
    blades[f.grade]!.push(...strip(c, side, ws, true))
    ribs[f.rib]!.push(...strip(c, side, ws.map(() => 0.022), false, 0.012))
  }
  const out: Layer[] = []
  for (let i = 0; i < 4; i++) out.push(layer(blades[i]!, FERN_COLS[i]!, LEAF, true))
  for (let i = 0; i < 2; i++) out.push(layer(ribs[i]!, RIB_COLS[i]!, RIB, false))
  return out
}

function fernDraft(): Layer[] {
  const blades: Tri[][] = [[], [], [], []]
  const ribs: Tri[] = []
  const picks: readonly Frond[] = [FERNS[0]!, FERNS[1]!, FERNS[2]!, FERNS[3]!, FERNS[4]!, FERNS[5]!, FERNS[9]!]
  for (const f of picks) {
    const dx = Math.cos(f.a), dz = Math.sin(f.a)
    const side: V3 = [-dz, 0, dx]
    const base: V3 = [dx * f.reach * 0.04, 0, dz * f.reach * 0.04]
    const midY = f.h * (f.up ? 0.96 : 0.84)
    const tip: V3 = [dx * f.reach, f.h * (f.up ? 0.86 : 0.34), dz * f.reach]
    const left: V3 = [dx * f.reach * 0.52 + side[0] * 0.15, midY, dz * f.reach * 0.52 + side[2] * 0.15]
    const right: V3 = [dx * f.reach * 0.52 - side[0] * 0.15, midY, dz * f.reach * 0.52 - side[2] * 0.15]
    blades[f.grade]!.push([base, left, tip], [base, tip, right])
    const rl: V3 = [base[0] + side[0] * 0.014, 0.006, base[2] + side[2] * 0.014]
    const rr: V3 = [base[0] - side[0] * 0.014, 0.006, base[2] - side[2] * 0.014]
    ribs.push(upTri(rl, rr, [tip[0], tip[1] + 0.012, tip[2]]))
  }
  const out: Layer[] = []
  for (let i = 0; i < 4; i++) out.push(layer(blades[i]!, FERN_COLS[i]!, LEAF, true))
  out.push(layer(ribs, RIB_COLS[1], RIB, false))
  return out
}

// ----- 1: ivory trillium clump -----
interface TrilliumSpec {
  readonly x: number; readonly z: number; readonly h: number; readonly lx: number; readonly lz: number; readonly a: number
  readonly leafL: number; readonly leafW: number; readonly petalL: number; readonly petalW: number
  readonly leafTone: 0 | 1; readonly petalTone: 0 | 1
}
const TRILLIUMS: readonly TrilliumSpec[] = [
  { x: 0.02, z: -0.04, h: 0.62, lx: 0.03, lz: 0.02, a: 0.25, leafL: 0.31, leafW: 1.04, petalL: 0.19, petalW: 1.06, leafTone: 1, petalTone: 0 },
  { x: -0.31, z: 0.12, h: 0.55, lx: -0.10, lz: 0.05, a: 1.25, leafL: 0.30, leafW: 0.98, petalL: 0.18, petalW: 1.0, leafTone: 0, petalTone: 1 },
  { x: 0.29, z: 0.23, h: 0.51, lx: 0.08, lz: 0.06, a: 2.15, leafL: 0.29, leafW: 1.0, petalL: 0.17, petalW: 0.96, leafTone: 1, petalTone: 1 },
  { x: 0.33, z: -0.19, h: 0.48, lx: 0.07, lz: -0.05, a: 3.85, leafL: 0.27, leafW: 0.95, petalL: 0.16, petalW: 0.92, leafTone: 0, petalTone: 0 },
  { x: -0.19, z: 0.31, h: 0.58, lx: -0.04, lz: 0.08, a: 4.5, leafL: 0.29, leafW: 1.02, petalL: 0.18, petalW: 1.02, leafTone: 1, petalTone: 0 },
  { x: -0.30, z: -0.27, h: 0.47, lx: -0.08, lz: -0.06, a: 5.3, leafL: 0.28, leafW: 0.96, petalL: 0.16, petalW: 0.94, leafTone: 0, petalTone: 1 },
  { x: 0.04, z: 0.34, h: 0.44, lx: 0.01, lz: 0.05, a: 0.9, leafL: 0.26, leafW: 0.9, petalL: 0.15, petalW: 0.9, leafTone: 1, petalTone: 1 },
]

function trillium(): Layer[] {
  const leafA: Tri[] = [], leafB: Tri[] = [], petalA: Tri[] = [], petalB: Tri[] = []
  const stems: Tri[] = [], centers: Tri[] = []
  for (const f of TRILLIUMS) {
    const root: V3 = [f.x, 0, f.z], mid: V3 = [f.x + f.lx * 0.35, f.h * 0.52, f.z + f.lz * 0.35]
    const top: V3 = [f.x + f.lx, f.h, f.z + f.lz]
    stems.push(...tubeTris([root, mid, top], [0.017, 0.013, 0.010], 3))
    for (let k = 0; k < 3; k++) {
      const a = f.a + (k * TAU) / 3, dx = Math.cos(a), dz = Math.sin(a)
      const side: V3 = [-dz, 0, dx], L = f.leafL
      const c: V3[] = [
        top,
        [top[0] + dx * L * 0.45, top[1] + 0.032, top[2] + dz * L * 0.45],
        [top[0] + dx * L, top[1] - 0.012, top[2] + dz * L],
      ]
      const tris = strip(c, side, [0.024 * f.leafW, 0.168 * f.leafW, 0], true)
      if (f.leafTone === 0) leafA.push(...tris)
      else leafB.push(...tris)
    }
    for (let k = 0; k < 3; k++) {
      const a = f.a + Math.PI / 3 + (k * TAU) / 3, dx = Math.cos(a), dz = Math.sin(a)
      const side: V3 = [-dz, 0, dx], L = f.petalL, hw = 0.046 * f.petalW
      const base: V3 = [top[0], top[1] + 0.018, top[2]]
      const mx = top[0] + dx * L * 0.55, my = top[1] + 0.085, mz = top[2] + dz * L * 0.55
      const left: V3 = [mx + side[0] * hw, my, mz + side[2] * hw]
      const right: V3 = [mx - side[0] * hw, my, mz - side[2] * hw]
      const tip: V3 = [top[0] + dx * L, top[1] + 0.045, top[2] + dz * L]
      const tris: Tri[] = [[base, left, tip], [base, tip, right]]
      if (f.petalTone === 0) petalA.push(...tris)
      else petalB.push(...tris)
    }
    const cy = top[1] + 0.062, cr = 0.032
    const c0: V3 = [top[0] + cr, cy, top[2]], c1: V3 = [top[0], cy, top[2] + cr]
    const c2: V3 = [top[0] - cr, cy, top[2]], c3: V3 = [top[0], cy, top[2] - cr]
    centers.push([c0, c1, c2], [c0, c2, c3])
  }
  return [
    layer(stems, 0x66583a, STEM, false),
    layer(leafA, 0x245a3e, WAX, true),
    layer(leafB, 0x31714b, WAX, true),
    layer(petalA, 0xf8f2df, PETAL, true),
    layer(petalB, 0xf1e4c2, PETAL, true),
    layer(centers, 0xe3b447, PETAL, true),
  ]
}

function trilliumDraft(): Layer[] {
  const stems: Tri[] = [], leafA: Tri[] = [], leafB: Tri[] = [], petals: Tri[] = []
  const open: readonly { root: V3; top: V3; a: number; leafL: number; petalL: number }[] = [
    { root: [-0.30, 0, 0.30], top: [-0.32, 0.56, 0.34], a: 1.25, leafL: 0.33, petalL: 0.17 },
    { root: [0.28, 0, 0.14], top: [0.30, 0.51, 0.18], a: 2.2, leafL: 0.30, petalL: 0.16 },
  ]
  const budRoot: V3 = [0, 0, -0.42], budTop: V3 = [0, 0.41, -0.40]
  for (const f of [...open.map((o) => ({ root: o.root, top: o.top })), { root: budRoot, top: budTop }]) {
    const dx = f.top[0] - f.root[0], dz = f.top[2] - f.root[2], l = Math.hypot(dx, dz) || 1
    const sx = -dz / l, sz = dx / l
    const bl: V3 = [f.root[0] + sx * 0.018, 0, f.root[2] + sz * 0.018]
    const br: V3 = [f.root[0] - sx * 0.018, 0, f.root[2] - sz * 0.018]
    stems.push([bl, br, f.top])
  }
  open.forEach((f, i) => {
    for (let k = 0; k < 3; k++) {
      const a = f.a + (k * TAU) / 3, lx = Math.cos(a), lz = Math.sin(a)
      const baseL: V3 = [f.top[0] + -lz * 0.012, f.top[1] - 0.004, f.top[2] + lx * 0.012]
      const baseR: V3 = [f.top[0] - -lz * 0.012, f.top[1] - 0.004, f.top[2] - lx * 0.012]
      const tip: V3 = [f.top[0] + lx * f.leafL, f.top[1] - 0.012, f.top[2] + lz * f.leafL]
      const tri: Tri = [baseL, baseR, tip]
      if (i === 0) leafA.push(tri)
      else leafB.push(tri)
    }
    for (let k = 0; k < 3; k++) {
      const a = f.a + Math.PI / 3 + (k * TAU) / 3, lx = Math.cos(a), lz = Math.sin(a)
      const baseL: V3 = [f.top[0] + -lz * 0.012, f.top[1] + 0.012, f.top[2] + lx * 0.012]
      const baseR: V3 = [f.top[0] - -lz * 0.012, f.top[1] + 0.012, f.top[2] - lx * 0.012]
      const tip: V3 = [f.top[0] + lx * f.petalL, f.top[1] + 0.08, f.top[2] + lz * f.petalL]
      petals.push([baseL, baseR, tip])
    }
  })
  const b0: V3 = [budTop[0], budTop[1], budTop[2]]
  const bl: V3 = [budTop[0] + 0.05, budTop[1] + 0.045, budTop[2]]
  const br: V3 = [budTop[0] - 0.05, budTop[1] + 0.045, budTop[2]]
  const bt: V3 = [budTop[0], budTop[1] + 0.095, budTop[2]]
  petals.push([b0, bl, bt], [b0, bt, br])
  return [
    layer(stems, 0x66583a, STEM, true),
    layer(leafA, 0x245a3e, WAX, true),
    layer(leafB, 0x31714b, WAX, true),
    layer(petals, 0xf8f2df, PETAL, true),
  ]
}

// ----- 2: raspberry cane -----
interface Cane { readonly pts: readonly V3[]; readonly radii: readonly number[]; readonly tone: 0 | 1 }
const CANES: readonly Cane[] = [
  { pts: [[-0.04, 0, 0.03], [-0.05, 0.34, 0.01], [0.02, 0.66, -0.03], [0.24, 0.87, 0.02], [0.46, 0.93, 0.10]], radii: [0.026, 0.022, 0.019, 0.016, 0.012], tone: 0 },
  { pts: [[0.04, 0, -0.03], [0.02, 0.30, 0.02], [-0.18, 0.56, 0.10], [-0.41, 0.68, 0.18]], radii: [0.022, 0.018, 0.015, 0.011], tone: 1 },
  { pts: [[0, 0, 0], [0.09, 0.25, -0.22], [0.20, 0.47, -0.46]], radii: [0.020, 0.016, 0.011], tone: 1 },
]
interface Cluster { readonly at: V3; readonly a: number; readonly pitch: number; readonly len: number; readonly tone: 0 | 1 | 2 }
const CLUSTERS: readonly Cluster[] = [
  { at: [0.02, 0.66, -0.03], a: 0.15, pitch: 0.22, len: 0.32, tone: 1 },
  { at: [0.24, 0.87, 0.02], a: -0.35, pitch: 0.18, len: 0.25, tone: 2 },
  { at: [0.46, 0.93, 0.10], a: 1.32, pitch: -0.05, len: 0.28, tone: 0 },
  { at: [-0.18, 0.56, 0.10], a: 3.30, pitch: 0.12, len: 0.30, tone: 0 },
  { at: [-0.41, 0.68, 0.18], a: 2.58, pitch: 0.08, len: 0.29, tone: 1 },
  { at: [0.20, 0.47, -0.46], a: 4.45, pitch: 0.22, len: 0.29, tone: 2 },
]
const RAZ_S = [0, 0.26, 0.5, 0.74, 1] as const
const RAZ_W = [0.06, 0.39, 0.17, 0.30, 0] as const
const RAZ_COLS = [0x2a5732, 0x3f7c3b, 0x66a14a] as const
interface Berry { readonly at: V3; readonly r: number; readonly tone: 0 | 1 }
const BERRIES: readonly Berry[] = [
  { at: [0.05, 0.62, 0.02], r: 0.056, tone: 0 },
  { at: [0.28, 0.82, 0.00], r: 0.052, tone: 1 },
  { at: [-0.21, 0.52, 0.12], r: 0.050, tone: 0 },
  { at: [-0.41, 0.65, 0.21], r: 0.048, tone: 1 },
]
const BERRY_COLS = [0xd6342a, 0xe24a32] as const

function raspberry(): Layer[] {
  const stemsR: Tri[] = [], stemsO: Tri[] = []
  for (const c of CANES) {
    if (c.tone === 0) stemsR.push(...tubeTris(c.pts, c.radii, 4))
    else stemsO.push(...tubeTris(c.pts, c.radii, 4))
  }
  const leaves: Tri[][] = [[], [], []]
  for (const cl of CLUSTERS) {
    const defs: readonly { az: number; pitch: number; len: number }[] = [
      { az: cl.a, pitch: cl.pitch, len: cl.len },
      { az: cl.a + 0.82, pitch: cl.pitch * 0.5, len: cl.len * 0.82 },
      { az: cl.a - 0.82, pitch: cl.pitch * 0.5, len: cl.len * 0.82 },
    ]
    for (const d of defs) {
      const cp = Math.cos(d.pitch), sp = Math.sin(d.pitch)
      const dir: V3 = [Math.cos(d.az) * cp, sp, Math.sin(d.az) * cp]
      const side: V3 = [-Math.sin(d.az), 0, Math.cos(d.az)]
      const c: V3[] = RAZ_S.map((s): V3 => [
        cl.at[0] + dir[0] * d.len * s,
        cl.at[1] + dir[1] * d.len * s,
        cl.at[2] + dir[2] * d.len * s,
      ])
      const ws = RAZ_W.map((w) => w * d.len)
      leaves[cl.tone]!.push(...strip(c, side, ws, true))
    }
  }
  const berriesR: Tri[] = [], berriesB: Tri[] = []
  for (const b of BERRIES) {
    if (b.tone === 0) berriesR.push(...octaTris(b.at, b.r))
    else berriesB.push(...octaTris(b.at, b.r))
  }
  return [
    layer(stemsR, 0x7b4630, STEM, false),
    layer(stemsO, 0x625f37, STEM, false),
    layer(leaves[0]!, RAZ_COLS[0], LEAF, true),
    layer(leaves[1]!, RAZ_COLS[1], LEAF, true),
    layer(leaves[2]!, RAZ_COLS[2], LEAF, true),
    layer(berriesR, BERRY_COLS[0], BERRY, false),
    layer(berriesB, BERRY_COLS[1], BERRY, false),
  ]
}

function kite(at: V3, a: number, L: number, hw: number, rise: number): Tri[] {
  const dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx
  const base: V3 = [at[0], at[1], at[2]]
  const mx = at[0] + dx * L * 0.52, mz = at[2] + dz * L * 0.52, my = at[1] + rise * 0.55
  const left: V3 = [mx + sx * hw, my, mz + sz * hw]
  const right: V3 = [mx - sx * hw, my, mz - sz * hw]
  const tip: V3 = [at[0] + dx * L, at[1] + rise, at[2] + dz * L]
  return [[base, left, tip], [base, tip, right]]
}

function berryDiamond(at: V3, r: number, a: number): Tri[] {
  const sx = -Math.sin(a), sz = Math.cos(a)
  const top: V3 = [at[0], at[1] + r * 1.12, at[2]]
  const bottom: V3 = [at[0], at[1] - r * 1.12, at[2]]
  const left: V3 = [at[0] + sx * r, at[1], at[2] + sz * r]
  const right: V3 = [at[0] - sx * r, at[1], at[2] - sz * r]
  return [[top, left, bottom], [top, bottom, right]]
}

function raspberryDraft(): Layer[] {
  const p0: V3 = [0, 0, 0], p1: V3 = [0.09, 0.52, 0.08], p2: V3 = [0.42, 0.92, 0.40]
  const md = Math.hypot(p2[0], p2[2]), mside: V3 = [-p2[2] / md, 0, p2[0] / md]
  const stemsR = strip([p0, p1, p2], mside, [0.05, 0.036, 0.022], true)
  const l1: V3 = [-0.36, 0.68, -0.40], ld = Math.hypot(l1[0] - p0[0], l1[2] - p0[2])
  const lside: V3 = [-(l1[2] - p0[2]) / ld, 0, (l1[0] - p0[0]) / ld]
  const stemsO = strip([p0, l1], lside, [0.045, 0.02], true)
  const leafMid = kite(p2, 0.85, 0.30, 0.115, 0.04)
  const leafDark = kite(l1, Math.PI + 0.85, 0.29, 0.11, 0.045)
  const leafBright = kite(p1, 2.35, 0.24, 0.09, 0.035)
  const berries = [...berryDiamond([0.32, 0.76, 0.32], 0.06, 0.85), ...berryDiamond([-0.27, 0.43, -0.30], 0.055, 3.99)]
  return [
    layer(stemsR, 0x7b4630, STEM, true),
    layer(stemsO, 0x625f37, STEM, true),
    layer(leafDark, RAZ_COLS[0], LEAF, true),
    layer(leafMid, RAZ_COLS[1], LEAF, true),
    layer(leafBright, RAZ_COLS[2], LEAF, true),
    layer(berries, BERRY_COLS[0], BERRY, true),
  ]
}

// ----- dispatch -----
const cache = new Map<string, readonly Layer[]>()

function makeLayers(kind: number, draft: boolean): readonly Layer[] {
  const key = `${kind}:${draft ? 1 : 0}`
  let found = cache.get(key)
  if (!found) {
    if (kind === 0) found = draft ? fernDraft() : fern()
    else if (kind === 1) found = draft ? trilliumDraft() : trillium()
    else found = draft ? raspberryDraft() : raspberry()
    cache.set(key, found)
  }
  return found
}

/**
 * Add a low-poly Pacific Northwest woodland clump at the batch origin (x = z = 0, ground y = 0).
 * Style 0 is an arching western sword fern, 1 an ivory trillium clump, 2 a fruiting raspberry cane.
 */
export function bracken(b: Batch, draft: boolean, style: number): void {
  const kind = Number.isFinite(style) ? ((Math.trunc(style) % 3) + 3) % 3 : 0
  for (const part of makeLayers(kind, draft)) b.put(part.geo, part.color, part.look)
}
