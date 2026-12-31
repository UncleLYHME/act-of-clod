import * as THREE from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

type V3 = readonly [number, number, number]

/** Indexed low-poly geometry with normals computed from its faces. */
function geometry(positions: readonly number[], indices: readonly number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from(positions), 3))
  g.setIndex(Array.from(indices))
  g.computeVertexNormals()
  return g
}

/** The same skin with every face repeated in reverse, so a leaf reads from both sides. */
function twoSided(positions: readonly number[], indices: readonly number[]): THREE.BufferGeometry {
  const v = Array.from(positions), n = positions.length / 3
  for (let i = 0; i < positions.length; i++) v.push(positions[i] ?? 0)
  const f = Array.from(indices)
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] ?? 0, b = indices[i + 1] ?? 0, c = indices[i + 2] ?? 0
    f.push(a + n, c + n, b + n)
  }
  return geometry(v, f)
}

// Grass blades grow along +Y and arch towards +Z.
const FOLDED_BLADE = twoSided([
  0, 0, 0, -0.032, 0, -0.012, 0.032, 0, -0.012,
  0, 0.52, 0.12, -0.066, 0.47, 0.075, 0.066, 0.47, 0.075,
  0, 1, 0.32,
], [0, 3, 4, 0, 4, 1, 3, 6, 4, 0, 2, 5, 0, 5, 3, 3, 5, 6])

const THIN_BLADE = twoSided([
  -0.018, 0, 0, 0.018, 0, 0, -0.042, 0.48, 0.065,
  0.042, 0.48, 0.065, 0, 1, 0.25,
], [0, 1, 3, 0, 3, 2, 2, 3, 4])

// A single oat spikelet hangs from its root, folded down the middle.
const OAT = twoSided([
  0, 0, 0, -0.17, -0.42, 0.05, 0, -1, 0, 0.17, -0.42, 0.05,
], [0, 1, 2, 0, 2, 3])

const PRISM = geometry([
  0, -0.5, 1, 0.866, -0.5, -0.5, -0.866, -0.5, -0.5,
  0, 0.5, 1, 0.866, 0.5, -0.5, -0.866, 0.5, -0.5,
], [0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4, 2, 0, 3, 2, 3, 5])

// Leaves grow along +Z with a small natural rise.
const DANDELION_LEAF = twoSided([
  0, 0, 0, -0.4, 0.1, 0.34, -0.1, 0.15, 0.48, 0, 0.06, 1, 0.1, 0.15, 0.48, 0.4, 0.1, 0.34,
], [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5])

const BROAD_LEAF = twoSided([
  0, 0, 0, -0.34, 0.05, 0.32, 0.34, 0.05, 0.32,
  -0.44, 0.06, 0.66, 0.44, 0.06, 0.66, 0, 0.015, 1,
], [0, 1, 2, 1, 3, 4, 1, 4, 2, 3, 5, 4])

const SMALL_LEAF = twoSided([
  0, 0, 0, -0.28, 0.05, 0.46, 0, 0.01, 1, 0.28, 0.05, 0.46,
], [0, 1, 2, 0, 2, 3])

const VIOLET = twoSided([
  0, 0, 0,
  0, 1, 0.06, -0.951, 0.309, 0.06, -0.588, -0.809, 0.06, 0.588, -0.809, 0.06, 0.951, 0.309, 0.06,
], [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 1])

const BUTTON = geometry([
  0, 1, 0, 0, -1, 0, 1, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, -1,
], [0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 2, 5, 1, 2, 3, 1, 3, 4, 1, 4, 5, 1, 5, 2])

/** Thin, open triangular stem between two points. */
function rod(b: Batch, a: V3, c: V3, r: number, color: number): void {
  // Keep the tilted foot of the prism above ground even when rooted at y = 0.
  const ay = Math.max(a[1], 0.0045)
  const dx = c[0] - a[0], dy = c[1] - ay, dz = c[2] - a[2]
  const len = Math.hypot(dx, dy, dz)
  if (len < 1e-4) return
  b.put(PRISM, color, LOOK.matte, (a[0] + c[0]) / 2, (ay + c[1]) / 2, (a[2] + c[2]) / 2, {
    s: [r, len, r],
    rx: Math.atan2(dz, dy),
    rz: -Math.asin(Math.max(-1, Math.min(1, dx / len))),
  })
}

/** A leaf laid from a tuft, turned around Y then lifted by its own length. */
function leafAt(b: Batch, geo: THREE.BufferGeometry, color: number, x: number, z: number, angle: number, length: number, lift: number): void {
  b.at(x, 0, z, angle, () => {
    b.put(geo, color, LOOK.matte, 0, 0, 0, { rx: -lift, s: length })
  })
}

