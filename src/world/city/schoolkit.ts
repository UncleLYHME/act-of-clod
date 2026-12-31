import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
const { PI, sin, cos } = Math, TAU = PI * 2

const box = (b: Batch, w: number, h: number, d: number, x: number, y: number, z: number, c: number, look: Look = LOOK.paint, bevel = .01, t?: Turn) => b.box(w, h, d, x, y, z, c, look, bevel, t)
const paper = (b: Batch, w: number, h: number, x: number, y: number, z: number, c: number, rz = 0) => box(b, w, h, .008, x, y, z, c, LOOK.matte, .003, { rz })
const disc = (b: Batch, r: number, x: number, y: number, z: number, c: number, look: Look = LOOK.matte) => b.cyl(r, r, .008, x, y, z, c, look, 14, { rx: PI / 2 })
const tri = (b: Batch, r: number, x: number, y: number, z: number, c: number, flip = false) => b.cyl(r, r, .008, x, y, z, c, LOOK.matte, 3, flip ? { rx: PI / 2, ry: PI } : { rx: PI / 2 })
const pin = (b: Batch, x: number, y: number, c: number) => b.cyl(.012, .012, .014, x, y, .034, c, LOOK.metal, 8, { rx: PI / 2 })
const hoop = (b: Batch, r: number, tube: number, x: number, y: number, z: number, c: number) => b.ring(r, tube, x, y, z, c, LOOK.matte, {}, 24)
const MAPLE = 0xd9b178, TURQ = 0x279a96, TRAY = 0x2d8380, STEEL = 0xbcc7c8, RUBBER = 0x2e3335
const PAPER = 0xf7f1df, INK = 0x2c3033, COVER = 0xd96550, PENCIL = 0xf2c14e, TIP = 0x2a2b2c, ERASER = 0xeb8d9e, SLEEVE = 0x4c8fc4
const TEAL = 0x3a8584, TEAL_D = 0x245b5c, TEAL_L = 0x4d9996, SLOT = 0x16393b, GOLD = 0xd7a94e, WHITE = 0xf4efe1
const CORK = 0xb98b5d, SKY = 0x8ccfe8, SUN = 0xf5c445, CORAL = 0xef7f67, ORANGE = 0xf39a3d, GREEN = 0x79b85a, GREEN_D = 0x3f7f4a
const PINK = 0xf2a8bb, PINK_BG = 0xf4c9d5, LILAC = 0xcdb8e8, INDIGO = 0x3b4a88, NIGHT = 0x2f4270, MINT = 0xaad9bd, PEACH = 0xf3b57f, CLOUD = 0xe8eff1
/** Maple-topped school desk, bent steel frame, open tray, workbook, pencil and eraser; 1.16 x .68 x .882 m. */
export function pupilDesk(b: Batch, draft: boolean): void {
  if (draft) {
    box(b, 1.16, .028, .68, 0, .752, 0, MAPLE, LOOK.wood, .012)
    box(b, 1.16, .028, .016, 0, .752, -.332, TURQ, LOOK.gloss, .004)
    box(b, .98, .11, .44, 0, .695, -.04, TRAY, LOOK.paint, .012)
    for (const x of [-.475, .475]) box(b, .05, .704, .54, x, .352, 0, STEEL, LOOK.metal, .012)
    box(b, .54, .012, .32, -.115, .772, -.02, COVER, LOOK.gloss, .004)
    box(b, .232, .024, .295, -.241, .792, -.02, PAPER, LOOK.matte, .006)
    const w = .232, t = .012, a = PI / 9, hy = .882 - (w * sin(a) + t * cos(a))
    box(b, w, t, .295, -.105 + (w / 2) * cos(a) - (t / 2) * sin(a), hy + (w / 2) * sin(a) + (t / 2) * cos(a), -.02, PAPER, LOOK.matte, .003, { rz: a })
    b.cyl(.011, .011, .17, .27, .778, -.16, PENCIL, LOOK.gloss, 8, { rz: -PI / 2 })
    box(b, .078, .03, .05, .40, .782, .12, ERASER, LOOK.rubber, .008)
    return
  }
  box(b, 1.16, .028, .68, 0, .752, 0, MAPLE, LOOK.wood, .012)
  box(b, 1.16, .028, .016, 0, .752, -.332, TURQ, LOOK.gloss, .004)
  for (const x of [-.572, .572]) box(b, .016, .028, .648, x, .752, 0, TURQ, LOOK.gloss, .004)
  for (const x of [-.475, .475]) {
    b.pipe([[x, .022, -.255], [x, .10, -.25], [x, .60, -.21], [x, .716, -.15], [x, .716, .15], [x, .60, .21], [x, .10, .25], [x, .022, .255]], .022, STEEL, LOOK.metal, 12)
    box(b, .046, .022, .56, x, .011, 0, RUBBER, LOOK.rubber, .008)
  }
  for (const z of [-.16, .16]) b.cyl(.016, .016, .95, 0, .70, z, STEEL, LOOK.metal, 10, { rz: PI / 2 })
  box(b, 1, .03, .44, 0, .68, -.04, TRAY, LOOK.paint, .012)
  box(b, 1, .075, .025, 0, .705, -.2475, TRAY, LOOK.paint, .01)
  for (const x of [-.4875, .4875]) box(b, .025, .075, .44, x, .705, -.04, TRAY, LOOK.paint, .01)
  box(b, .54, .012, .32, -.115, .772, -.02, COVER, LOOK.gloss, .004)
  box(b, .02, .018, .30, -.115, .786, -.02, TRAY, LOOK.gloss, .004)
  box(b, .232, .024, .295, -.241, .792, -.02, PAPER, LOOK.matte, .006)
  const w = .232, t = .012, a = PI / 9, hy = .882 - (w * sin(a) + t * cos(a))
  box(b, w, t, .295, -.105 + (w / 2) * cos(a) - (t / 2) * sin(a), hy + (w / 2) * sin(a) + (t / 2) * cos(a), -.02, PAPER, LOOK.matte, .003, { rz: a })
  b.cyl(.011, .011, .17, .27, .778, -.16, PENCIL, LOOK.gloss, 8, { rz: -PI / 2 })
  b.cyl(.001, .011, .023, .3665, .778, -.16, MAPLE, LOOK.matte, 8, { rz: -PI / 2 })
  b.cyl(.0008, .0035, .014, .385, .778, -.16, TIP, LOOK.matte, 6, { rz: -PI / 2 })
  box(b, .078, .03, .05, .40, .782, .12, ERASER, LOOK.rubber, .008)
  box(b, .05, .031, .053, .40, .783, .12, SLEEVE, LOOK.paint, .006)
}
/** Six muted-teal vented lockers with gold/white fittings and magnets; 2.48 x .53 x 1.94 m. */
export function lockers(b: Batch, draft: boolean): void {
  const bay = 2.48 / 6
  if (draft) {
    box(b, 2.48, 1.94, .50, 0, .97, -.015, TEAL_D, LOOK.paint, .02)
    for (let k = 0; k < 6; k++) box(b, .392, 1.72, .024, (k - 2.5) * bay, 1.01, .244, TEAL, LOOK.paint, .012)
    box(b, 2.46, .025, .012, 0, .105, .238, GOLD, LOOK.metal, .004)
    b.cyl(.026, .026, .012, -.82, 1.38, .259, CORAL, LOOK.paint, 10, { rx: PI / 2 })
    b.cyl(.026, .026, .012, .42, 1.30, .259, SUN, LOOK.paint, 10, { rx: PI / 2 })
    return
  }
  box(b, 2.48, 1.82, .50, 0, .99, -.015, TEAL_D, LOOK.paint, .015)
  box(b, 2.48, .04, .50, 0, 1.92, -.015, TEAL, LOOK.paint, .012)
  box(b, 2.42, .08, .44, 0, .04, -.035, SLOT, LOOK.paint, .01)
  box(b, 2.46, .016, .010, 0, 1.896, .231, GOLD, LOOK.metal, .004)
  box(b, 2.42, .014, .012, 0, .07, .190, GOLD, LOOK.metal, .004)
  for (const x of [-1.227, 1.227]) box(b, .026, 1.72, .022, x, 1.01, .243, TEAL_L, LOOK.paint, .008)
  for (let k = 0; k < 6; k++) {
    const x = (k - 2.5) * bay
    box(b, .392, 1.72, .024, x, 1.01, .244, TEAL, LOOK.paint, .012)
    for (const y of [1.78, 1.735, 1.69, .34, .295, .25]) box(b, .22, .018, .009, x, y, .2605, SLOT, LOOK.rubber, .003)
    box(b, .224, .082, .007, x, 1.595, .2595, GOLD, LOOK.metal, .004)
    box(b, .19, .052, .008, x, 1.595, .261, WHITE, LOOK.matte, .004)
    box(b, .04, .085, .008, x + .145, 1.14, .2595, SLOT, LOOK.metal, .004)
    b.cyl(.017, .017, .012, x + .145, 1.14, .259, GOLD, LOOK.metal, 10, { rx: PI / 2 })
    for (const y of [1.78, 1.01, .24]) box(b, .018, .075, .008, x - .1825, y, .2595, GOLD, LOOK.metal, .004)
  }
  for (const [x, y, c] of [[-.98, 1.34, CORAL], [-1.08, 1.43, SUN], [-.64, 1.30, SKY], [-.14, 1.42, GREEN], [.66, 1.33, LILAC], [.99, 1.41, PINK]] as const) {
    b.cyl(.026, .026, .012, x, y, .259, c, LOOK.paint, 10, { rx: PI / 2 })
  }
}
/** Maple-framed cork display board with turquoise fillet and layered cut-paper art; 3.68 x .085 x 1.56 m. */
export function classArt(b: Batch, draft: boolean): void {
  if (draft) {
    box(b, 3.68, 1.56, .06, 0, .78, -.0125, MAPLE, LOOK.wood, .012)
    box(b, 3.50, 1.38, .012, 0, .78, .003, CORK, LOOK.matte, .004)
    for (const [x, y, w, h, c, rz] of [[-1.36, 1.12, .56, .52, SKY, -.05], [-.46, 1.13, .62, .52, PAPER, .04], [.43, 1.12, .50, .52, PINK_BG, -.05], [1.33, 1.12, .48, .54, NIGHT, .04], [-1.08, .43, 1.30, .40, GREEN, .02], [.65, .43, 2.10, .40, PEACH, -.015]] as const) {
      paper(b, w, h, x, y, .013, c, rz)
    }
    disc(b, .17, -1.36, 1.15, .019, SUN)
    hoop(b, .20, .0205, -.46, 1.16, .022, CORAL)
    return
  }
  box(b, 3.50, 1.38, .05, 0, .78, -.0175, CORK, LOOK.matte, .006)
  box(b, 3.68, .09, .06, 0, 1.515, -.0125, MAPLE, LOOK.wood, .012)
  box(b, 3.68, .09, .06, 0, .045, -.0125, MAPLE, LOOK.wood, .012)
  for (const x of [-1.795, 1.795]) box(b, .09, 1.38, .06, x, .78, -.0125, MAPLE, LOOK.wood, .012)
  for (const y of [1.459, .101]) box(b, 3.50, .022, .014, 0, y, .022, TURQ, LOOK.gloss, .004)
  for (const x of [-1.739, 1.739]) box(b, .022, 1.336, .014, x, .78, .022, TURQ, LOOK.gloss, .004)
  paper(b, .54, .52, -1.36, 1.12, .012, SKY, -.05)
  disc(b, .165, -1.36, 1.15, .018, SUN)
  hoop(b, .175, .018, -1.36, 1.15, .022, ORANGE)
  paper(b, .036, .095, -1.36, 1.375, .018, SUN)
  paper(b, .036, .095, -1.36, .925, .018, SUN)
  paper(b, .095, .036, -1.60, 1.15, .018, SUN)
  paper(b, .095, .036, -1.12, 1.15, .018, SUN)
  disc(b, .065, -1.50, 1.02, .030, CLOUD)
  disc(b, .065, -1.39, 1.04, .030, CLOUD)
  pin(b, -1.36, 1.36, GOLD)
  paper(b, .62, .52, -.46, 1.13, .012, PAPER, .04)
  hoop(b, .205, .0205, -.46, 1.16, .022, CORAL)
  hoop(b, .147, .018, -.46, 1.16, .020, SUN)
  hoop(b, .09, .018, -.46, 1.16, .020, TURQ)
  paper(b, .54, .16, -.46, .94, .028, CLOUD)
  disc(b, .065, -.62, .995, .031, CLOUD)
  disc(b, .065, -.30, .995, .031, CLOUD)
  pin(b, -.72, 1.34, GOLD)
  pin(b, -.20, 1.34, CORAL)
  paper(b, .50, .52, .43, 1.12, .012, PINK_BG, -.05)
  paper(b, .032, .24, .43, 1.00, .017, GREEN_D)
  paper(b, .14, .055, .35, 1.00, .021, GREEN, .6)
  paper(b, .14, .055, .51, 1.00, .021, GREEN, -.6)
  for (let k = 0; k < 5; k++) {
    const a = PI / 2 + (k * TAU) / 5
    disc(b, .078, .43 + cos(a) * .09, 1.20 + sin(a) * .09, .024, k % 2 ? CORAL : PAPER)
  }
  disc(b, .07, .43, 1.20, .029, SUN)
  pin(b, .26, 1.34, GOLD)
  paper(b, .48, .54, 1.33, 1.12, .012, NIGHT, .04)
  paper(b, .12, .25, 1.33, 1.10, .018, PAPER)
  paper(b, .105, .105, 1.33, 1.255, .018, CORAL, PI / 4)
  paper(b, .075, .12, 1.248, .985, .018, ORANGE, -.45)
  paper(b, .075, .12, 1.412, .985, .018, ORANGE, .45)
  disc(b, .06, 1.33, .925, .021, SUN)
  disc(b, .036, 1.33, 1.14, .024, SKY)
  pin(b, 1.16, 1.34, GOLD)
  pin(b, 1.50, 1.34, WHITE)
  paper(b, .54, .44, -1.33, .44, .012, INDIGO, .05)
  tri(b, .145, -1.38, .46, .018, SUN)
  tri(b, .145, -1.38, .46, .023, CORAL, true)
  tri(b, .07, -1.14, .35, .024, WHITE)
  tri(b, .07, -1.14, .35, .029, PINK, true)
  paper(b, .50, .09, -1.33, .265, .017, GREEN)
  pin(b, -1.56, .61, GOLD)
  pin(b, -1.10, .61, SKY)
  paper(b, .52, .46, -.43, .44, .012, MINT, -.04)
  paper(b, .03, .24, -.43, .36, .017, GREEN_D)
  paper(b, .13, .05, -.50, .385, .021, GREEN, .6)
  paper(b, .13, .05, -.36, .385, .021, GREEN, -.6)
  for (let k = 0; k < 5; k++) {
    const a = PI / 2 + (k * TAU) / 5
    disc(b, .062, -.43 + cos(a) * .073, .52 + sin(a) * .073, .024, k % 2 ? CORAL : WHITE)
  }
  disc(b, .052, -.43, .52, .029, SUN)
  pin(b, -.62, .62, GOLD)
  paper(b, .52, .44, .45, .44, .012, LILAC, .04)
  paper(b, .17, .115, .36, .50, .017, CORAL, .42)
  paper(b, .17, .115, .54, .50, .017, CORAL, -.42)
  paper(b, .14, .09, .38, .36, .017, SUN, -.48)
  paper(b, .14, .09, .52, .36, .017, SUN, .48)
  paper(b, .036, .20, .45, .44, .025, INK)
  disc(b, .024, .35, .50, .026, WHITE)
  disc(b, .024, .55, .50, .026, WHITE)
  pin(b, .24, .61, GOLD)
  pin(b, .66, .61, WHITE)
  paper(b, .52, .44, 1.33, .44, .012, PEACH, -.05)
  disc(b, .15, 1.33, .42, .018, TURQ)
  disc(b, .082, 1.33, .365, .024, WHITE)
  disc(b, .052, 1.26, .485, .024, WHITE)
  disc(b, .052, 1.40, .485, .024, WHITE)
  disc(b, .021, 1.26, .485, .030, INK)
  disc(b, .021, 1.40, .485, .030, INK)
  paper(b, .054, .054, 1.33, .43, .028, SUN, PI / 4)
  paper(b, .07, .075, 1.205, .55, .024, TURQ, .45)
  paper(b, .07, .075, 1.455, .55, .024, TURQ, -.45)
  pin(b, 1.15, .60, GOLD)
}
