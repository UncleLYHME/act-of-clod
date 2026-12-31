import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

type Finish = (typeof LOOK)[keyof typeof LOOK]
type Bar = { x: number; y: number; w: number; h: number }
const RAIL = 1.15, Z = 6.3
const piece = (b: Batch, x: number, y: number, z: number, w: number, h: number, d: number, color: number, look: Finish = LOOK.paint): void => {
  b.box(w, h, d, x, y, z, color, look, 0)
}
const beam = (b: Batch, x1: number, y1: number, x2: number, y2: number, z: number, thick: number, depth: number, color: number, look: Finish = LOOK.paint): void => {
  const dx = x2 - x1, dy = y2 - y1
  b.box(Math.hypot(dx, dy), thick, depth, (x1 + x2) / 2, (y1 + y2) / 2, z, color, look, 0, { rz: Math.atan2(dy, dx) })
}
const across = (b: Batch, x: number, y1: number, z1: number, y2: number, z2: number, thick: number, color: number, look: Finish = LOOK.paint): void => {
  const dy = y2 - y1, dz = z2 - z1
  b.box(thick, Math.hypot(dy, dz), thick * .72, x, (y1 + y2) / 2, (z1 + z2) / 2, color, look, 0, { rx: Math.atan2(dz, dy) })
}

// Through truss with riveted gussets.
const XS = [-30.5, -22.875, -15.25, -7.625, 0, 7.625, 15.25, 22.875, 30.5]
const N_TEAL = 0x177d86, N_DARK = 0x12545f, N_GOLD = 0xf0b54a, N_LIGHT = 0xffefc9
function north(b: Batch): void {
  for (const s of [-1, 1]) {
    const z = s * Z
    piece(b, 0, 1.34, z, 61, .38, .52, N_TEAL) // bottom chord, resting on rail
    piece(b, 0, 9, z, 61, .46, .48, N_TEAL) // top chord
    for (const x of XS) piece(b, x, 5.09, z, .48, 7.82, .40, N_TEAL)
    for (let i = 0; i < XS.length - 1; i++) {
      const a = XS[i]!, c = XS[i + 1]!, up = i % 2 === 0
      beam(b, a, up ? 1.5 : 8.82, c, up ? 8.82 : 1.5, z, .26, .30, N_DARK)
    }
    for (const x of XS) for (const y of [1.56, 8.85]) {
      piece(b, x, y, s * 6.585, .72, .62, .12, N_GOLD, LOOK.gloss)
      for (const q of [-.18, .18]) piece(b, x, y + q, s * 6.665, .14, .14, .10, N_LIGHT, LOOK.metal)
    }
  }
  for (const x of XS) {
    piece(b, x, 9, 0, .34, .34, 12.84, N_TEAL)
    for (const s of [-1, 1]) across(b, x, 8.82, s * 5.8, 9.62, 0, .16, N_DARK)
    b.box(.42, .42, .34, x, 9.62, 0, N_GOLD, LOOK.gloss, 0, { rz: Math.PI / 4 })
  }
}
const northBars = (): Bar[] => XS.map(x => ({ x, y: (RAIL + 9) / 2, w: .48, h: 9 - RAIL }))

// Suspended deck and two towers.
const TOWER = 14.5, ANCHOR = 30, Y_TWR = 13.74, Y_ANCHOR = 5.74
const cableY = (x: number): number => {
  const a = Math.abs(x), t = (a - TOWER) / (ANCHOR - TOWER)
  return a <= TOWER ? 8.3 + (Y_TWR - 8.3) * (x / TOWER) ** 2 : Y_TWR + (Y_ANCHOR - Y_TWR) * t - 3.4 * t * (1 - t)
}
const MAIN_H = [-11, -8.25, -5.5, -2.75, 0, 2.75, 5.5, 8.25, 11]
const SIDE_H = [-26.5, -23.5, -20.5, -17.5, 17.5, 20.5, 23.5, 26.5]
const HANGERS = [...MAIN_H, ...SIDE_H]
const MAIN_X = [-TOWER, ...MAIN_H, TOWER]
const LEFT_X = [-ANCHOR, -26.5, -23.5, -20.5, -17.5, -TOWER]
const RIGHT_X = [TOWER, 17.5, 20.5, 23.5, 26.5, ANCHOR]
const cablePts = (xs: readonly number[], z: number): [number, number, number][] => xs.map(x => [x, cableY(x), z])
const M_BLUE = 0x2461a0, M_IVORY = 0xf5e9d0, M_GOLD = 0xf4c242, M_SKY = 0x67cfd4, M_CORAL = 0xf0744f
function middle(b: Batch): void {
  for (const tx of [-TOWER, TOWER]) {
    for (const s of [-1, 1]) {
      const z = s * Z
      piece(b, tx, 1.325, z, .84, .35, .66, M_GOLD, LOOK.gloss)
      piece(b, tx, 5.045, z, .68, 7.11, .54, M_BLUE)
      piece(b, tx, 8.60, z, .78, .22, .62, M_GOLD, LOOK.gloss)
      piece(b, tx, 10.975, z, .52, 4.75, .46, M_IVORY)
      piece(b, tx, 13.465, z, .64, .27, .58, M_GOLD, LOOK.gloss)
    }
    piece(b, tx, 9.42, 0, .34, .38, 12.84, M_GOLD, LOOK.gloss)
    piece(b, tx, 11.70, 0, .30, .32, 12.84, M_BLUE)
    piece(b, tx, 13.05, 0, .34, .36, 12.84, M_GOLD, LOOK.gloss)
    b.ring(.88, .11, tx, 10.57, 0, M_CORAL, LOOK.gloss, { ry: Math.PI / 2 }, 18)
  }
  for (const ex of [-ANCHOR, ANCHOR]) for (const s of [-1, 1]) {
    const z = s * Z
    piece(b, ex, 3.225, z, .92, 4.15, .56, M_BLUE)
    piece(b, ex, 4.75, z, .98, .18, .62, M_GOLD, LOOK.gloss)
    piece(b, ex, 5.435, z, .82, .33, .68, M_GOLD, LOOK.gloss)
  }
  for (const s of [-1, 1]) {
    const z = s * Z
    b.pipe(cablePts(MAIN_X, z), .14, M_GOLD, LOOK.gloss, 44)
    b.pipe(cablePts(LEFT_X, z), .14, M_GOLD, LOOK.gloss, 24)
    b.pipe(cablePts(RIGHT_X, z), .14, M_GOLD, LOOK.gloss, 24)
    for (const x of HANGERS) {
      const y = cableY(x)
      piece(b, x, (1.16 + y) / 2, z, .14, y - 1.16, .20, M_SKY)
      piece(b, x, 1.23, z, .28, .16, .32, M_GOLD, LOOK.gloss)
      piece(b, x, y - .22, z, .22, .18, .28, M_GOLD, LOOK.gloss)
    }
  }
}
const middleBars = (): Bar[] => {
  const out: Bar[] = []
  for (const tx of [-TOWER, TOWER]) {
    out.push({ x: tx, y: (RAIL + 8.6) / 2, w: .84, h: 8.6 - RAIL })
    out.push({ x: tx, y: (8.6 + 13.6) / 2, w: .64, h: 13.6 - 8.6 })
  }
  for (const ex of [-ANCHOR, ANCHOR]) out.push({ x: ex, y: (RAIL + 5.6) / 2, w: .98, h: 5.6 - RAIL })
  for (const x of HANGERS) {
    const top = cableY(x)
    out.push({ x, y: (RAIL + top) / 2, w: .17, h: top - RAIL })
  }
  return out
}