// 0 — Wild oats: five tufts of arching fine blades under three leaning seed stalks.
const OAT_COLORS = {
  deep: 0x42602d, mid: 0x5f8038, sage: 0x78924a, light: 0x91a85a,
  stem: 0x6f7d3f, dry: 0xa79b55, oat: 0xd9b86b, pale: 0xe6ca82, bran: 0xbf9a55,
} as const

const OAT_FOLDED: readonly (readonly [number, number, number, number, number])[] = [
  // [x, z, angle, length, width], then colour picked below
  [-0.54, 0.05, 2.55, 0.17, 1.0], [-0.54, 0.05, -1.9, 0.20, 0.85],
  [-0.27, -0.05, 2.9, 0.25, 1.0], [-0.27, -0.05, -2.4, 0.285, 1.05],
  [0.02, 0.06, 1.15, 0.225, 1.0], [0.02, 0.06, -1.5, 0.195, 0.88],
  [0.30, -0.04, 2.35, 0.26, 1.0], [0.30, -0.04, -2.75, 0.21, 0.9],
  [0.52, 0.05, 1.55, 0.14, 0.9],
]
const OAT_FOLDED_COLORS = [OAT_COLORS.mid, OAT_COLORS.sage, OAT_COLORS.deep, OAT_COLORS.mid,
  OAT_COLORS.light, OAT_COLORS.deep, OAT_COLORS.sage, OAT_COLORS.mid, OAT_COLORS.light] as const

const OAT_THIN: readonly (readonly [number, number, number, number])[] = [
  [-0.54, 0.05, 1.3, 0.125], [-0.27, -0.05, 1.9, 0.16], [-0.27, -0.05, -2.95, 0.13],
  [0.02, 0.06, 0.15, 0.13], [0.30, -0.04, 1.7, 0.15], [0.30, -0.04, -1.05, 0.12],
  [0.52, 0.05, 2.3, 0.135],
]
const OAT_THIN_COLORS = [0x91a85a, 0x89a052, 0x728f46, 0x9aae5f, 0x91a85a, 0x7b9750, 0x91a85a] as const

// [x, y, z, rz, rx, length, colour]
const OAT_GLUMES: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [-0.34, 0.33, -0.02, -0.35, 0.12, 0.052, OAT_COLORS.pale],
  [-0.335, 0.31, 0.002, 0.58, -0.22, 0.048, OAT_COLORS.oat],
  [-0.322, 0.285, -0.028, -0.72, 0.18, 0.044, OAT_COLORS.bran],
  [0.38, 0.285, 0, 0.38, 0.15, 0.050, OAT_COLORS.pale],
  [0.362, 0.262, -0.012, -0.5, -0.18, 0.046, OAT_COLORS.oat],
  [0.348, 0.238, 0.018, 0.78, 0.1, 0.042, OAT_COLORS.bran],
  [-0.59, 0.205, 0.02, -0.4, 0.12, 0.045, OAT_COLORS.oat],
  [-0.578, 0.182, -0.008, 0.46, -0.15, 0.040, OAT_COLORS.bran],
]

function wildOats(b: Batch): void {
  OAT_FOLDED.forEach(([x, z, angle, len, wide], i) => {
    b.put(FOLDED_BLADE, OAT_FOLDED_COLORS[i] ?? OAT_COLORS.mid, LOOK.matte, x, 0, z, { ry: angle, s: [len * wide, len, len] })
  })
  OAT_THIN.forEach(([x, z, angle, len], i) => {
    b.put(THIN_BLADE, OAT_THIN_COLORS[i] ?? OAT_COLORS.sage, LOOK.matte, x, 0, z, { ry: angle, s: [len, len, len] })
  })
  const stalk = (a: V3, m: V3, c: V3): void => {
    rod(b, a, m, 0.0055, OAT_COLORS.stem)
    rod(b, m, c, 0.0042, OAT_COLORS.dry)
  }
  stalk([-0.54, 0, 0.05], [-0.57, 0.115, 0.04], [-0.59, 0.205, 0.02])
  stalk([-0.27, 0, -0.05], [-0.31, 0.2, -0.03], [-0.34, 0.33, -0.02])
  stalk([0.30, 0, -0.04], [0.34, 0.17, -0.02], [0.38, 0.285, 0])
  for (const [x, y, z, rz, rx, len, color] of OAT_GLUMES) {
    b.put(OAT, color, LOOK.matte, x, y, z, { rz, rx, s: len })
  }
}

