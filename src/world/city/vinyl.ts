import type { Batch } from '../../gfx/batch.ts'
import { LOOK, PATTERN, type Look } from '../../gfx/surface.ts'

const WOOD = 0x8a5a36, WOOD_D = 0x4a2c1c, WOOD_L = 0xb27c4b
const BRASS = 0xc79a45, CREAM = 0xf2e3c2, INK = 0x272320, BLACK = 0x0a0a0c
const WALNUT = 0x6b452a, WALNUT_D = 0x3b251b
const SLEEVE_COLS = [0x2e7d7a, 0xd8a13a, 0xc95f4a, 0x3c5a8a, 0x7a4a86, 0x3f7a55, 0xe6d2a8, 0x2f3542, 0xb85c7a, 0x4a8f8a] as const
const SLEEVE_PAT = [PATTERN.stripes, PATTERN.checks, PATTERN.dots, PATTERN.diamonds, PATTERN.waves, PATTERN.squares, PATTERN.zigzag, PATTERN.stars] as const
const sleeveLook = (i: number): Look => [0.62, 0, 0, SLEEVE_PAT[i % SLEEVE_PAT.length]!]
const CLOTH: Look = [0.9, 0, 0, PATTERN.checks]

/** Wooden record crate, 1.9 x 1.02 x 1.31, three horizontal bins facing +Z. */
export function recordBin(b: Batch, draft: boolean): void {
  if (draft) {
    b.box(1.9, .12, 1.02, 0, .06, 0, WOOD_D, LOOK.wood, .025)
    b.box(1.82, .30, .94, 0, .27, 0, WOOD, LOOK.wood, .02)
    b.box(1.9, .07, 1.02, 0, 1.275, 0, WOOD_L, LOOK.wood, .025)
    b.box(1.82, 1.12, .05, 0, .68, -.485, WOOD_D, LOOK.wood, 0)
    const cols = [0x2e7d7a, 0xd8a13a, 0xc95f4a]
    for (let r = 0; r < 3; r++) b.box(1.5, .22, .03, 0, [.55, .825, 1.105][r]!, .35, cols[r]!, LOOK.matte, 0)
    return
  }
  // plinth, cap, cheeks, back and chunky lower cabinet
  b.box(1.9, .12, 1.02, 0, .06, 0, WOOD_D, LOOK.wood, .025)
  b.box(1.9, .07, 1.02, 0, 1.275, 0, WOOD_L, LOOK.wood, .025)
  for (const e of [-1, 1]) b.box(.08, 1.12, 1.0, e * .91, .68, 0, WOOD, LOOK.wood, .02)
  b.box(1.74, 1.12, .04, 0, .68, -.485, WOOD_D, LOOK.wood, 0)
  b.box(1.82, .30, .94, 0, .27, 0, WOOD_D, LOOK.wood, .025)
  b.box(1.5, .16, .03, 0, .28, .48, WOOD, LOOK.wood, .012)
  for (const e of [-1, 1]) b.cyl(.012, .012, .12, e * .24, .28, .497, BRASS, LOOK.metal, 8, { rz: Math.PI / 2 })
  // chunky shelf slabs and front lips
  for (const y of [.69, .97]) {
    b.box(1.74, .035, .94, 0, y, -.02, WOOD_D, LOOK.wood, .01)
    b.box(1.74, .055, .05, 0, y, .465, WOOD, LOOK.wood, .012)
  }
  const ROW = [.55, .825, 1.105], XS = [-.705, -.455, -.125, .125, .455, .705]
  // dividers: two per row
  for (let r = 0; r < 3; r++) for (const e of [-1, 1]) b.box(.035, .235, .84, e * .29, ROW[r]!, -.02, WOOD, LOOK.wood, .012)
  // square sleeves facing +Z, patterned and colourful
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) {
    const k = r * 6 + i, x = XS[i]!, y = ROW[r]! + ((k % 3) - 1) * .004, z = .36 + (k % 2 ? .006 : -.006)
    const rz = ((k % 5) - 2) * .012
    b.box(.23, .23, .022, x, y, z, SLEEVE_COLS[k % SLEEVE_COLS.length]!, sleeveLook(k), .008, { rz })
    const ac = SLEEVE_COLS[(k + 4) % SLEEVE_COLS.length]!
    if (k % 2) b.box(.105, .105, .008, x, y, z + .013, ac, LOOK.matte, 0, { rz })
    else b.cyl(.052, .052, .008, x, y, z + .013, ac, LOOK.matte, 12, { rx: Math.PI / 2 })
  }
  // wooden category cards on the lower cabinet and shelf lips
  for (let r = 0; r < 3; r++) for (const x of [-.58, 0, .58]) {
    const z = r === 0 ? .478 : .492
    b.box(.20, .06, .012, x, [.395, .69, .97][r]!, z, CREAM, LOOK.matte, .008)
    b.box(.13, .012, .006, x, [.395, .69, .97][r]!, z + .008, INK, LOOK.matte, 0)
  }
}

