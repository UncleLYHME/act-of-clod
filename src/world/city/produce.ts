import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const { PI, sin, cos } = Math
type P = (x: number, y: number, z: number) => [number, number, number]
const B = (b: Batch, w: number, h: number, d: number, x: number, y: number, z: number, c: number, look: Look = LOOK.wood, t?: Turn): void => { b.box(w, h, d, x, y, z, c, look, .018, t) }

function deck(b: Batch, x: number, y: number, z: number, a: number, w: number, d: number, wood: number, trim: number): P {
  const p: P = (lx, ly, lz) => [x + lx, y + ly * cos(a) - lz * sin(a), z + ly * sin(a) + lz * cos(a)]
  const put = (pw: number, ph: number, pd: number, lx: number, ly: number, lz: number, c: number): void => {
    const [px, py, pz] = p(lx, ly, lz); b.box(pw, ph, pd, px, py, pz, c, LOOK.wood, .014, { rx: a })
  }
  put(w, .028, d, 0, 0, 0, wood); put(w, .08, .032, 0, .02, d / 2 + .002, trim); put(w, .08, .032, 0, .02, -d / 2 - .002, trim)
  for (const e of [-1, 1]) { put(.032, .085, d + .036, e * (w / 2 - .016), .02, 0, trim); put(.034, .08, d + .004, e * w * .165, .02, 0, trim) }
  return p
}

function ticket(b: Batch, x: number, y: number, z: number, band: number): void {
  B(b, .014, .115, .014, x, y + .045, z - .011, 0x6a4b31, LOOK.wood); B(b, .14, .095, .014, x, y + .085, z, 0xfff1cf, LOOK.matte); B(b, .08, .017, .005, x, y + .105, z + .009, band, LOOK.matte)
}

function basket(b: Batch, x: number, y: number, z: number): void {
  const r = .18, h = .14
  b.spin([[.115, 0], [.14, .028], [.168, .09], [r, h]], x, y, z, 0xb98444, LOOK.straw, 14)
  b.ring(r - .006, .018, x, y + h, z, 0x8a5b2c, LOOK.straw, { rx: PI / 2 }, 16).ring(r - .016, .011, x, y + h * .52, z, 0xd3a462, LOOK.straw, { rx: PI / 2 }, 14)
}

