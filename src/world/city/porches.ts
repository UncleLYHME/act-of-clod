import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

/** Axis extent of an unrotated detail-0 icosahedron of radius 1. */
const FLAT = 0.85065080835204

const box = (b: Batch, w: number, h: number, d: number, x: number, y: number, z: number, color: number, look: Look = LOOK.paint, bevel = 0): void => {
  b.box(w, h, d, x, y, z, color, look, bevel)
}

const cone = (b: Batch, r: number, h: number, x: number, y: number, z: number, color: number, look: Look = LOOK.matte, seg = 4, t?: Turn): void => {
  b.cyl(0, r, h, x, y, z, color, look, seg, t)
}

const puff = (b: Batch, x: number, y: number, z: number, r: number, color: number, sx = 1, sy = 1, sz = 1): void => {
  b.gem(r, 0, x, y, z, color, LOOK.matte, { s: [sx, sy, sz] })
}

// Timber post and arched metal letterbox, facing +Z.

const POST = 0x8a5d39, POST_D = 0x67442b, POST_L = 0xa8764a
const IRON = 0x3d4549, BRASS = 0xc99a46, FLAG_RED = 0xd94a3d, FLAG_DARK = 0xb2352d
const INK = 0x1e2528

function mailboxPalette(paint: number): readonly [number, number, number, number] {
  switch (((Math.floor(paint) % 4) + 4) % 4) {
    case 1: return [0x557b92, 0x3e5f73, 0xf6ecd5, 0x2f4b5d]
    case 2: return [0xb9573f, 0x914432, 0xf6ecd5, 0x7a3528]
    case 3: return [0xd7ab54, 0xb0843a, 0xf6ecd5, 0x4f5d3e]
    default: return [0x3f6357, 0x2d4b41, 0xf6ecd5, 0x28433b]
  }
}

/** Single timber post with an arched metal letterbox, flag hinge on +X and a closed front door on +Z. */
export function mailbox(b: Batch, draft: boolean, paint: number): void {
  const [body, shade, trim, door] = mailboxPalette(paint)

  if (draft) {
    // From across the road only the post, arch and door show.
    box(b, .13, .97, .13, -.03, .485, -.03, POST, LOOK.wood)
    box(b, .42, .21, .48, -.03, 1.075, -.03, body, LOOK.paint)
    b.cyl(.21, .21, .48, -.03, 1.18, -.03, body, LOOK.paint, 6, { rx: Math.PI / 2 })
    box(b, .30, .25, .06, -.03, 1.10, .24, door, LOOK.paint)
    return
  }

  // Timber post with a foot, collar, grain strips and a saddle under the box.
  b.box(.14, .94, .14, -.03, .47, -.03, POST, LOOK.wood, .012)
  box(b, .18, .07, .18, -.03, .035, -.03, POST_D, LOOK.wood)
  box(b, .15, .045, .15, -.03, .925, -.03, POST_D, LOOK.wood)
  for (const e of [-1, 1] as const) box(b, .012, .84, .012, -.03 + e * .046, .48, .042, POST_L, LOOK.wood)
  box(b, .012, .84, .012, .042, .48, -.03, POST_L, LOOK.wood)
  box(b, .26, .05, .30, -.03, .945, -.03, POST_D, LOOK.wood)
  for (const e of [-1, 1] as const) box(b, .032, .06, .10, -.03 + e * .083, .932, -.03, IRON, LOOK.metal)

  // Arched body: flat-bottomed box with a half-buried cylinder making the round top.
  b.box(.42, .21, .468, -.03, 1.075, -.024, body, LOOK.paint, .018)
  b.cyl(.21, .21, .468, -.03, 1.18, -.024, body, LOOK.paint, 20, { rx: Math.PI / 2 })
  b.cyl(.17, .17, .012, -.03, 1.18, -.264, shade, LOOK.paint, 18, { rx: Math.PI / 2 })

  // Closed arched front door: cream frame, darker painted door, mail slot and latch.
  box(b, .39, .195, .02, -.03, 1.0825, .22, trim, LOOK.paint)
  b.cyl(.195, .195, .02, -.03, 1.18, .22, trim, LOOK.paint, 18, { rx: Math.PI / 2 })
  box(b, .33, .165, .016, -.03, 1.0975, .238, door, LOOK.paint)
  b.cyl(.165, .165, .016, -.03, 1.18, .238, door, LOOK.paint, 18, { rx: Math.PI / 2 })
  box(b, .302, .042, .01, -.03, 1.158, .251, BRASS, LOOK.metal)
  box(b, .276, .023, .006, -.03, 1.158, .256, INK, LOOK.matte)
  box(b, .036, .07, .012, .075, 1.105, .25, IRON, LOOK.metal)
  b.cyl(.022, .022, .024, .075, 1.105, .258, IRON, LOOK.metal, 8, { rx: Math.PI / 2 })
  box(b, .06, .016, .016, .048, 1.102, .259, IRON, LOOK.metal)

  // Hinge on the right for the moving flag.
  box(b, .026, .055, .04, .19, 1.09, -.07, IRON, LOOK.metal)
  b.cyl(.024, .024, .026, .202, 1.09, -.07, BRASS, LOOK.metal, 8, { rz: Math.PI / 2 })
}

