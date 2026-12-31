import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const { PI, sin, cos, sqrt, atan2, hypot } = Math

const PAGES = 0xf1e6cf, PAGE_EDGE = 0xe4d6bb, PAPER = 0xf4ecd9, PAPER2 = 0xe9dec6
const INK = 0x22262e, GOLD = 0xd9aa4c, TEAL = 0x26767b, DEEP_TEAL = 0x164d54, ASH = 0xd7c3a0
const DARK_WOOD = [0x3a2118, 0x45291d, 0x3c241a, 0x483024] as const
const LIGHT_WOOD = [0xd2ad78, 0xd9b782, 0xcea873] as const
const COVERS = [0x8e3b32, 0xd8a13a, 0x2f5d62, 0xe6d9bd, 0x6a4a7a, 0x3f5a4a, 0xb9643f, 0x1f3550, 0xc97a6e] as const

const B = (b: Batch, w: number, h: number, d: number, x: number, y: number, z: number, c: number, look: Look = LOOK.matte, t?: Turn): void => {
  b.box(w, h, d, x, y, z, c, look, 0, t)
}

function sheet(b: Batch, x: number, y: number, z: number, w: number, d: number, c: number, ry = 0): number {
  const t = 0.003
  B(b, w, t, d, x, y + t / 2, z, c, LOOK.matte, { ry })
  return y + t
}

function closedBook(b: Batch, x: number, y: number, z: number, w: number, d: number, t: number, cover: number, ry: number, pages: boolean): number {
  B(b, w, t, d, x, y + t / 2, z, cover, LOOK.matte, { ry })
  if (pages) B(b, w * 0.9, t * 0.78, d + 0.004, x, y + t / 2, z, PAGE_EDGE, LOOK.matte, { ry })
  return y + t
}

function pile(b: Batch, draft: boolean, x: number, z: number, w: number, d: number, count: number, seed: number, base = 0.83): number {
  let y = base
  const n = draft ? Math.min(count, 2) : count
  for (let i = 0; i < n; i++) {
    const t = 0.032 + ((i * 5 + seed) % 4) * 0.008
    const cover = COVERS[(i + seed * 3) % COVERS.length]!
    const ry = sin(i * 2.3 + seed * 1.7) * 0.16
    const ww = w * (1 - ((i + seed) % 3) * 0.045), dd = d * (1 - ((i + 2 * seed) % 4) * 0.035)
    const bx = x + sin(i * 2.9 + seed) * 0.016, bz = z + cos(i * 2.1 + seed * 2) * 0.013
    y = closedBook(b, bx, y, bz, ww, dd, t, cover, ry, !draft)
    if (!draft && i === n - 1) {
      const off = dd * 0.16
      B(b, ww * 0.5, 0.003, dd * 0.24, bx + off * sin(ry), y + 0.0005, bz + off * cos(ry), [GOLD, 0xf3ead7, TEAL][seed % 3]!, LOOK.matte, { ry })
    }
  }
  return y
}

function sloped(b: Batch, x: number, cy: number, cz: number, a: number, ly: number, lz: number, w: number, h: number, t: number, c: number, look: Look = LOOK.matte): void {
  B(b, w, h, t, x, cy + ly * cos(a) - lz * sin(a), cz + ly * sin(a) + lz * cos(a), c, look, { rx: a })
}