/** Coral-trimmed orchard stall: 2.32 x 1.04 x 1.24 m, apples, oranges, bananas and basketed melons. */
export function fruitStand(b: Batch, draft: boolean): void {
  if (draft) {
    B(b, 2.14, .66, .86, 0, .33, 0, 0x8f5f36); B(b, 2.12, .08, .42, 0, .745, .12, 0x9b6b3e, LOOK.wood, { rx: .19 }); B(b, 2.08, .08, .32, 0, .905, -.26, 0x8a5d36)
    for (const e of [-1, 1]) { B(b, .075, 1.15, .075, e * 1.10, .635, -.42, 0x7a4c2b); b.cyl(.135, .165, .16, e * .65, 1.02, -.25, 0xba8444, LOOK.straw, 10) }
    B(b, 2.32, .09, .14, 0, 1.15, -.42, 0xd66750, LOOK.matte, { rx: .14 }); return
  }
  for (const e of [-1, 1]) {
    B(b, .11, .06, 1.04, e * 1.10, .03, 0, 0x4a3022); B(b, .075, 1.02, .075, e * 1.10, .57, .42, 0x5a3a26); B(b, .075, 1.14, .075, e * 1.10, .63, -.42, 0x5a3a26)
    B(b, .04, .21, .78, e * 1.07, .512, 0, 0x7e5030); B(b, .07, .20, .20, e * .97, .785, -.24, 0x855632); B(b, .11, .08, .26, e * .82, .724, -.01, 0x6f4528)
  }
  B(b, 2.14, .07, .88, 0, .65, 0, 0xa06b3c); B(b, 2.08, .055, .34, 0, .9125, -.26, 0xb07a46)
  const apr = [0x8c5b34, 0x9d6a3d, 0x85542f]
  for (let i = 0; i < 3; i++) B(b, 2.04, .07, .04, 0, .44 + i * .072, .415, apr[i]!)
  const aw = [0xd66750, 0xf5e7c9, 0xd66750, 0xf5e7c9]
  for (let i = 0; i < 4; i++) {
    const x = -.87 + i * .58
    B(b, .58, .104, .154, x, 1.155, -.42, aw[i]!, LOOK.matte, { rx: .14 }); B(b, .58, .092, .023, x, .657, .44, aw[(i + 1) % 2]!, LOOK.matte)
  }
  const fp = deck(b, 0, .755, .12, .19, 2.14, .42, 0x98643a, 0x744729)
  for (const bx of [-.65, .65]) basket(b, bx, .94, -.25)
  const melons: readonly [number, number, number, number, number, readonly [number, number, number], number][] = [
    [-.65, -.01, -.035, .075, 0x2f7f48, [1.14, .9, 1], .3], [-.65, -.062, .035, .07, 0xd9a55b, [1, .94, .98], .9], [-.65, .062, .035, .07, 0xe0a74a, [1, .94, .98], 2.1],
    [.65, -.06, .035, .07, 0xcf9a52, [1, .94, .98], .4], [.65, .06, .035, .07, 0xa9bb65, [1, .94, .98], 1.7], [.65, 0, -.055, .073, 0x2f7f48, [1.12, .9, 1], 2.6],
  ]
  for (const [bx, dx, dz, r, c, s, ry] of melons) b.gem(r, 1, bx + dx, 1.035, -.25 + dz, c, r > .071 ? LOOK.gloss : LOOK.matte, { ry, s })
  const apples = [0xe54a63, 0xef6578, 0xd93a54, 0xf48a7e, 0xe85b62, 0xf27b86], oranges = [0xf58a1f, 0xffa42e, 0xea7214, 0xf7b23c, 0xe86a12, 0xfb9a26]
  for (const [cx, r, sy, colors] of [[-.687, .047, .92, apples], [0, .048, .96, oranges]] as const) {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const [x, y, z] = fp(cx + (i - 2) * .11, .014 + r * sy, (j - 1) * .09)
      b.ball(r, x, y, z, colors[(i + j * 2) % colors.length]!, LOOK.gloss, { rx: .19, s: [1, sy, 1] })
    }
    const tops = [[-.165, -.045, .068], [.165, -.045, .068], [0, .045, .081]] as const
    for (let k = 0; k < 3; k++) {
      const [dx, dz, lift] = tops[k]!, ly = .014 + r * sy + lift, [x, y, z] = fp(cx + dx, ly, dz)
      b.ball(r, x, y, z, colors[(k * 2 + 1) % colors.length]!, LOOK.gloss, { rx: .19, s: [1, sy, 1] })
      const [qx, qy, qz] = fp(cx + dx, ly + r * sy + (cx < -.5 ? .006 : .004), dz)
      if (cx < -.5) b.cyl(.006, .009, .032, qx, qy, qz, 0x68462b, LOOK.wood, 5, { rx: .19 })
      else if (dz < 0) b.ball(.017, qx, qy, qz, 0x4f8a3f, LOOK.matte, { rx: .19, s: [1, .45, 1] })
    }
  }
  for (let i = 0; i < 3; i++) for (const [off, bow, ye, ym, c] of [[-.038, .032, .04, .068, 0xf3c63f], [.038, -.032, .04, .068, 0xf7d45b], [0, .018, .072, .098, 0xeab735]] as const) {
    const dx = .687 + (i - 1) * .20 + off
    b.pipe([fp(dx + bow, ye, -.11), fp(dx, ym, -.005), fp(dx + bow, ye, .10)], .019, c, LOOK.paint, 10)
  }
  const bands = [0xe4556d, 0xf2a52e, 0xf3c63f]
  for (let i = 0; i < 3; i++) ticket(b, [-.687, 0, .687][i]!, .80, .366, bands[i]!)
}

function radish(b: Batch, p: P, a: number, lx: number, lz: number, r: number, c: number, lift = 0): void {
  const y = .014 + r * 1.05 + lift; let q = p(lx, y, lz)
  b.ball(r, q[0], q[1], q[2], c, LOOK.gloss, { rx: a, s: [1, 1.05, 1] }); q = p(lx, y - .002, lz + r * .85 + .022)
  b.cyl(.004, .014, .045, q[0], q[1], q[2], 0xf3ead7, LOOK.matte, 6, { rx: PI / 2 + a }); q = p(lx, .014 + 2 * r * 1.05 + .025 + lift, lz - .008)
  b.cyl(.005, .027, .07, q[0], q[1], q[2], 0x4f8a45, LOOK.matte, 6, { rx: a })
}

function pepper(b: Batch, p: P, a: number, lx: number, lz: number, r: number, c: number, stem: boolean, lift = 0): void {
  const h = r * 1.18, y = .014 + h + lift, q = p(lx, y, lz)
  b.ball(r, q[0], q[1], q[2], c, LOOK.gloss, { rx: a, s: [.82, 1.18, .88] })
  if (stem) { const s = p(lx, y + h + .006, lz - .004); b.cyl(.005, .012, .03, s[0], s[1], s[2], 0x3f7a3f, LOOK.matte, 5, { rx: a }) }
}

function carrot(b: Batch, p: P, a: number, lx: number, lz: number, c: number, leaf: number, lift = 0): void {
  const y = .014 + .03 + lift, q = p(lx, y, lz), g = p(lx, y + .006, lz - .13)
  b.cyl(.006, .03, .19, q[0], q[1], q[2], c, LOOK.gloss, 8, { rx: PI / 2 + a }); b.cyl(.023, .004, .07, g[0], g[1], g[2], leaf, LOOK.matte, 6, { rx: PI / 2 + a })
}

