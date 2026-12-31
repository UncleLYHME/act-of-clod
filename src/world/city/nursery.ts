import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
const { PI } = Math
type P3 = [number, number, number]
type Tone = number
const box = (b: Batch, w: number, h: number, d: number, x: number, y: number, z: number, c: Tone, look: Look = LOOK.wood, bevel = .02, t?: Turn): void => {
  b.box(w, h, d, x, y, z, c, look, bevel, t)
}
const WALNUT = 0x38251a, WALNUT_L = 0x573927, WALNUT_D = 0x21140f
const BRASS = 0xd4a44e, ENAMEL = 0xf2efe5, ENAMEL_D = 0xc7d0c8
const CLAY = 0xc96b42, CLAY_D = 0xa64e30, CLAY_L = 0xe28d5d
const SOIL = 0x34261c, LEAF = 0x3f914d
const CLAY_LOOK: Look = [.78, 0, 0, 0], LEAF_LOOK: Look = [.56, 0, .04, 0]
const POT = [[.55, 0], [.66, .05], [.85, .52], [.96, .84], [1, .89], [1, 1], [.86, 1], [.84, .92]] as const
const pot = (b: Batch, x: number, y: number, z: number, r: number, h: number, tone: Tone): void => {
  b.spin(POT, x, y, z, tone, CLAY_LOOK, 16, { s: [r, h, r] })
  b.cyl(r * .84, r * .84, .02, x, y + h - .03, z, SOIL, LOOK.matte, 14)
}
function potStack(b: Batch, x: number, z: number, count: number, r: number, tones: readonly Tone[]): void {
  const h = r * 1.55
  for (let i = 0; i < count; i++) b.spin(POT, x, .83 + i * h * .22, z, tones[i % tones.length] ?? CLAY, CLAY_LOOK, 12, { s: [r, h, r] })
}
function tinyPot(b: Batch, x: number, y: number, z: number, r: number, h: number, tone: Tone, green: Tone): void {
  pot(b, x, y, z, r, h, tone)
  b.gem(r * .6, 1, x, y + h + r * .52, z, green, LEAF_LOOK, { s: [1.15, 1.55, .42] })
  b.gem(r * .45, 1, x - r * .5, y + h + r * .34, z + r * .15, green, LEAF_LOOK, { s: [1.4, .65, .5], rz: .55 })
  b.gem(r * .43, 1, x + r * .48, y + h + r * .4, z - r * .1, 0x6fb357, LEAF_LOOK, { s: [.7, 1.45, .5], rz: -.55 })
}
/** Dark walnut florist's bench, 2.92 x 1.68 x 1.08 m. Soil anchor (0, 1.04, .205); faucet lip (-.18, 1.5, .205); green lever (-.42, .94, .498). */
export function pottingBench(b: Batch, draft: boolean): void {
  if (draft) {
    box(b, 2.8, .78, .88, 0, .39, -.01, WALNUT)
    box(b, 2.92, .07, 1.08, 0, .8, 0, WALNUT_L)
    box(b, 1.16, .05, .72, 0, .735, .18, ENAMEL, LOOK.gloss)
    box(b, .34, .18, .13, -.43, .92, .43, WALNUT_L)
    box(b, .3, .66, .36, 1.02, 1.2, -.35, WALNUT)
    box(b, .88, .07, .38, 1.02, 1.645, -.35, WALNUT_L)
    b.spin(POT, 0, .76, .205, CLAY, CLAY_LOOK, 12, { s: [.25, .3, .25] })
    b.pipe([[-.66, .84, .205], [-.66, 1.5, .205], [-.5, 1.64, .205], [-.18, 1.54, .205]], .026, BRASS, LOOK.metal, 12)
    b.spin(POT, -1.18, .83, -.22, CLAY, CLAY_LOOK, 10, { s: [.15, .23, .15] })
    b.spin(POT, -1.19, .83, .11, CLAY_D, CLAY_LOOK, 10, { s: [.13, .2, .13] })
    box(b, .15, .046, .04, -.42, .94, .498, 0x4cae58, LOOK.gloss, .014)
    return
  }
  box(b, 2.8, .62, .88, 0, .47, -.01, WALNUT)
  for (const x of [-1.26, 1.26]) for (const z of [-.3, .3]) box(b, .18, .16, .18, x, .08, z, WALNUT_D)
  for (const x of [-1.03, -.35, .35, 1.03]) {
    box(b, .61, .44, .038, x, .43, .438, WALNUT_L)
    box(b, .46, .27, .022, x, .43, .462, WALNUT_D)
    b.ball(.028, x + (x < 0 ? .24 : -.24), .56, .483, BRASS, LOOK.metal)
  }
  for (const [x, w] of [[-.95, .86], [0, 1.04], [.95, .86]] as const) {
    box(b, w, .095, .036, x, .71, .443, WALNUT_L)
    box(b, .22, .028, .026, x, .71, .48, BRASS, LOOK.metal)
  }
  box(b, .88, .06, 1.08, -1.02, .8, 0, WALNUT_L)
  box(b, .88, .06, 1.08, 1.02, .8, 0, WALNUT_L)
  box(b, 1.16, .06, .38, 0, .8, -.35, WALNUT_L)
  box(b, 1.16, .05, .72, 0, .735, .18, ENAMEL, LOOK.gloss, .012)
  box(b, 1.16, .13, .05, 0, .665, .515, ENAMEL, LOOK.gloss)
  for (const x of [-.562, .562]) box(b, .036, .028, .7, x, .773, .18, ENAMEL, LOOK.gloss, .01)
  box(b, 1.16, .026, .034, 0, .772, .518, ENAMEL, LOOK.gloss, .01)
  for (const x of [-.42, -.34, .34, .42]) box(b, .018, .008, .4, x, .763, .12, ENAMEL_D, LOOK.gloss, .004)
  pot(b, 0, .76, .205, .25, .3, CLAY)
  box(b, .22, .24, .075, -.42, .88, .432, WALNUT_L)
  b.cyl(.055, .055, .018, -.42, .94, .478, BRASS, LOOK.metal, 14, { rx: PI / 2 })
  box(b, .15, .046, .04, -.42, .94, .498, 0x4cae58, LOOK.gloss, .014)
  b.ball(.022, -.485, .94, .498, BRASS, LOOK.metal)
  b.pipe([[-.66, .84, .205], [-.66, 1.46, .205], [-.655, 1.57, .205], [-.61, 1.635, .205], [-.52, 1.65, .205], [-.41, 1.65, .205], [-.31, 1.625, .205], [-.235, 1.575, .205], [-.18, 1.535, .205]], .026, BRASS, LOOK.metal, 18)
  b.cyl(.026, .036, .045, -.18, 1.5225, .205, BRASS, LOOK.metal, 14)
  b.cyl(.06, .068, .03, -.66, .845, .205, BRASS, LOOK.metal, 16)
  b.cyl(.018, .018, .085, -.66, .9, .205, BRASS, LOOK.metal, 10)
  box(b, .14, .026, .03, -.66, .948, .205, BRASS, LOOK.metal, .01)
  box(b, .03, .024, .12, -.66, .948, .205, BRASS, LOOK.metal, .01)
  b.pipe([[-.8, .83, .03], [-.8, .93, .03], [-.79, .985, .03], [-.755, 1.005, .03], [-.72, .985, .03], [-.71, .95, .03]], .017, BRASS, LOOK.metal, 12)
  b.cyl(.017, .024, .035, -.71, .9325, .03, BRASS, LOOK.metal, 10)
  b.cyl(.038, .044, .02, -.8, .84, .03, BRASS, LOOK.metal, 12)
  box(b, .09, .022, .024, -.8, .9, .03, BRASS, LOOK.metal, .008)
  box(b, .82, .74, .03, 1.02, 1.22, -.5, 0x6f8c78, LOOK.matte, .012)
  for (const x of [.625, 1.415]) box(b, .055, .78, .34, x, 1.22, -.35, WALNUT)
  box(b, .88, .07, .38, 1.02, 1.645, -.35, WALNUT_L)
  box(b, .88, .014, .022, 1.02, 1.612, -.168, BRASS, LOOK.metal, .006)
  box(b, .84, .05, .34, 1.02, 1.065, -.35, WALNUT_L)
  box(b, .84, .05, .34, 1.02, 1.335, -.35, WALNUT_L)
  for (const [i, x] of [.79, .99, 1.19].entries()) b.spin(POT, x, 1.09, -.31, i === 1 ? CLAY_D : CLAY, CLAY_LOOK, 10, { s: [.072, .095, .072] })
  tinyPot(b, .96, 1.36, -.31, .078, .1, CLAY, LEAF)
  potStack(b, -1.18, -.22, 3, .15, [CLAY, CLAY_D, CLAY_L])
  potStack(b, -.85, -.29, 3, .12, [CLAY_D, CLAY, CLAY_L])
  potStack(b, -1.19, .11, 2, .13, [CLAY, CLAY_D])
  potStack(b, -.88, .2, 2, .095, [CLAY_L, CLAY])
}