/** Dark hardwood bookshop table, 2.36 x 1.18 m, top at 0.83 m, loaded with books. */
export function displayTable(b: Batch, draft: boolean): void {
  const sx = -0.76, sz = -0.08, tilt = -0.22, cy = 1.045, cz = sz - 0.015
  if (draft) {
    B(b, 2.36, 0.07, 1.18, 0, 0.795, 0, DARK_WOOD[0], LOOK.wood)
    for (const e of [-1, 1]) for (const f of [-1, 1]) B(b, 0.105, 0.77, 0.105, e * 1.04, 0.385, f * 0.47, DARK_WOOD[1], LOOK.wood)
    for (const f of [-1, 1]) B(b, 1.98, 0.14, 0.045, 0, 0.70, f * 0.475, DARK_WOOD[2], LOOK.wood)
    B(b, 2.0, 0.075, 0.07, 0, 0.23, 0, DARK_WOOD[0], LOOK.wood)
  } else {
    B(b, 2.32, 0.06, 1.14, 0, 0.785, 0, 0x2b1913, LOOK.wood)
    for (let i = 0; i < 4; i++) B(b, 2.36, 0.02, 0.286, 0, 0.82, -0.447 + i * 0.298, DARK_WOOD[i]!, LOOK.wood)
    for (const e of [-1, 1]) for (const f of [-1, 1]) {
      B(b, 0.14, 0.05, 0.14, e * 1.04, 0.025, f * 0.47, 0x563726, LOOK.wood)
      B(b, 0.105, 0.73, 0.105, e * 1.04, 0.40, f * 0.47, DARK_WOOD[(e + f + 5) % 4]!, LOOK.wood)
    }
    for (const f of [-1, 1]) B(b, 1.98, 0.14, 0.045, 0, 0.70, f * 0.475, DARK_WOOD[2], LOOK.wood)
    for (const e of [-1, 1]) B(b, 0.045, 0.14, 0.86, e * 1.045, 0.70, 0, DARK_WOOD[2], LOOK.wood)
    B(b, 2.04, 0.075, 0.07, 0, 0.23, 0, DARK_WOOD[0], LOOK.wood)
    for (const e of [-1, 1]) B(b, 0.075, 0.075, 0.86, e * 1.04, 0.23, 0, DARK_WOOD[0], LOOK.wood)
    for (const [x, z, w, d, ry] of [[-0.95, -0.4, 0.22, 0.07, 0.15], [0.92, 0.38, 0.18, 0.06, -0.22], [0.35, -0.48, 0.16, 0.05, 0.05]] as const) {
      B(b, w, 0.002, d, x, 0.8305, z, 0x72513a, LOOK.wood, { ry })
    }
  }

  // Face-out book on a small wooden stand.
  B(b, 0.42, 0.024, 0.24, sx, 0.842, sz + 0.015, 0x4a2d1f, LOOK.wood)
  if (!draft) B(b, 0.32, 0.045, 0.022, sx, 0.8765, sz + 0.095, 0x5a3824, LOOK.wood)
  sloped(b, sx, cy, cz, tilt, 0, -0.021, 0.32, 0.39, 0.018, 0x5a3824, LOOK.wood)
  if (!draft) sloped(b, sx, cy, cz, tilt, 0, -0.002, 0.262, 0.342, 0.018, PAGES, LOOK.matte)
  sloped(b, sx, cy, cz, tilt, 0, 0.013, 0.28, 0.36, 0.012, 0x1f4f5a, LOOK.matte)
  sloped(b, sx, cy, cz, tilt, 0.115, 0.020, 0.17, 0.045, 0.004, 0xf3ead7, LOOK.matte)
  if (!draft) {
    sloped(b, sx, cy, cz, tilt, 0.073, 0.020, 0.11, 0.010, 0.004, GOLD, LOOK.matte)
    sloped(b, sx, cy, cz, tilt, -0.070, 0.020, 0.20, 0.15, 0.004, 0xe8d7ae, LOOK.matte)
    sloped(b, sx, cy, cz, tilt, -0.118, 0.021, 0.18, 0.035, 0.004, 0x2f5d62, LOOK.matte)
    const sunY = cy + (-0.030) * cos(tilt) - 0.0235 * sin(tilt)
    const sunZ = cz + (-0.030) * sin(tilt) + 0.0235 * cos(tilt)
    b.cyl(0.034, 0.034, 0.004, sx, sunY, sunZ, GOLD, LOOK.paint, 8, { rx: PI / 2 + tilt })
  }

  pile(b, draft, -0.25, -0.24, 0.36, 0.27, 5, 0)
  pile(b, draft, 0.27, -0.28, 0.33, 0.24, 6, 1)
  pile(b, draft, 0.78, -0.16, 0.38, 0.28, 4, 2)
  pile(b, draft, -0.25, 0.22, 0.35, 0.25, 4, 3)
  pile(b, draft, 0.31, 0.20, 0.37, 0.26, 5, 4)
}

