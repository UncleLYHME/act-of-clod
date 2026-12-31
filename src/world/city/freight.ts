import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const TEAL = 0x177d86, DEEP = 0x12545f, GOLD = 0xf0b54a, CORAL = 0xe8663f, CREAM = 0xffe9c0
const INK = 0x25323a, STONE = 0x9a9186

const dim = (c: number, k: number): number => {
  const r = Math.round(((c >> 16) & 255) * k), g = Math.round(((c >> 8) & 255) * k), bl = Math.round((c & 255) * k)
  return (r << 16) | (g << 8) | bl
}
const luma = (c: number): number => (((c >> 16) & 255) * .299 + ((c >> 8) & 255) * .587 + (c & 255) * .114) / 255
const sides = [-1, 1] as const

/** Steel freight container, 5.4 × 2.4 × 2.3 about the origin. Doors face +X. */
export function cargoBox(b: Batch, draft: boolean, paint: number): void {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, look: Look = LOOK.paint, t?: Turn, bevel = 0): void => {
    b.box(w, h, d, x, y, z, c, look, draft ? 0 : bevel, t)
  }
  const shell = dim(paint, .86), accent = luma(paint) > .62 ? INK : CREAM, second = luma(paint) > .62 ? CORAL : GOLD
  box(4.94, 2.16, 2.06, -.17, 0, 0, shell, LOOK.gloss)
  const ribs = draft ? 4 : 10
  for (let i = 0; i < ribs; i++) {
    const x = -2.38 + i * (4.4 / (ribs - 1))
    for (const s of sides) box(.11, 1.92, .10, x, 0, s * 1.08, paint, LOOK.gloss)
  }
  if (!draft) for (const z of [-.84, -.42, 0, .42, .84]) box(4.56, .06, .12, -.17, 1.11, z, paint, LOOK.gloss)
  for (const x of [-2.58, 2.58]) for (const y of [-1.09, 1.09]) for (const z of [-1.04, 1.04])
    box(.24, .22, .22, x, y, z, INK, LOOK.metal)
  // +X door end: twin gasketed leaves, lock rods and latch handles.
  if (!draft) box(.10, 2.12, 2.12, 2.35, 0, 0, dim(paint, .7), LOOK.metal)
  for (const s of sides) box(.07, 2.02, .96, 2.435, 0, s * .515, dim(paint, .93), LOOK.gloss)
  if (draft) {
    box(.03, 2.04, .07, 2.475, 0, 0, INK, LOOK.rubber)
    for (const s of sides) {
      box(.06, 2.08, .05, 2.52, 0, s * .27, STONE, LOOK.metal)
      box(.08, .08, .34, 2.57, -.25, s * .40, GOLD, LOOK.gloss)
    }
  } else {
    box(.03, 2.06, .06, 2.475, 0, 0, INK, LOOK.rubber)
    for (const y of [-1.035, 1.035]) box(.03, .06, 2.10, 2.475, y, 0, INK, LOOK.rubber)
    for (const s of sides) box(.03, 2.08, .06, 2.475, 0, s * 1.035, INK, LOOK.rubber)
    for (const z of [-.76, -.26, .26, .76]) {
      b.cyl(.028, .028, 2.10, 2.525, 0, z, STONE, LOOK.metal, 8)
      for (const y of [-.98, .98]) box(.08, .09, .08, 2.525, y, z, INK, LOOK.metal, undefined, .014)
    }
    for (const s of sides) {
      box(.08, .08, .34, 2.575, -.28, s * .43, GOLD, LOOK.gloss, undefined, .016)
      box(.09, .13, .08, 2.575, .28, s * .43, STONE, LOOK.metal, undefined, .014)
      for (const y of [-.66, 0, .66]) box(.08, .17, .09, 2.485, y, s * .985, INK, LOOK.metal, undefined, .014)
    }
  }
  // Bold painted slashes and a diamond mark on both long sides.
  for (const s of sides) {
    const z = s * 1.1375
    box(.62, .13, .025, -.50, .05, z, accent, LOOK.gloss, { rz: -.55 }, 0)
    box(.62, .13, .025, .08, .05, z, second, LOOK.gloss, { rz: -.55 }, 0)
    if (!draft) box(.16, .16, .025, .72, .05, z, accent, LOOK.gloss, { rz: Math.PI / 4 }, 0)
  }
}