/** The hinge stays on the box even with the flag down. */
export function flag(b: Batch) {
  box(b, .022, .236, .026, 0, .111, 0, IRON, LOOK.metal)
  box(b, .05, .125, .032, .02, .187, 0, FLAG_RED, LOOK.paint)
  box(b, .026, .042, .008, .02, .187, .02, FLAG_DARK, LOOK.paint)
}

// Parcel borders: 3.22 m along X, base at y = 0, envelope 0.57 m deep and 0.93 m high.

const CREAM = 0xf2e4c6, CREAM_L = 0xfff6e2, CREAM_D = 0xd5c19c
const STEM = 0x4d6b3a
const LEAF_A = 0x4a783f, LEAF_B = 0x5f8f48, LEAF_C = 0x79a454, LEAF_D = 0x8eb760
const BLOOM_A = 0xe47c9c, BLOOM_B = 0xfff1d6, BLOOM_C = 0xf4c64d, BLOOM_D = 0xc75b72

function picketFence(b: Batch, draft: boolean): void {
  if (draft) {
    // 88 triangles: five broad pickets, one rail and two cone-shaped flower spikes.
    for (let i = 0; i < 5; i++) {
      const x = -1.52 + i * .76
      box(b, .18, .84, .04, x, .42, 0, CREAM, LOOK.paint)
    }
    box(b, 3.22, .07, .04, 0, .46, -.031, CREAM_D, LOOK.paint)
    cone(b, .045, .93, -.80, .465, -.24, BLOOM_A, LOOK.matte, 4)
    cone(b, .045, .82, .76, .41, .24, LEAF_B, LOOK.matte, 4)
    return
  }

  // Fifteen pointed pickets, tips kept below the climbing blooms.
  for (let i = 0; i < 15; i++) {
    const x = -1.55 + i * (3.10 / 14), h = .78 + .03 * (((i * 5 + 2) % 4) / 3), tip = .075
    box(b, .12, h, .045, x, h / 2, 0, i % 5 === 0 ? CREAM_L : CREAM, LOOK.paint)
    b.cyl(0, 1, 1, x, h + tip / 2, 0, i % 5 === 0 ? CREAM_L : CREAM, LOOK.paint, 4, { s: [.06, tip, .024] })
  }
  box(b, 3.22, .06, .035, 0, .20, -.032, CREAM_D, LOOK.paint)
  box(b, 3.22, .06, .035, 0, .52, -.032, CREAM_D, LOOK.paint)

  // Climber A, around the third picket.
  b.box(.022, .54, .02, -.90, .32, .032, STEM, LOOK.matte, 0, { rz: .06 })
  b.box(.018, .32, .018, -.81, .48, .032, STEM, LOOK.matte, 0, { rz: -.38 })
  b.box(.016, .24, .018, -.94, .68, .032, STEM, LOOK.matte, 0, { rz: .22 })
  puff(b, -.98, .22, .10, .075, LEAF_C)
  puff(b, -.82, .30, -.12, .08, LEAF_B)
  puff(b, -.90, .42, .285 - .085 * FLAT, .085, LEAF_B)
  puff(b, -.78, .50, -(.285 - .085 * FLAT), .085, LEAF_D)
  puff(b, -.96, .60, .05, .07, LEAF_A)
  puff(b, -.84, .68, -.16, .075, LEAF_C)
  puff(b, -.94, .77, .09, .065, LEAF_D)
  puff(b, -.83, .82, -.04, .06, LEAF_B)
  puff(b, -1.03, .36, .18, .032, BLOOM_D)
  puff(b, -.94, .52, .245, .035, BLOOM_B)
  puff(b, -.80, .60, -.24, .034, BLOOM_A)
  puff(b, -.96, .71, .08, .036, BLOOM_C)
  puff(b, -.84, .76, -.13, .034, BLOOM_A)
  puff(b, -.88, .93 - .045 * FLAT, .02, .045, BLOOM_A)
  puff(b, -.77, .84, .07, .035, BLOOM_B)

  // Climber B, around the tenth picket.
  b.box(.022, .50, .02, .64, .30, .032, STEM, LOOK.matte, 0, { rz: -.05 })
  b.box(.018, .30, .018, .71, .47, .032, STEM, LOOK.matte, 0, { rz: .36 })
  puff(b, .72, .20, .08, .07, LEAF_A)
  puff(b, .61, .28, -.12, .075, LEAF_C)
  puff(b, .70, .40, .285 - .085 * FLAT, .085, LEAF_D)
  puff(b, .60, .48, -(.285 - .085 * FLAT), .085, LEAF_B)
  puff(b, .74, .58, .05, .07, LEAF_C)
  puff(b, .62, .68, -.10, .075, LEAF_A)
  puff(b, .70, .76, .10, .065, LEAF_D)
  puff(b, .63, .83, -.05, .055, LEAF_B)
  puff(b, .78, .34, .16, .032, BLOOM_B)
  puff(b, .70, .50, .25, .035, BLOOM_A)
  puff(b, .58, .56, -.24, .038, BLOOM_D)
  puff(b, .76, .66, .08, .034, BLOOM_C)
  puff(b, .60, .74, -.12, .035, BLOOM_A)
  puff(b, .72, .84, .02, .04, BLOOM_B)
}