function arm(b: Batch, x: number, y0: number, z0: number, y1: number, z1: number, r: number, c: number, look: Look, seg: number): void {
  const dy = y1 - y0, dz = z1 - z0
  b.cyl(r, r, hypot(dy, dz), x, (y0 + y1) / 2, (z0 + z1) / 2, c, look, seg, { rx: atan2(dz, dy) })
}

function serviceLamp(b: Batch, draft: boolean, x: number, z: number): void {
  const baseSeg = draft ? 6 : 12, armSeg = draft ? 5 : 8, shadeSeg = draft ? 8 : 12
  b.cyl(0.095, 0.125, 0.03, x, 1.065, z, 0x30363e, LOOK.metal, baseSeg)
  if (!draft) b.cyl(0.045, 0.06, 0.022, x, 1.09, z, GOLD, LOOK.metal, 10)
  const ey = 1.455, ez = z - 0.085, hy = 1.40, hz = z + 0.16
  arm(b, x, 1.075, z, ey, ez, 0.018, 0x353b42, LOOK.metal, armSeg)
  arm(b, x, ey, ez, hy, hz, 0.015, 0x353b42, LOOK.metal, armSeg)
  if (!draft) {
    b.gem(0.036, 0, x, ey, ez, GOLD, LOOK.metal)
    b.gem(0.028, 0, x, hy, hz, GOLD, LOOK.metal)
  }
  const rs = -0.65, ay = cos(rs), az = sin(rs)
  const sy = hy - ay * 0.085, sz = hz - az * 0.085
  b.cyl(0.055, 0.15, 0.17, x, sy, sz, 0xf0c23a, LOOK.paint, shadeSeg, { rx: rs })
  if (!draft) b.cyl(0.157, 0.157, 0.026, x, sy - ay * 0.076, sz - az * 0.076, GOLD, LOOK.metal, shadeSeg, { rx: rs })
  b.gem(draft ? 0.032 : 0.04, 0, x, sy - ay * 0.105, sz - az * 0.105, 0xffefb0, LOOK.lamp)
}

function monitor(b: Batch, draft: boolean, x: number, z: number): void {
  B(b, 0.34, 0.024, 0.20, x, 1.062, z, INK, LOOK.paint)
  B(b, 0.07, 0.16, 0.055, x, 1.15, z - 0.02, 0x303640, LOOK.metal)
  B(b, 0.66, 0.39, 0.042, x, 1.42, z - 0.005, INK, LOOK.gloss)
  B(b, 0.60, 0.33, 0.006, x, 1.42, z + 0.0145, 0xa8d8d8, LOOK.glow)
  if (!draft) {
    B(b, 0.52, 0.03, 0.003, x, 1.558, z + 0.018, 0xf3ead7, LOOK.matte)
    B(b, 0.13, 0.24, 0.003, x - 0.205, 1.39, z + 0.018, TEAL, LOOK.matte)
    B(b, 0.30, 0.016, 0.003, x + 0.08, 1.49, z + 0.018, 0xf3ead7, LOOK.matte)
    B(b, 0.30, 0.014, 0.003, x + 0.08, 1.445, z + 0.018, 0xd6dedb, LOOK.matte)
    B(b, 0.19, 0.014, 0.003, x + 0.025, 1.40, z + 0.018, GOLD, LOOK.matte)
    B(b, 0.028, 0.010, 0.006, x, 1.603, z + 0.016, GOLD, LOOK.metal)
    B(b, 0.018, 0.012, 0.006, x + 0.31, 1.24, z + 0.016, 0x8fe3a8, LOOK.lamp)
    B(b, 0.34, 0.018, 0.115, x, 1.059, z + 0.21, 0x303640, LOOK.paint)
    B(b, 0.31, 0.006, 0.09, x, 1.0695, z + 0.21, 0x4a525c, LOOK.paint)
  }
}

