import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const box = (b: Batch, w: number, h: number, d: number, x: number, y: number, z: number, c: number, look: Look = LOOK.wood, t?: Turn): void => {
  b.box(w, h, d, x, y, z, c, look, 0, t)
}

const ROSES = [
  [0xb81f32, 0xe2555c, 0x7a1022],
  [0xd79b20, 0xf4ce5a, 0x9f6a12],
  [0xdb7895, 0xf6b6c8, 0xa94f6c],
] as const
const STONE = 0xe4d9c3, STONE_L = 0xf1ead9, STONE_D = 0xc3b59b, SOIL = 0x35271d
const LEAF = 0x356b3c, LEAF_L = 0x56894e, STEM = 0x405d33
const LEAF_LOOK: Look = [.74, 0, .02, 0], ROSE_LOOK: Look = [.82, 0, .02, 0]

/** Pale limestone rose bed, 3.8 x 1.26 m; base to lip top y=.38, roses to ~.88 m. */
export function roseBed(b: Batch, draft: boolean, variant: number): void {
  const [petal, pale, deep] = ROSES[((Math.floor(variant) % 3) + 3) % 3]!
  box(b, 3.8, .08, 1.26, 0, .04, 0, STONE_D, LOOK.plaster)
  box(b, 3.64, .24, 1.10, 0, .20, 0, STONE, LOOK.plaster)
  box(b, 3.8, .10, 1.26, 0, .33, 0, STONE_L, LOOK.plaster)
  box(b, 3.46, .06, .88, 0, .357, 0, SOIL, LOOK.matte)
  if (draft) {
    for (let i = 0; i < 6; i++) {
      const x = -1.36 + i * .544, z = i % 2 ? .105 : -.105
      b.gem(.20, 0, x, .57, z, LEAF, LEAF_LOOK, { s: [1.15, 1.35, .9] })
      b.gem(.07, 0, x, .81, z, petal, ROSE_LOOK)
    }
    return
  }
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) box(b, .22, .26, .18, e * 1.79, .20, s * .54, STONE_L, LOOK.plaster)
    box(b, .42, .18, .03, 0, .20, e * .565, STONE_D, LOOK.plaster)
    box(b, .12, .12, .024, 0, .20, e * .588, STONE_L, LOOK.plaster, { rz: Math.PI / 4 })
    box(b, .03, .16, .32, e * 1.835, .20, 0, STONE_D, LOOK.plaster)
    box(b, .024, .11, .11, e * 1.852, .20, 0, STONE_L, LOOK.plaster, { rx: Math.PI / 4 })
  }
  for (let i = 0; i < 6; i++) {
    const x = -1.36 + i * .544, z = i % 2 ? .105 : -.105, top = .78 + (i % 3) * .02
    b.cyl(.018, .028, top - .35, x, (top + .35) / 2, z, STEM, LOOK.matte, 6)
    b.gem(.115, 0, x - .08, top - .17, z + .035, LEAF, LEAF_LOOK, { s: [1.15, .55, .85], rz: .45 })
    b.gem(.11, 0, x + .08, top - .10, z - .03, LEAF_L, LEAF_LOOK, { s: [1.1, .5, .8], rz: -.5, ry: .4 })
    b.gem(.09, 0, x + .01, top - .20, z - .05, LEAF, LEAF_LOOK, { s: [1.2, .5, .75], ry: -.3 })
    for (let k = 0; k < 5; k++) {
      const a = k * 1.2566 + i * .7
      b.gem(.042, 0, x + Math.cos(a) * .048, top, z + Math.sin(a) * .048, petal, ROSE_LOOK, { s: [1.25, 1.05, 1], ry: -a })
    }
    b.gem(.047, 0, x, top + .025, z, pale, ROSE_LOOK, { s: [1, .72, 1], ry: i * .5 })
    b.gem(.04, 0, x + .11, top - .06, z - .07, deep, ROSE_LOOK, { s: [1, 1.35, 1], rz: -.35 })
  }
}

const WOOD = 0xb27a45, WOOD_L = 0xc99862, WOOD_D = 0x7a512f
const RED = 0xc43b32, CREAM = 0xf0e2c8
const WICKER = 0xb9854d, WICKER_L = 0xd0a066, WICKER_D = 0x7c5632
const CRUST = 0xc38a3f, CRUST_LOOK: Look = [.84, 0, 0, 0]

/** Wooden A-frame picnic table, length X ±1.15, depth Z ±1.02; top y=.82, seats y=.48 at z=±.866. */
export function picnicTable(b: Batch, draft: boolean): void {
  if (draft) box(b, 2.3, .065, .76, 0, .7875, 0, WOOD, LOOK.wood)
  else for (let i = 0; i < 4; i++) box(b, 2.3, .065, .184, 0, .7875, (i - 1.5) * .192, i % 2 ? WOOD : WOOD_L, LOOK.wood)
  for (const s of [-1, 1]) {
    if (draft) box(b, 2.3, .055, .308, 0, .4525, s * .866, WOOD_L, LOOK.wood)
    else for (const o of [-.079, .079]) box(b, 2.3, .055, .150, 0, .4525, s * .866 + o, WOOD_L, LOOK.wood)
  }
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) {
      box(b, .085, .899, .07, e * .80, .39, s * .445, WOOD_D, LOOK.wood, { rx: -s * .603 })
      if (!draft) box(b, .11, .06, .19, e * .80, .03, s * .69, WOOD_D, LOOK.wood)
    }
    box(b, .075, .05, 1.84, e * .80, .4075, 0, WOOD_D, LOOK.wood)
    box(b, .09, .08, .64, e * .80, .718, 0, WOOD_D, LOOK.wood)
  }
  if (!draft) for (const s of [-1, 1]) box(b, 1.70, .065, .075, 0, .725, s * .24, WOOD_D, LOOK.wood)
  if (draft) box(b, 1.02, .008, .34, 0, .824, 0, RED, LOOK.matte)
  else for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++)
    box(b, .17, .008, .17, (i - 2.5) * .17, .824, (j - .5) * .17, (i + j) % 2 ? RED : CREAM, LOOK.matte)
  const bx = -.14, bz = -.01, by = .828
  box(b, .46, .18, .30, bx, by + .09, bz, WICKER, LOOK.straw)
  if (!draft) {
    box(b, .48, .035, .32, bx, by + .018, bz, WICKER_D, LOOK.wood)
    box(b, .468, .022, .308, bx, by + .07, bz, WICKER_L, LOOK.straw)
    box(b, .468, .022, .308, bx, by + .12, bz, WICKER_L, LOOK.straw)
  }
  box(b, .50, .04, .34, bx, 1.018, bz, WICKER_L, LOOK.straw)
  if (!draft) box(b, .42, .006, .26, bx, 1.041, bz, 0x3e2a18, LOOK.matte)
  b.ring(.19, .018, bx, 1.10, bz, WICKER_D, LOOK.wood, undefined, draft ? 6 : 12)
  b.gem(.045, draft ? 0 : 1, bx + .06, 1.105, bz + .03, CRUST, CRUST_LOOK, { s: [5.2, .72, .72], ry: .32, rz: .62 })
}