const HEDGE_D = 0x355d3d, HEDGE_M = 0x447345, HEDGE_L = 0x58874d, HEDGE_S = 0x6d9b58
const ROSE_RED = 0xb93b52, ROSE_PINK = 0xe16c83, ROSE_PALE = 0xf3a7b8, ROSE_CREAM = 0xffe3cf

function hedgeShade(i: number): number {
  switch (i % 4) {
    case 0: return HEDGE_M
    case 1: return HEDGE_L
    case 2: return HEDGE_D
    default: return HEDGE_S
  }
}

function hedge(b: Batch, draft: boolean): void {
  if (draft) {
    // 88 triangles: clipped block, three crown lumps and two rosebuds.
    box(b, 3.22, .62, .57, 0, .31, 0, HEDGE_M, LOOK.matte)
    puff(b, -1.15, .70, 0, .10, HEDGE_L)
    puff(b, 0, .93 - .10 * FLAT, 0, .10, HEDGE_S)
    puff(b, 1.15, .70, 0, .10, HEDGE_D)
    cone(b, .035, .15, -1.15, .845, .02, ROSE_PINK, LOOK.matte, 4)
    cone(b, .035, .13, 1.15, .835, -.02, ROSE_RED, LOOK.matte, 4)
    return
  }

  // Rounded clipped boxwood core.
  b.box(3.08, .62, .46, 0, .31, 0, HEDGE_D, LOOK.boxwood, .055)

  // Lumpy clipped top, reaching exactly 1.61 on both ends.
  for (let i = 0; i < 9; i++) {
    const t = (i - 4) / 4
    const x = (1.61 - .16 * FLAT) * t
    const r = i % 2 === 0 ? .16 : .15
    puff(b, x, .66 + (i % 3) * .015, i % 2 === 0 ? .045 : -.045, r, hedgeShade(i), 1, .84, .96)
  }
  // Front and back faces, with the boundary lenses hitting z = +-0.285.
  for (let i = 0; i < 7; i++) {
    const x = -1.32 + i * .44
    puff(b, x, .30 + (i % 2) * .035, .285 - .085 * FLAT, .085, hedgeShade(i + 1), 1.06, .9, 1)
    puff(b, x, .33 + (i % 3) * .025, -(.285 - .085 * FLAT), .085, hedgeShade(i + 3), 1.06, .9, 1)
  }
  for (let i = 0; i < 6; i++) {
    const x = -1.10 + i * .44
    puff(b, x, .50 + (i % 2) * .025, .285 - .095 * FLAT, .095, hedgeShade(i + 2), 1.12, .82, 1)
  }
  for (let i = 0; i < 5; i++) {
    const x = -1.04 + i * .52
    puff(b, x, .52 + (i % 2) * .02, -(.285 - .095 * FLAT), .095, hedgeShade(i), 1.12, .82, 1)
  }
  // End shoulders.
  for (const e of [-1, 1] as const) {
    puff(b, e * (1.61 - .11 * FLAT), .34, 0, .11, e < 0 ? HEDGE_M : HEDGE_D, 1, 1.15, .85)
  }

  // Roses: three full three-tone blooms and six two-tone buds.
  for (const [x, y, z, r, petal, heart] of [
    [-1.02, .93 - .055 * FLAT, .05, .055, ROSE_RED, ROSE_PALE],
    [.05, .93 - .052 * FLAT, .04, .052, ROSE_PINK, ROSE_CREAM],
    [1.02, .93 - .05 * FLAT, -.01, .05, ROSE_PALE, ROSE_RED],
  ] as const) {
    puff(b, x, y, z, r, petal)
    puff(b, x + r * .18, y + r * .18, z + r * .42, r * .66, heart)
    puff(b, x - r * .12, y + r * .22, z + r * .62, r * .36, petal === ROSE_RED ? ROSE_CREAM : ROSE_RED)
  }
  for (const [x, y, r, petal, heart] of [
    [-1.16, .45, .042, ROSE_PINK, ROSE_CREAM],
    [-.25, .52, .04, ROSE_CREAM, ROSE_PALE],
    [.72, .44, .04, ROSE_RED, ROSE_PALE],
    [1.28, .54, .042, ROSE_PINK, ROSE_CREAM],
    [-.62, .54, .038, ROSE_RED, ROSE_CREAM],
    [.36, .50, .04, ROSE_PALE, ROSE_RED],
  ] as const) {
    const z = x < -1.2 || x > .7 ? .285 - r * FLAT : (x > -.3 && x < .4 ? -(.285 - r * FLAT) : .24)
    puff(b, x, y, z, r, petal)
    puff(b, x + r * .1, y + r * .2, z + r * .4, r * .48, heart)
  }

  // A few pointed leaves tucked under the roses.
  for (const [x, y, z, rz, ry, color] of [
    [-1.12, .36, .225, .7, .2, LEAF_A],
    [-.94, .34, .225, -.6, -.3, LEAF_B],
    [.12, .36, .225, .65, .1, LEAF_C],
    [.96, .35, .225, -.7, .4, LEAF_A],
    [1.22, .44, .225, .55, -.2, LEAF_B],
    [-.56, .45, .225, -.5, .3, LEAF_B],
  ] as const) {
    cone(b, 1, 1, x, y, z, color, LOOK.matte, 3, { ry, rz, s: [.022, .12, .035] })
  }
}