/** Pale ash information desk, 3.40 x 1.44 m, counter top at 1.05 m with curved ends. */
export function libraryDesk(b: Batch, draft: boolean): void {
  const R = 0.72, SX = 1.7 / R
  const oval = (r: number, h: number, y: number, c: number, look: Look, seg: number): void => {
    b.cyl(r, r, h, 0, y, 0, c, look, seg, { s: [SX, 1, 1] })
  }
  if (draft) {
    oval(0.68, 0.995, 0.4975, ASH, LOOK.wood, 10)
    oval(0.688, 0.12, 0.16, TEAL, LOOK.paint, 10)
    oval(0.72, 0.06, 1.02, ASH, LOOK.wood, 10)
  } else {
    oval(0.64, 0.075, 0.0375, DEEP_TEAL, LOOK.paint, 16)
    oval(0.68, 0.935, 0.5275, ASH, LOOK.wood, 16)
    oval(0.688, 0.095, 0.145, TEAL, LOOK.paint, 16)
    oval(0.692, 0.014, 0.082, GOLD, LOOK.metal, 16)
    oval(0.692, 0.014, 0.207, GOLD, LOOK.metal, 16)
    oval(0.688, 0.06, 0.89, TEAL, LOOK.paint, 16)
    oval(0.692, 0.014, 0.932, GOLD, LOOK.metal, 16)
    oval(0.72, 0.06, 1.02, ASH, LOOK.wood, 16)

    const A = 0.68 * SX, Bd = 0.68
    for (const [x, c] of [[-0.82, TEAL], [0, DEEP_TEAL], [0.82, TEAL]] as const) {
      const z = Bd * sqrt(Math.max(0, 1 - (x / A) ** 2))
      const a = atan2(x / (A * A), z / (Bd * Bd)), nx = sin(a), nz = cos(a)
      B(b, 0.50, 0.20, 0.04, x - nx * 0.008, 0.58, z - nz * 0.008, c, LOOK.paint, { ry: a })
      B(b, 0.18, 0.024, 0.026, x + nx * 0.022, 0.58, z + nz * 0.022, GOLD, LOOK.metal, { ry: a })
    }
  }

  monitor(b, draft, -0.40, -0.09)
  serviceLamp(b, draft, 1.10, -0.14)

  if (draft) {
    B(b, 0.21, 0.004, 0.297, 0.50, 1.052, 0.19, PAPER, LOOK.matte, { ry: 0.16 })
    return
  }

  let top = 1.05
  for (let i = 0; i < 4; i++) top = sheet(b, 0.46 + i * 0.005, top - (i ? 0.0004 : 0), 0.18 + i * 0.004, 0.21, 0.297, i % 2 ? PAPER2 : PAPER, 0.12 + i * 0.025)
  const ry = 0.195
  const mark = (lz: number, w: number, d: number, c: number): void => {
    B(b, w, 0.003, d, 0.475 + lz * sin(ry), top + 0.0005, 0.192 + lz * cos(ry), c, LOOK.matte, { ry })
  }
  mark(-0.105, 0.15, 0.032, TEAL)
  mark(-0.045, 0.14, 0.008, 0x6b6259)
  mark(-0.010, 0.12, 0.008, 0x6b6259)
  mark(0.025, 0.135, 0.008, 0x6b6259)

  const lx = 0.12, lz = 0.29, lry = -0.24
  const ly = sheet(b, lx, 1.05, lz, 0.21, 0.297, PAPER, lry)
  const looseMark = (lz0: number, w: number, d: number, c: number): void => {
    B(b, w, 0.003, d, lx + lz0 * sin(lry), ly + 0.0005, lz + lz0 * cos(lry), c, LOOK.matte, { ry: lry })
  }
  looseMark(-0.10, 0.12, 0.03, GOLD)
  looseMark(-0.04, 0.13, 0.008, 0x6b6259)
  looseMark(-0.005, 0.10, 0.008, 0x6b6259)

  const bx = 0.82, bz = 0.28, bry = -0.30
  B(b, 0.15, 0.005, 0.21, bx, 1.0525, bz, 0xf0e2c0, LOOK.matte, { ry: bry })
  B(b, 0.11, 0.003, 0.032, bx - 0.065 * sin(bry), 1.056, bz - 0.065 * cos(bry), TEAL, LOOK.matte, { ry: bry })

  b.cyl(0.045, 0.038, 0.10, -0.86, 1.10, -0.16, TEAL, LOOK.gloss, 10)
  b.cyl(0.008, 0.008, 0.13, -0.87, 1.16, -0.15, GOLD, LOOK.paint, 4, { rz: 0.18 })
  b.cyl(0.008, 0.008, 0.12, -0.85, 1.155, -0.17, INK, LOOK.paint, 4, { rz: -0.14 })
}