/** Forest-green harvest rack: 2.27 x 1.04 x 1.23 m, two stepped trays of radishes, peppers and carrots. */
export function rootStand(b: Batch, draft: boolean): void {
  if (draft) {
    B(b, 2.08, .10, .78, 0, .22, -.01, 0x765033); B(b, 2.10, .09, .36, 0, .67, .23, 0x8c5a34, LOOK.wood, { rx: .20 }); B(b, 2.10, .09, .34, 0, 1.01, -.15, 0x8c5a34, LOOK.wood, { rx: .24 })
    for (const e of [-1, 1]) { B(b, .08, 1.23, .08, e * 1.085, .615, -.39, 0x4b3427); B(b, .08, .92, .08, e * 1.085, .46, .37, 0x4b3427) }
    B(b, 2.24, .085, .065, 0, 1.18, -.39, 0x2e5a45); b.cyl(.12, .18, .28, -.58, .37, .16, 0xb89562, LOOK.straw, 10); return
  }
  for (const e of [-1, 1]) {
    B(b, .10, .07, 1.04, e * 1.085, .035, 0, 0x3e2a1f); B(b, .075, 1.17, .075, e * 1.085, .645, -.39, 0x4b3427); B(b, .075, .86, .075, e * 1.085, .49, .37, 0x4b3427)
    for (const y of [.58, .905]) B(b, .06, .07, .80, e * 1.075, y, -.01, 0x5c3e2b)
  }
  B(b, 2.24, .085, .065, 0, 1.18, -.39, 0x2e5a45); B(b, 2.08, .045, .78, 0, .215, -.01, 0x765033)
  const em = [0xe4556d, 0xf2c230, 0xef8a2b]
  for (let i = 0; i < 3; i++) b.cyl(.05, .05, .018, -.63 + i * .63, 1.18, -.352, em[i]!, LOOK.matte, 12, { rx: PI / 2 })
  b.spin([[.135, 0], [.175, .035], [.185, .12], [.16, .2], [.085, .265], [.078, .3], [.04, .325], [0, .336]], -.58, .2375, .16, 0xb89562, LOOK.straw, 12)
  b.ring(.088, .016, -.58, .5125, .16, 0x6b523b, LOOK.matte, { rx: PI / 2 }, 12)
  const spuds: readonly [number, number, number, number, readonly [number, number, number], number][] = [[-.41, .25, .063, 0xb28a5c, [1.18, .86, .96], .3], [-.28, .285, .058, 0x9e5e49, [1.12, .88, 1], 1.2], [-.37, .13, .055, 0xc49a6b, [1.15, .86, .94], 2.1]]
  for (const [x, z, r, c, s, ry] of spuds) b.ball(r, x, .2385 + r * s[1], z, c, LOOK.matte, { ry, s })
  const lp = deck(b, 0, .66, .23, .2, 2.1, .36, 0x8f5b35, 0x603f28), up = deck(b, 0, 1, -.15, .24, 2.1, .34, 0x8f5b35, 0x603f28)
  const bands = [0xe4556d, 0xf2c230, 0xef8a2b], rc = [0xe4556d, 0xef6f82, 0xd73c59], pc = [0xd9382e, 0xf2c230, 0x4f9a4a, 0xf08a2c]
  const cc = [0xef8a2b, 0xf59a3c, 0xdf7820, 0xe9842c, 0xf4a04a], lc = [0x4f8a45, 0x3d7a3b, 0x66a34f]
  for (let i = 0; i < 3; i++) ticket(b, [-.691, 0, .691][i]!, .735, .446, bands[i]!)
  for (const lz of [-.055, .045]) for (let i = 0; i < 3; i++) radish(b, lp, .2, -.691 + (i - 1) * .2, lz, .036, rc[(i + (lz > 0 ? 1 : 0)) % 3]!)
  radish(b, lp, .2, -.691, .045, .036, rc[0]!, .074)
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) pepper(b, lp, .2, (i - 1.5) * .14, j ? .045 : -.06, .04, pc[i]!, j === 1)
  for (let i = 0; i < 3; i++) pepper(b, lp, .2, (i - 1.5) * .14, .045, .04, pc[(i + 1) % 4]!, true, .094)
  for (let i = 0; i < 7; i++) carrot(b, lp, .2, .691 + (i - 3) * .085, .06, cc[i % 5]!, lc[i % 3]!)
  carrot(b, lp, .2, .711, .025, cc[1]!, lc[0]!, .052)
  for (let i = 0; i < 3; i++) radish(b, up, .24, -.691 + (i - 1) * .18, -.005, .036, rc[(i + 1) % 3]!)
  for (let i = 0; i < 4; i++) pepper(b, up, .24, (i - 1.5) * .14, -.005, .04, pc[i]!, true)
  pepper(b, up, .24, .07, -.005, .04, pc[0]!, true, .094)
  for (let i = 0; i < 5; i++) carrot(b, up, .24, .691 + (i - 2) * .095, .055, cc[(i * 2) % 5]!, lc[i % 3]!)
}