const WOOD_A = 0x8f6744, WOOD_B = 0x7a583a, WOOD_C = 0xa37a52, WOOD_D = 0x5f4530
const GRASS_D = 0x3f6d3f, GRASS_M = 0x5a8746, GRASS_L = 0x7fa554, GRASS_DRY = 0x9c995c
const FLOWER_WHITE = 0xfff2d8, FLOWER_YELLOW = 0xf6c94c, FLOWER_VIOLET = 0x8a78c2, FLOWER_PINK = 0xe58da8, FLOWER_RED = 0xd95844

function blade(b: Batch, x: number, z: number, h: number, w: number, tilt: number, spin: number, color: number, base = .02): void {
  const y = base + h / 2
  b.cyl(0, 1, 1, x, y, z, color, LOOK.matte, 4, { ry: spin, rz: tilt, s: [w / 2, h, w / 2] })
}

function splitRail(b: Batch, draft: boolean): void {
  if (draft) {
    // 88 triangles: three posts, two rails, one foliage clump and one flower spike.
    for (const x of [-1.54, 0, 1.54] as const) box(b, .14, .70, .14, x, .35, 0, WOOD_A, LOOK.wood)
    box(b, 3.22, .11, .09, 0, .26, .02, WOOD_C, LOOK.wood)
    box(b, 3.22, .11, .09, 0, .50, -.02, WOOD_B, LOOK.wood)
    puff(b, -.75, .93 - .08 * FLAT, .285 - .08 * FLAT, .08, GRASS_M)
    cone(b, .045, .56, .62, .28, -.24, FLOWER_PINK, LOOK.matte, 4)
    return
  }

  // Three squared posts, two hewn rails and wooden pegs.
  for (const [i, x] of ([-1.54, 0, 1.54] as const).entries()) {
    const h = i === 0 ? .72 : i === 1 ? .64 : .74
    b.box(.14, h, .14, x, h / 2, 0, i === 1 ? WOOD_B : WOOD_A, LOOK.wood, .012)
    for (const y of [.26, .50] as const) box(b, .028, .032, .024, x, y, .078, WOOD_D, LOOK.wood)
  }
  b.cyl(.066, .07, 3.22, 0, .26, .02, WOOD_C, LOOK.wood, 6, { rz: Math.PI / 2 })
  b.cyl(.063, .068, 3.22, 0, .50, -.02, WOOD_B, LOOK.wood, 6, { rz: Math.PI / 2 })

  // Grass blades along the foot of the fence; two vertical blades set the depth bounds.
  blade(b, -1.30, .24, .56, .09, 0, 0, GRASS_M, 0)
  blade(b, 1.18, -.24, .62, .09, 0, 0, GRASS_L, 0)
  for (const [x, z, h, w, tilt, spin, color] of [
    [-1.45, .10, .42, .14, -.24, .4, GRASS_D],
    [-1.15, -.16, .34, .15, .22, -.3, GRASS_L],
    [-.94, .17, .46, .14, -.18, .2, GRASS_DRY],
    [-.68, -.10, .30, .16, .28, .5, GRASS_M],
    [-.48, .07, .50, .15, -.26, -.4, GRASS_D],
    [-.22, -.18, .38, .14, .18, .3, GRASS_L],
    [-.02, .15, .44, .16, -.22, -.2, GRASS_M],
    [.20, -.08, .32, .14, .26, .4, GRASS_D],
    [.43, .18, .48, .14, -.20, -.5, GRASS_DRY],
    [.66, -.15, .36, .15, .24, .1, GRASS_L],
    [.88, .09, .52, .15, -.28, .3, GRASS_M],
    [1.06, -.17, .40, .14, .20, -.4, GRASS_D],
    [1.34, .15, .46, .14, -.22, .2, GRASS_L],
    [1.46, -.08, .34, .15, .25, -.2, GRASS_DRY],
    [-1.38, -.05, .28, .15, .19, .4, GRASS_M],
    [-.82, .04, .58, .14, -.16, -.3, GRASS_L],
    [-.34, -.04, .26, .14, .21, .2, GRASS_M],
    [.12, .04, .56, .15, -.20, .5, GRASS_D],
    [.54, -.05, .28, .15, .17, -.4, GRASS_M],
    [.98, .02, .44, .14, -.22, .3, GRASS_L],
    [-1.20, .02, .62, .14, .14, -.2, GRASS_DRY],
    [.77, .03, .60, .14, -.18, .4, GRASS_D],
  ] as const) {
    blade(b, x, z, h, w, tilt, spin, color)
  }

  // Small wildflowers: nine blooms with a pale or golden heart.
  for (const [x, z, y, r, petal, heart] of [
    [.35, .15, .93 - .05 * FLAT, .05, FLOWER_PINK, FLOWER_YELLOW],
    [-1.18, -.16, .78, .045, FLOWER_WHITE, FLOWER_YELLOW],
    [-.75, .17, .66, .042, FLOWER_YELLOW, FLOWER_WHITE],
    [-.25, -.18, .74, .048, FLOWER_VIOLET, FLOWER_WHITE],
    [.02, .20, .58, .04, FLOWER_PINK, FLOWER_WHITE],
    [.80, -.17, .82, .046, FLOWER_WHITE, FLOWER_YELLOW],
    [1.28, .14, .64, .044, FLOWER_RED, FLOWER_YELLOW],
    [-1.40, .08, .50, .038, FLOWER_YELLOW, FLOWER_YELLOW],
    [1.05, -.08, .70, .04, FLOWER_VIOLET, FLOWER_YELLOW],
  ] as const) {
    b.cyl(.008, .012, y, x, y / 2, z, STEM, LOOK.matte, 3)
    puff(b, x, y, z, r, petal)
    puff(b, x + .004, y + r * .35, z + r * .3, r * .44, heart)
  }

  // A few low leaves breaking up the grass clumps.
  for (const [x, z, ry, rz, color] of [
    [-1.02, .16, .3, .9, LEAF_B],
    [-.36, -.14, -.4, -.95, LEAF_A],
    [.52, .10, .5, .85, LEAF_C],
    [1.16, -.04, -.2, -.9, LEAF_B],
  ] as const) {
    cone(b, 1, 1, x, .07, z, color, LOOK.matte, 3, { ry, rz, s: [.024, .12, .04] })
  }
}

/** Parcel border 3.22 m on X, centred on x = z = 0, base at y = 0. Styles: 0 picket fence, 1 clipped hedge, 2 split rail. */
export function border(b: Batch, draft: boolean, style: number): void {
  switch (((Math.floor(style) % 3) + 3) % 3) {
    case 1: hedge(b, draft); break
    case 2: splitRail(b, draft); break
    default: picketFence(b, draft)
  }
}