function taskLight(b: Batch, x: number, draft: boolean, z = 0): void {
  const baseSeg = draft ? 6 : 10, stemSeg = draft ? 6 : 8, shadeSeg = draft ? 6 : 12
  b.cyl(0.065, 0.105, 0.022, x, 0.791, z, GOLD, LOOK.metal, baseSeg)
  b.cyl(0.016, 0.022, 0.30, x, 0.95, z, 0x30363e, LOOK.metal, stemSeg)
  b.cyl(0.052, 0.155, 0.175, x, 1.17, z, 0xf0bf3a, LOOK.paint, shadeSeg)
  if (!draft) {
    b.cyl(0.160, 0.160, 0.022, x, 1.09, z, GOLD, LOOK.metal, shadeSeg)
    b.cyl(0.11, 0.11, 0.016, x, 1.079, z, 0xfff0b0, LOOK.lamp, 10)
    b.gem(0.028, 0, x, 1.067, z, 0xfff4c0, LOOK.lamp)
    B(b, 0.030, 0.022, 0.030, x, 1.262, z, GOLD, LOOK.metal)
  }
}

function openBook(b: Batch, draft: boolean, x: number, z: number, ry: number): void {
  b.at(x, 0, z, ry, () => {
    B(b, 0.48, 0.018, 0.31, 0, 0.789, 0, 0x254c58, LOOK.matte)
    for (const s of [-1, 1] as const) {
      const rz = -s * 0.07, cx = s * 0.107, cy = 0.8145
      B(b, 0.21, 0.018, 0.292, cx, cy, 0, PAGES, LOOK.matte, { rz })
      if (!draft) {
        const nx = -sin(rz), ny = cos(rz)
        const lx = cx + nx * 0.010, ly = cy + ny * 0.010
        for (let i = 0; i < 4; i++) B(b, i === 3 ? 0.10 : 0.145, 0.003, 0.008, lx, ly, -0.095 + i * 0.046, 0x5e5548, LOOK.matte, { rz })
      }
    }
    if (!draft) B(b, 0.016, 0.012, 0.30, 0, 0.822, 0, 0x1b3540, LOOK.matte)
  })
}