// Tied arch.
const ARCH_HALF = 28.6, ARCH_LOW = 2.2, ARCH_RISE = 10.7
const archY = (x: number): number => ARCH_LOW + ARCH_RISE * (1 - (x / ARCH_HALF) ** 2)
const TIES = [-26, -22, -18, -14, -10, -6, -2, 0, 2, 6, 10, 14, 18, 22, 26]
const CROSS_X = [-18, -14, -10, -6, 0, 6, 10, 14, 18]
const LOW_X = [-14, -10, -6, 0, 6, 10, 14]
const S_RED = 0xd8482e, S_ORANGE = 0xffd27a, S_GOLD = 0xf2bd4a, S_NAVY = 0x293f5b
function south(b: Batch): void {
  for (const s of [-1, 1]) {
    const z = s * Z
    for (const ex of [-ARCH_HALF, ARCH_HALF]) {
      piece(b, ex, 1.425, z, 1.12, .55, .66, S_NAVY)
      piece(b, ex, 1.955, z, .94, .57, .58, S_RED, LOOK.gloss)
    }
    let px = -ARCH_HALF, py = archY(px)
    for (let i = 1; i <= 18; i++) {
      const x = -ARCH_HALF + (i * 2 * ARCH_HALF) / 18, y = archY(x)
      beam(b, px, py, x, y, z, .44, .50, S_RED)
      beam(b, px, py, x, y, s * 6.58, .10, .10, S_ORANGE, LOOK.gloss)
      px = x
      py = y
    }
    for (const x of TIES) {
      const top = archY(x) - .12, y = (1.16 + top) / 2
      piece(b, x, y, z, .16, top - 1.16, .24, S_GOLD, LOOK.gloss)
      piece(b, x, 1.25, z, .28, .20, .34, S_NAVY)
      piece(b, x, RAIL + (top - RAIL) * .45, z, .24, .18, .32, S_NAVY)
    }
  }
  for (const x of CROSS_X) {
    const y = archY(x)
    piece(b, x, y, 0, .34, .32, 12.66, S_NAVY)
    if (Math.abs(x) < 18) b.box(.36, .36, .32, x, y, 0, S_GOLD, LOOK.gloss, 0, { rz: Math.PI / 4 })
  }
  for (const x of LOW_X) {
    piece(b, x, 8.85, 0, .28, .28, 12.66, S_RED)
    b.box(.36, .36, .32, x, 8.85, 0, S_GOLD, LOOK.gloss, 0, { rz: Math.PI / 4 })
  }
}
const southBars = (): Bar[] => {
  const out: Bar[] = []
  for (const x of [-ARCH_HALF, ARCH_HALF]) out.push({ x, y: (RAIL + 2.25) / 2, w: 1.12, h: 2.25 - RAIL })
  for (const x of TIES) {
    const top = archY(x) - .12
    out.push({ x, y: (RAIL + top) / 2, w: .16, h: top - RAIL })
  }
  return out
}

export function transoms(index: number): [number, number][] {
  if (index === 0) return XS.map(x => [x, 9])
  if (index === 1) return [-TOWER, TOWER].flatMap(x => [9.42, 11.7, 13.05].map(y => [x, y] as [number, number]))
  return [...CROSS_X.map(x => [x, archY(x)] as [number, number]), ...LOW_X.map(x => [x, 8.85] as [number, number])]
}

export function span(b: Batch, index: number): void {
  if (index === 0) north(b)
  else if (index === 1) middle(b)
  else if (index === 2) south(b)
}
/** Significant vertical members on the z=+6.3 side as x/y centre and w/h full size; mirror at -6.3. */
export function spanBars(index: number): { x: number; y: number; w: number; h: number }[] {
  if (index === 0) return northBars()
  if (index === 1) return middleBars()
  if (index === 2) return southBars()
  return []
}