/** Stepped teal-and-teak plant theatre, 2.27 x 2.10 x 1.05 m, with palm, broad leaves, trailing vines and calathea. */
export function fernStand(b: Batch, draft: boolean): void {
  const OAK = 0xc08649, TEAL = 0x205e55
  if (draft) {
    box(b, 2.27, .14, .46, 0, .41, .295, OAK, LOOK.wood, .04)
    box(b, 1.64, .14, .44, -.27, .93, -.03, OAK, LOOK.wood, .04)
    box(b, 1.2, .14, .45, .26, 1.47, -.3, OAK, LOOK.wood, .04)
    box(b, 1.86, .34, .34, 0, .17, .295, TEAL)
    box(b, 1.1, .4, .34, -.27, .66, 0, TEAL)
    box(b, .82, .4, .28, .26, 1.2, -.25, TEAL)
    b.spin(POT, .26, 1.54, -.3, CLAY, CLAY_LOOK, 10, { s: [.21, .25, .21] })
    b.spin(POT, -.56, 1, -.04, CLAY_D, CLAY_LOOK, 10, { s: [.2, .3, .2] })
    b.spin(POT, .52, .48, .29, CLAY_L, CLAY_LOOK, 10, { s: [.205, .27, .205] })
    b.ball(.24, .26, 1.86, -.3, LEAF, LEAF_LOOK, { s: [1.05, 1, .8] })
    b.ball(.3, -.56, 1.5, -.04, 0x2e8246, LEAF_LOOK, { s: [1.3, .9, 1.1] })
    b.ball(.25, .52, .85, .28, 0x62b85a, LEAF_LOOK, { s: [1.3, .8, .9] })
    return
  }
  box(b, 2.27, .14, .46, 0, .41, .295, OAK, LOOK.wood, .04)
  box(b, 1.64, .14, .44, -.27, .93, -.03, OAK, LOOK.wood, .04)
  box(b, 1.2, .14, .45, .26, 1.47, -.3, OAK, LOOK.wood, .04)
  box(b, 1.86, .27, .34, 0, .205, .295, TEAL)
  box(b, 1.1, .4, .34, -.27, .66, 0, TEAL)
  box(b, .82, .4, .28, .26, 1.2, -.25, TEAL)
  for (const x of [-.78, .78]) for (const z of [.2, .4]) box(b, .17, .07, .16, x, .035, z, BRASS, LOOK.metal, .015)
  box(b, 1.72, .045, .022, 0, .195, .474, BRASS, LOOK.metal, .008)
  box(b, .92, .045, .022, -.27, .71, .18, BRASS, LOOK.metal, .008)
  box(b, .66, .045, .022, .26, 1.23, -.102, BRASS, LOOK.metal, .008)
  pot(b, .26, 1.54, -.3, .21, .25, CLAY)
  pot(b, -.56, 1, -.04, .2, .3, CLAY_D)
  pot(b, .52, .48, .29, .205, .27, CLAY_L)
  pot(b, -.62, .48, .27, .16, .22, CLAY)
  b.pipe([[.26, 1.73, -.3], [.23, 1.8, -.3], [.29, 1.86, -.3], [.26, 1.93, -.3]], .036, 0x8b5b35, LOOK.wood, 10)
  b.ball(.07, .26, 1.93, -.3, 0x6d8c3a, LEAF_LOOK)
  b.ball(.045, .21, 1.92, -.25, 0x6a4228, LOOK.wood)
  b.ball(.04, .3, 1.9, -.26, 0x744a2d, LOOK.wood)
  b.ball(.07, .26, 2.03, -.3, 0x86bf55, LEAF_LOOK, { ry: .4, s: [.62, 1, 2.4] })
  for (const [a, k] of [[-1.45, .95], [-.72, 1.05], [0, 1], [.72, 1.05], [1.45, .95], [PI, .36]] as const) {
    b.at(.26, 1.93, -.3, a, () => {
      b.pipe([[0, 0, 0], [0, .09 * k, .1 * k], [0, .105 * k, .23 * k], [0, .04 * k, .36 * k], [0, -.1 * k, .46 * k]], .013 * k, 0x4f8d3e, LOOK.matte, 8)
      for (let j = 0; j < 4; j++) {
        const side = j % 2 === 0 ? -1 : 1, row = j >> 1, z = (.19 + row * .105) * k, y = (.1 - row * .045) * k
        b.gem(.075 * k, 0, side * .055 * k, y, z, j === 0 ? 0x4e9a45 : j === 1 ? 0x6fb24b : row === 0 ? 0x3e8240 : 0x5ba34a, LEAF_LOOK, { rx: .25 - row * .5, ry: side * .6, rz: side * .25, s: [.7, .15, 2.05] })
      }
    })
  }
  b.pipe([[-.56, 1.26, -.04], [-.56, 1.42, -.04], [-.56, 1.52, -.04]], .028, 0x3b6f3a, LOOK.matte, 10)
  for (const [a, k, col] of [[-1.72, .86, 0x246f40], [-1.08, 1, 0x2e8246], [-.38, 1.1, 0x3a9450], [.36, 1.02, 0x2b7c43], [1.12, .92, 0x4aa257], [1.95, .78, 0x236b3d]] as const) {
    b.at(-.56, 1.4, -.04, a, () => {
      b.pipe([[0, 0, 0], [0, .16 * k, .06 * k], [0, .31 * k, .15 * k], [0, .4 * k, .25 * k]], .016, 0x3f7f3e, LOOK.matte, 8)
      b.ball(.14 * k, 0, .47 * k, .34 * k, col, LEAF_LOOK, { rx: -.55, s: [.78, .12, 1.25] })
      b.gem(.045 * k, 0, 0, .485 * k, .35 * k, 0x8fc866, LEAF_LOOK, { rx: -.55, s: [.42, .18, 3.2] })
    })
  }
  const vines = [
    [[0, .25, 0], [.02, .23, .1], [.04, .14, .18], [.06, 0, .205], [.06, -.16, .21], [.06, -.32, .2]],
    [[-.01, .25, 0], [-.07, .23, .09], [-.13, .14, .16], [-.19, .01, .18], [-.24, -.15, .185], [-.27, -.31, .18]],
    [[.02, .25, 0], [.09, .23, .09], [.16, .14, .15], [.22, .01, .175], [.28, -.14, .18], [.33, -.3, .17]],
    [[.03, .24, 0], [.11, .25, .05], [.19, .21, .1], [.26, .13, .13], [.33, .04, .14], [.39, -.04, .13]],
  ] as const
  const trailTones = [0x3d9b4c, 0x62b85a, 0x8bcc62, 0x2f814b] as const
  for (const [i, pts] of vines.entries()) {
    b.pipe(pts.map(([dx, dy, dz]) => [.52 + dx, .48 + dy, .29 + dz] as P3), .011, 0x4b8a3d, LOOK.matte, 8)
    for (const [j, [dx, dy, dz]] of pts.slice(2).entries()) {
      b.ball(.042 + j * .003, .52 + dx, .48 + dy, .29 + dz, trailTones[(i + j) % trailTones.length] ?? LEAF, LEAF_LOOK, { rz: (i % 2 ? -.5 : .5) + j * .25, s: [.95, 1.2, .22] })
    }
  }
  for (const [dx, dy, dz, tone] of [[-.09, .25, -.01, 0x2f814b], [0, .29, -.03, 0x62b85a], [.1, .25, .01, 0x8bcc62]] as const) {
    b.ball(.05, .52 + dx, .48 + dy, .29 + dz, tone, LEAF_LOOK, { rx: -.35, rz: dx * 4, s: [.85, 1.35, .24] })
  }
  for (const [a, k, col] of [[-.95, .78, 0x2f7d47], [-.48, .94, 0x3e8f4f], [0, 1.04, 0x4aa257], [.5, .96, 0x35854a], [.98, .82, 0x2a7442]] as const) {
    b.at(-.62, .68, .27, a, () => {
      b.pipe([[0, 0, 0], [0, .14 * k, .035 * k], [0, .27 * k, .095 * k]], .011, 0x3f7f3e, LOOK.matte, 7)
      b.ball(.085 * k, 0, .31 * k, .13 * k, col, LEAF_LOOK, { rx: -.35, s: [.8, .12, 1.25] })
      b.gem(.032 * k, 0, 0, .322 * k, .14 * k, 0xc1dc8d, LEAF_LOOK, { rx: -.35, s: [.36, .18, 3] })
    })
  }
}