/** Light wood shared reading table, 3.36 x 1.30 m, top at 0.78 m, long sides kept clear. */
export function studyTable(b: Batch, draft: boolean): void {
  if (draft) {
    B(b, 3.36, 0.06, 1.3, 0, 0.75, 0, LIGHT_WOOD[0], LOOK.wood)
    for (const e of [-1, 1]) for (const f of [-1, 1]) B(b, 0.095, 0.77, 0.095, e * 1.44, 0.385, f * 0.49, LIGHT_WOOD[1], LOOK.wood)
    B(b, 2.8, 0.07, 0.07, 0, 0.24, 0, LIGHT_WOOD[2], LOOK.wood)
  } else {
    B(b, 3.30, 0.05, 1.24, 0, 0.745, 0, 0xb89460, LOOK.wood)
    const D = (1.3 - 0.02) / 3
    for (let i = 0; i < 3; i++) B(b, 3.36, 0.02, D, 0, 0.77, (i - 1) * (D + 0.01), LIGHT_WOOD[i]!, LOOK.wood)
    for (const e of [-1, 1]) for (const f of [-1, 1]) {
      B(b, 0.13, 0.045, 0.13, e * 1.44, 0.0225, f * 0.49, 0x7a5a3a, LOOK.wood)
      B(b, 0.10, 0.725, 0.10, e * 1.44, 0.3825, f * 0.49, LIGHT_WOOD[(e + f + 5) % 3]!, LOOK.wood)
    }
    for (const f of [-1, 1]) B(b, 2.82, 0.14, 0.045, 0, 0.69, f * 0.49, LIGHT_WOOD[1], LOOK.wood)
    for (const e of [-1, 1]) B(b, 0.045, 0.14, 0.90, e * 1.45, 0.69, 0, LIGHT_WOOD[1], LOOK.wood)
    B(b, 2.84, 0.075, 0.07, 0, 0.24, 0, LIGHT_WOOD[2], LOOK.wood)
    for (const e of [-1, 1]) B(b, 0.07, 0.075, 0.92, e * 1.44, 0.24, 0, LIGHT_WOOD[2], LOOK.wood)
  }

  taskLight(b, -0.93, draft)
  taskLight(b, 0.93, draft)
  openBook(b, draft, 0, 0.05, -0.07)
  if (draft) {
    B(b, 0.21, 0.004, 0.297, 0.48, 0.782, -0.14, PAPER, LOOK.matte, { ry: 0.16 })
    return
  }

  let top = 0.78
  for (let i = 0; i < 3; i++) top = sheet(b, 0.48 + i * 0.004, top - (i ? 0.0004 : 0), -0.14 + i * 0.003, 0.21, 0.297, i === 1 ? PAPER2 : PAPER, 0.14 + i * 0.02)
  const ry = 0.18
  const stackMark = (lz: number, w: number, d: number, c: number): void => {
    B(b, w, 0.003, d, 0.488 + lz * sin(ry), top + 0.0005, -0.134 + lz * cos(ry), c, LOOK.matte, { ry })
  }
  stackMark(-0.105, 0.15, 0.032, TEAL)
  stackMark(-0.045, 0.14, 0.008, 0x6b6259)
  stackMark(-0.012, 0.11, 0.008, 0x6b6259)

  const lx = -0.46, lz = -0.12, lry = -0.22
  const ly = sheet(b, lx, 0.78, lz, 0.21, 0.297, PAPER, lry)
  const looseMark = (off: number, w: number, d: number, c: number): void => {
    B(b, w, 0.003, d, lx + off * sin(lry), ly + 0.0005, lz + off * cos(lry), c, LOOK.matte, { ry: lry })
  }
  looseMark(-0.10, 0.12, 0.03, GOLD)
  looseMark(-0.05, 0.13, 0.008, 0x6b6259)
  looseMark(-0.018, 0.10, 0.008, 0x6b6259)

  B(b, 0.12, 0.004, 0.09, 0.36, 0.782, 0.22, 0xf3df7a, LOOK.matte, { ry: -0.18 })
  B(b, 0.08, 0.002, 0.006, 0.36, 0.7845, 0.215, 0x8a7a4a, LOOK.matte, { ry: -0.18 })

  const px = 0.63, pz = 0.10, pry = 0.55
  B(b, 0.17, 0.014, 0.014, px, 0.7868, pz, 0xe0b040, LOOK.paint, { ry: pry })
  B(b, 0.025, 0.014, 0.014, px + 0.085 * cos(pry), 0.7868, pz - 0.085 * sin(pry), 0x2f3038, LOOK.matte, { ry: pry })
}