/** Moored 13.2 × 5.6 steel cargo barge with waterline y=0 and a clear flat deck at y=.81. */
export function riverBarge(b: Batch, draft: boolean): void {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, look: Look = LOOK.paint, t?: Turn, bevel = 0): void => {
    b.box(w, h, d, x, y, z, c, look, draft ? 0 : bevel, t)
  }
  // Layered hull: dark lower strake, gold boot stripe, teal topsides, stone deck.
  box(12.96, .58, 5.36, 0, -.27, 0, DEEP, LOOK.gloss)
  box(12.96, .10, 5.36, 0, .07, 0, GOLD, LOOK.gloss)
  box(12.96, .61, 5.36, 0, .425, 0, TEAL, LOOK.gloss)
  box(12.96, .08, 5.36, 0, .77, 0, STONE, LOOK.paint, undefined, .012)
  for (const s of sides) for (const y of [.25, .58]) box(12.96, .13, .22, 0, y, s * 2.69, CORAL, LOOK.gloss)
  for (const x of [-6.49, 6.49]) for (const y of [.25, .58]) box(.22, .13, 5.36, x, y, 0, CORAL, LOOK.gloss)
  for (const s of sides) box(12.96, .12, .16, 0, .87, s * 2.60, DEEP, LOOK.gloss)
  for (const x of [-6.40, 6.40]) box(.16, .12, 5.36, x, .87, 0, DEEP, LOOK.gloss)
  if (!draft) {
    for (const s of sides) box(12.96, .05, .20, 0, .955, s * 2.60, GOLD, LOOK.gloss, undefined, .012)
    for (const x of [-6.40, 6.40]) box(.20, .05, 5.36, x, .955, 0, GOLD, LOOK.gloss, undefined, .012)
    for (const x of [-6.38, 6.38]) for (const s of sides) box(.18, .22, .18, x, 1.06, s * 2.56, INK, LOOK.metal, undefined, .018)
  }
  const bollard = (x: number, z: number): void => {
    if (draft) { box(.22, .44, .22, x, 1.03, z, INK, LOOK.metal); return }
    box(.28, .07, .28, x, .845, z, INK, LOOK.metal, undefined, .012)
    b.cyl(.105, .13, .38, x, 1.07, z, INK, LOOK.metal, 8)
    b.cyl(.16, .16, .07, x, 1.295, z, GOLD, LOOK.gloss, 8)
  }
  for (const x of [-4.6, 0, 4.6]) for (const s of sides) bollard(x, s * 2.43)
  for (const x of [-6.13, 6.13]) for (const s of sides) bollard(x, s * 1.55)
  if (draft) box(.34, .30, .70, 6.09, .96, 0, CORAL, LOOK.gloss)
  else {
    box(.30, .10, .84, 6.09, .86, 0, INK, LOOK.metal, undefined, .014)
    box(.36, .32, .76, 6.09, .97, 0, CORAL, LOOK.gloss)
    b.cyl(.13, .13, .80, 6.09, 1.20, 0, STONE, LOOK.metal, 10, { rx: Math.PI / 2 })
    for (const s of sides) box(.08, .26, .08, 6.09, 1.20, s * .42, GOLD, LOOK.gloss, undefined, .014)
    for (const s of sides) {
      box(.26, .10, .03, 3.78, .415, s * 2.685, CREAM, LOOK.gloss, { rz: -.35 }, 0)
      box(.26, .10, .03, 4.12, .415, s * 2.685, GOLD, LOOK.gloss, { rz: -.35 }, 0)
    }
  }
}