// 1 — Dandelions: four flat green rosettes, yellow buttons and one spent white globe.
const DANDELION_COLORS = {
  deep: 0x33582a, mid: 0x426e2f, leaf: 0x477533, light: 0x5c873c,
  stem: 0x4b7536, stemLight: 0x5c873c, yellow: 0xffd13d, gold: 0xf4bf2a,
  globe: 0xf7f3e3,
} as const

// [x, z, angle, length, lift, colour]
const DANDELION_LEAVES: readonly (readonly [number, number, number, number, number, number])[] = [
  [-0.46, 0.01, 0.45, 0.135, 0.22, DANDELION_COLORS.deep],
  [-0.46, 0.01, 2.55, 0.145, 0.28, DANDELION_COLORS.leaf],
  [-0.46, 0.01, -2.2, 0.130, 0.18, DANDELION_COLORS.mid],
  [-0.46, 0.01, -0.75, 0.125, 0.30, DANDELION_COLORS.light],
  [-0.17, -0.02, 0.15, 0.135, 0.20, DANDELION_COLORS.deep],
  [-0.17, -0.02, 1.35, 0.145, 0.26, DANDELION_COLORS.leaf],
  [-0.17, -0.02, -1.25, 0.130, 0.30, DANDELION_COLORS.light],
  [-0.17, -0.02, -2.75, 0.135, 0.22, DANDELION_COLORS.mid],
  [0.14, 0.015, -0.35, 0.120, 0.24, DANDELION_COLORS.leaf],
  [0.14, 0.015, 1.0, 0.14, 0.28, DANDELION_COLORS.light],
  [0.14, 0.015, 2.5, 0.135, 0.20, DANDELION_COLORS.mid],
  [0.14, 0.015, -1.75, 0.13, 0.28, DANDELION_COLORS.leaf],
  [0.42, -0.015, 0.25, 0.125, 0.24, DANDELION_COLORS.mid],
  [0.42, -0.015, 1.15, 0.13, 0.30, DANDELION_COLORS.deep],
  [0.42, -0.015, 2.35, 0.14, 0.18, DANDELION_COLORS.light],
  [0.42, -0.015, -1.4, 0.135, 0.26, DANDELION_COLORS.leaf],
]

// [root x, z, head x, y, z, size, colour]
const DANDELION_HEADS: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [-0.46, 0.01, -0.49, 0.105, -0.005, 0.018, DANDELION_COLORS.yellow],
  [-0.17, -0.02, -0.19, 0.125, 0.0, 0.018, DANDELION_COLORS.gold],
  [-0.17, -0.02, -0.105, 0.145, 0.015, 0.016, DANDELION_COLORS.yellow],
  [0.14, 0.015, 0.17, 0.11, 0.0, 0.018, DANDELION_COLORS.yellow],
]

function dandelions(b: Batch): void {
  for (const [x, z, angle, len, lift, color] of DANDELION_LEAVES) {
    leafAt(b, DANDELION_LEAF, color, x, z, angle, len, lift)
  }
  for (const [rx, rz, hx, hy, hz, size, color] of DANDELION_HEADS) {
    rod(b, [rx, 0, rz], [hx, hy - 0.006, hz], 0.0042, DANDELION_COLORS.stem)
    b.put(BUTTON, color, LOOK.matte, hx, hy, hz, { s: [size, size * 0.62, size], ry: hx * 17 })
  }
  // The spent rosette carries one tall, small white seed globe.
  rod(b, [0.42, 0, -0.015], [0.405, 0.165, -0.005], 0.0042, DANDELION_COLORS.stem)
  rod(b, [0.405, 0.165, -0.005], [0.385, 0.29, 0], 0.0032, DANDELION_COLORS.stemLight)
  b.gem(0.023, 0, 0.385, 0.305, 0, DANDELION_COLORS.globe, LOOK.matte)
}

// 2 — Sprawl: low blue-green leaves creeping along the crack, dotted with violet stars.
const SPRAWL_COLORS = {
  deep: 0x2c5c58, shade: 0x356f66, mid: 0x468577, light: 0x62a08f,
  pale: 0x7db7a3, stem: 0x3f735c,
  violetDeep: 0x6a4bb8, violet: 0x7b5ac8, violetLight: 0x8f6ed6,
} as const