/** Midcentury walnut sound system, 2.38 x .94 x 1.25, on tapered legs. */
export function listeningPost(b: Batch, draft: boolean): void {
  if (draft) {
    b.box(2.38, .74, .92, 0, .71, 0, WALNUT, LOOK.wood, .04)
    for (const x of [-1.02, 1.02]) for (const z of [-.34, .34]) b.cyl(.06, .032, .34, x, .17, z, WALNUT_D, LOOK.wood, 8)
    b.cyl(.33, .33, .02, 0, 1.09, .05, BLACK, LOOK.rubber, 20)
    b.cyl(.045, .045, .012, .25, .90, .471, 0xd98c3f, LOOK.gloss, 12, { rx: Math.PI / 2 })
    b.cyl(.055, .06, .17, .50, 1.165, -.30, BRASS, LOOK.metal, 10)
    return
  }
  // cabinet, back and front baffle
  b.box(2.38, .68, .90, 0, .68, 0, WALNUT, LOOK.wood, .045)
  b.box(2.26, .58, .008, 0, .68, -.459, WALNUT_D, LOOK.wood, 0)
  b.box(2.26, .50, .02, 0, .68, .455, WALNUT_D, LOOK.wood, .01)
  // top frame around the turntable well
  b.box(.78, .10, .90, -.80, 1.07, 0, WOOD_L, LOOK.wood, .018)
  b.box(.78, .10, .90, .80, 1.07, 0, WOOD_L, LOOK.wood, .018)
  b.box(.82, .10, .11, 0, 1.07, -.395, WOOD_L, LOOK.wood, .018)
  b.box(.82, .10, .05, 0, 1.07, .425, WOOD_L, LOOK.wood, .018)
  b.box(.82, .06, .74, 0, 1.05, .03, WALNUT_D, LOOK.wood, 0)
  // bare black platter: top exactly y = 1.10, r = .33 at x 0, z .05
  b.cyl(.33, .33, .02, 0, 1.09, .05, BLACK, LOOK.rubber, 28)
  // brass tonearm, counterweight, head and cartridge
  b.cyl(.065, .065, .08, .50, 1.16, -.30, BRASS, LOOK.metal, 14)
  b.cyl(.04, .05, .05, .50, 1.225, -.30, BRASS, LOOK.metal, 14)
  b.cyl(.034, .034, .10, .50, 1.16, -.37, BRASS, LOOK.metal, 12, { rx: Math.PI / 2 })
  b.pipe([[.50, 1.18, -.27], [.42, 1.195, -.18], [.27, 1.18, -.01], [.14, 1.15, .15]], .018, BRASS, LOOK.metal, 14)
  b.box(.085, .032, .16, .125, 1.142, .185, BRASS, LOOK.metal, .012, { ry: -.38 })
  b.box(.055, .018, .07, .122, 1.12, .19, BLACK, LOOK.gloss, .006, { ry: -.38 })
  // twin speakers: cloth discs, brass rings, horizontal grille bars
  for (const e of [-1, 1]) {
    const x = e * .68, y = .64
    b.cyl(.20, .20, .018, x, y, .46, 0x3b2d24, CLOTH, 18, { rx: Math.PI / 2 })
    b.ring(.212, .018, x, y, .458, BRASS, LOOK.metal, undefined, 18)
    const dy = [-.12, -.04, .04, .12], sw = [.32, .385, .385, .32]
    for (let i = 0; i < 4; i++) b.box(sw[i]!, .014, .014, x, y + dy[i]!, .466, BRASS, LOOK.metal, .004)
  }
  // tapered legs with brass ferrules
  for (const x of [-1.02, 1.02]) for (const z of [-.34, .34]) {
    b.cyl(.06, .032, .34, x, .17, z, WALNUT_D, LOOK.wood, 10)
    b.cyl(.04, .04, .03, x, .015, z, BRASS, LOOK.metal, 10)
  }
  // control band: knobs, play button, tuning dial
  for (const x of [-.50, -.32, -.14]) {
    b.cyl(.042, .042, .02, x, .90, .466, INK, LOOK.gloss, 14, { rx: Math.PI / 2 })
    b.box(.008, .028, .004, x, .912, .475, BRASS, LOOK.metal, 0)
  }
  b.ring(.058, .008, .25, .90, .468, BRASS, LOOK.metal, undefined, 18)
  b.cyl(.045, .045, .012, .25, .90, .471, 0xd98c3f, LOOK.gloss, 16, { rx: Math.PI / 2 })
  b.box(.40, .085, .016, .58, .90, .458, CREAM, LOOK.matte, .006)
  b.box(.30, .034, .008, .58, .90, .468, INK, LOOK.matte, 0)
  b.box(.008, .05, .008, .50, .90, .473, BRASS, LOOK.metal, 0)
}