// [x, z, angle, length, lift, colour, geometry]
const SPRAWL_BROAD: readonly (readonly [number, number, number, number, number, number])[] = [
  [-0.51, 0.03, -1.85, 0.11, 0.10, SPRAWL_COLORS.shade],
  [-0.51, 0.03, 0.85, 0.125, 0.30, SPRAWL_COLORS.light],
  [-0.21, -0.04, 1.25, 0.15, 0.22, SPRAWL_COLORS.mid],
  [-0.21, -0.04, -1.45, 0.135, 0.34, SPRAWL_COLORS.pale],
  [-0.21, -0.04, -0.55, 0.11, 0.42, SPRAWL_COLORS.deep],
  [0.07, 0.045, 1.7, 0.13, 0.18, SPRAWL_COLORS.light],
  [0.07, 0.045, -1.2, 0.125, 0.36, SPRAWL_COLORS.mid],
  [0.07, 0.045, 0.22, 0.10, 0.25, SPRAWL_COLORS.shade],
  [0.32, -0.04, 1.2, 0.145, 0.26, SPRAWL_COLORS.shade],
  [0.32, -0.04, -1.65, 0.14, 0.20, SPRAWL_COLORS.deep],
  [0.54, 0.035, 1.85, 0.085, 0.12, SPRAWL_COLORS.mid],
  [0.54, 0.035, -1.05, 0.135, 0.32, SPRAWL_COLORS.pale],
]

const SPRAWL_SMALL: readonly (readonly [number, number, number, number, number, number])[] = [
  [-0.51, 0.03, 2.5, 0.075, 0.25, SPRAWL_COLORS.mid],
  [-0.21, -0.04, 0.2, 0.09, 0.40, SPRAWL_COLORS.pale],
  [-0.21, -0.04, -2.6, 0.08, 0.10, SPRAWL_COLORS.shade],
  [0.07, 0.045, -0.5, 0.085, 0.50, SPRAWL_COLORS.light],
  [0.32, -0.04, 0.75, 0.09, 0.30, SPRAWL_COLORS.pale],
  [0.32, -0.04, -2.2, 0.08, 0.15, SPRAWL_COLORS.mid],
  [0.54, 0.035, 0.1, 0.07, 0.35, SPRAWL_COLORS.pale],
]

// [root x, z, flower x, y, z, size, colour, turn]
const SPRAWL_FLOWERS: readonly (readonly [number, number, number, number, number, number, number, number])[] = [
  [-0.51, 0.03, -0.44, 0.105, 0.005, 0.021, SPRAWL_COLORS.violetDeep, 0.2],
  [-0.21, -0.04, -0.26, 0.145, -0.015, 0.022, SPRAWL_COLORS.violet, -0.3],
  [-0.21, -0.04, -0.135, 0.09, 0.02, 0.018, SPRAWL_COLORS.violetLight, 0.5],
  [0.07, 0.045, 0.105, 0.17, 0.01, 0.024, SPRAWL_COLORS.violetDeep, -0.15],
  [0.32, -0.04, 0.27, 0.11, -0.02, 0.020, SPRAWL_COLORS.violetLight, 0.35],
  [0.54, 0.035, 0.505, 0.135, 0.005, 0.019, SPRAWL_COLORS.violet, -0.4],
]

function sprawl(b: Batch): void {
  for (const [x, z, angle, len, lift, color] of SPRAWL_BROAD) {
    leafAt(b, BROAD_LEAF, color, x, z, angle, len, lift)
  }
  for (const [x, z, angle, len, lift, color] of SPRAWL_SMALL) {
    leafAt(b, SMALL_LEAF, color, x, z, angle, len, lift)
  }
  for (const [rx, rz, fx, fy, fz, size, color, turn] of SPRAWL_FLOWERS) {
    rod(b, [rx, 0, rz], [fx, fy - 0.012, fz], 0.0034, SPRAWL_COLORS.stem)
    b.put(VIOLET, color, LOOK.matte, fx, fy, fz, { rx: -0.55, ry: turn, s: size })
  }
}

/**
 * Add a crack-side weed patch at the origin, growing along X (within ±0.63 m)
 * and facing +Z. Heights range from 0.07 to 0.34 m. At a distance only
 * a single blade remains. `style`: 0 wild oats,
 * 1 dandelion rosettes with one seed globe, 2 sprawling blue-green leaves
 * and violet flowers.
 */
export function weeds(b: Batch, draft: boolean, style: number): void {
  if (draft) {
    b.put(THIN_BLADE, 0x557947, LOOK.matte, .02, 0, 0, { s: [6.2, .145, .2] })
    return
  }
  if (style === 0) wildOats(b)
  else if (style === 1) dandelions(b)
  else sprawl(b)
}
