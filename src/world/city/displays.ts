import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
const WOOD = 0x6b482d
const PAL = [
  { trim: 0x7a2f24, accent: 0xf2d6a2 }, { trim: 0x2f7d63, accent: 0xf3f4ec }, { trim: 0x2f3b66, accent: 0xe6c36a }, { trim: 0x242426, accent: 0xffc82e },
  { trim: 0x4a2c1d, accent: 0xf5e4c8 }, { trim: 0x3f7a55, accent: 0xfff4e6 }, { trim: 0x2f4d9c, accent: 0xffd23f }, { trim: 0x2e6b3a, accent: 0xfff0c2 },
] as const
/** Shelf stock and awning, x = -6..6, y = 0..4, against z = 0. */
export function display(b: Batch, variant: number, draft: boolean): void {
  const P = PAL[variant & 7]!
  const B = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, look: Look = LOOK.paint, t?: Turn) => b.box(w, h, d, x, y, z, c, look, 0, t)
  for (const side of [-1, 1]) {
    B(4.64, .55, .16, side * 3.37, .285, .12, P.trim)
    B(.28, 2.55, .12, side * .92, 1.28, .25, P.trim)
    B(4.54, .12, .52, side * 3.3, .552, .08, P.accent)
    if (!draft) {
      B(.14, 1.92, .12, side * 5.62, 1.55, .31, P.trim)
      B(4.50, .05, .06, side * 3.30, 2.48, .35, P.trim)
      B(4.45, .145, .41, side * 3.30, .683, .13, WOOD, LOOK.wood)
    }
  }
  B(11.38, .20, .14, 0, 2.64, .35, P.trim)
  // Just the awning silhouette from the far pavement. The glass
  // and swinging leaf are independent of this model at both distances.
  if (draft) {
    const cloth = [0xc53a2d, 0x9fdfc4, 0x2f3b66, 0xffc82e, 0x5a3423, 0x5f9a6e, 0x2f4d9c, 0x2e6b3a]
    B(10.6, variant === 4 ? .36 : .12, 1.0, 0, 3.15, .50, cloth[variant & 7]!, LOOK.matte, { rx: .15 })
    return
  }
  switch (variant & 7) {
    case 0: { // Baker: red/cream scalloped awning, loaves and baguettes.
      const cols = [0xc53a2d, 0xffe6b8]
      for (let i = 0; i < 6; i++) B(1.8, .065, 1.05, -4.5 + i * 1.8, 3.16, .54, cols[i % 2]!, LOOK.matte, { rx: .18 })
      B(10.8, .20, .06, 0, 2.93, 1.035, 0xffe6b8, LOOK.matte)
      for (let i = 0; i < 5; i++) B(.62, .15, .02, -4.3 + i * 2.15, 2.93, 1.075, 0xc53a2d, LOOK.matte)
      B(.98, .05, .24, -2.15, .79, .18, WOOD, LOOK.wood)
      b.ball(.30, -2.15, 1.08, .17, 0xd9953f, LOOK.gloss, { s: [1.7, .85, .28] })
      for (let i = 0; i < 3; i++) B(.28, .04, .02, -2.41 + i * .26, 1.14 + (i === 1 ? .03 : 0), .258, 0xfff1c9, LOOK.paint, { rz: i === 1 ? 0 : -.5 })
      b.ball(.22, -4.2, .965, .17, 0xcf8d3a, LOOK.gloss, { s: [1.15, .9, .32] })
      B(.98, .05, .22, 2.10, .787, .18, WOOD, LOOK.wood)
      b.ball(.18, 2.10, .915, .17, 0xdc9f47, LOOK.gloss, { s: [2.4, .56, .34] })
      for (let i = 0; i < 3; i++) B(.24, .035, .02, 1.86 + i * .24, .94, .232, 0xfff1c9, LOOK.paint, { rz: .45 })
      b.ball(.27, 4.2, 1.01, .17, 0xc98a3c, LOOK.gloss, { s: [1.1, .9, .32] })
      B(.20, .035, .02, 4.12, 1.12, .258, 0xfff1c9, LOOK.paint, { rz: .7 })
      B(.20, .035, .02, 4.28, 1.12, .258, 0xfff1c9, LOOK.paint, { rz: -.7 })
      break
    }
    case 1: { // Pharmacy: split mint canopy, green cross light box, bottles and capsule.
      for (const s of [-1, 1]) {
        B(4.25, .10, 1.0, s * 3.02, 3.12, .52, 0x9fdfc4, LOOK.matte, { rx: .10 })
        B(4.25, .10, .06, s * 3.02, 2.97, 1.00, 0xf3f4ec, LOOK.matte)
      }
      B(1.30, .84, .30, 0, 3.18, .17, 0xf3f4ec, LOOK.paint)
      B(.20, .52, .02, 0, 3.18, .33, 0x25d37a, LOOK.glow)
      B(.52, .20, .02, 0, 3.18, .345, 0x25d37a, LOOK.glow)
      B(.44, .68, .16, -2.05, 1.1025, .175, 0x2e9b6f, LOOK.gloss)
      B(.20, .18, .14, -2.05, 1.5325, .175, 0x2e9b6f, LOOK.gloss)
      B(.24, .08, .16, -2.05, 1.6625, .175, 0xf3f4ec, LOOK.paint)
      B(.30, .26, .015, -2.05, 1.10, .262, 0xfff4d6, LOOK.paint)
      b.cyl(.145, .145, .22, 1.97, .9075, .18, 0xf3f4ec, LOOK.gloss, 14, { rz: Math.PI / 2, s: [1, 1, .6] })
      b.cyl(.145, .145, .22, 2.19, .9075, .18, 0xe45858, LOOK.gloss, 14, { rz: Math.PI / 2, s: [1, 1, .6] })
      B(.32, .50, .16, 4.2, 1.0125, .175, 0x4a78b8, LOOK.gloss)
      B(.14, .15, .12, 4.2, 1.3375, .175, 0x4a78b8, LOOK.gloss)
      B(.18, .07, .14, 4.2, 1.4475, .175, 0xf3f4ec, LOOK.paint)
      B(.22, .20, .015, 4.2, 1.01, .262, 0xfff4d6, LOOK.paint)
      B(.44, .40, .16, -4.2, .9625, .175, 0x9fd8c0, LOOK.gloss)
      B(.38, .08, .16, -4.2, 1.2025, .175, 0x2f7d63, LOOK.paint)
      break
    }
    case 2: { // Books: gabled navy canopy with gold ridge, open book and stacks.
      B(5.40, .09, .98, -2.71, 3.22, .50, 0x2f3b66, LOOK.matte, { rx: .14, rz: .10 })
      B(5.40, .09, .98, 2.71, 3.22, .50, 0x2f3b66, LOOK.matte, { rx: .14, rz: -.10 })
      B(.18, .12, 1.0, 0, 3.48, .50, 0xe6c36a, LOOK.metal, { rx: .14 })
      B(.66, .84, .04, -2.49, 1.22, .135, 0x6e2638, LOOK.paint, { rz: .10 })
      B(.58, .74, .035, -2.48, 1.22, .175, 0xfff1cf, LOOK.paint, { rz: .10 })
      B(.66, .84, .04, -1.81, 1.22, .135, 0x6e2638, LOOK.paint, { rz: -.10 })
      B(.58, .74, .035, -1.82, 1.22, .175, 0xfff1cf, LOOK.paint, { rz: -.10 })
      B(.08, .80, .06, -2.15, 1.22, .17, 0xe6c36a, LOOK.metal)
      B(.95, .13, .18, 2.15, .8275, .185, 0x2f3b66, LOOK.paint)
      B(.82, .12, .17, 2.20, .9525, .185, 0x6e2638, LOOK.paint)
      B(.74, .11, .16, 2.08, 1.0675, .185, 0xe6c36a, LOOK.paint)
      for (const [i, h, c] of [[3.85, .55, 0xe6c36a], [4.10, .68, 0x2f3b66], [4.35, .48, 0x6e2638]] as const) B(.18, h, .17, i, .7625 + h / 2, .18, c, LOOK.paint)
      B(.85, .14, .18, -4.2, .8325, .185, 0x3f7a78, LOOK.paint)
      B(.72, .12, .17, -4.2, .9625, .185, 0xe6c36a, LOOK.paint)
      break
    }
    case 3: { // Record shop: black/yellow striped awning, vinyl discs and sleeves.
      for (let i = 0; i < 8; i++) B(1.325, .075, 1.05, -4.6375 + i * 1.325, 3.20, .53, i % 2 ? 0x1a1a1c : 0xffc82e, LOOK.matte, { rx: .12 })
      B(10.6, .20, .05, 0, 2.99, 1.03, 0x1a1a1c, LOOK.matte)
      b.cyl(.30, .30, .06, 0, 3.13, 1.10, 0x1a1a1c, LOOK.gloss, 20, { rx: Math.PI / 2 })
      b.cyl(.115, .115, .025, 0, 3.13, 1.135, 0xffc82e, LOOK.gloss, 14, { rx: Math.PI / 2 })
      b.cyl(.032, .032, .02, 0, 3.13, 1.15, 0xfff8e0, LOOK.paint, 10, { rx: Math.PI / 2 })
      b.cyl(.38, .38, .05, -2.15, 1.36, .16, 0x1a1a1c, LOOK.gloss, 20, { rx: Math.PI / 2 })
      b.cyl(.14, .14, .02, -2.15, 1.36, .19, 0xffc82e, LOOK.gloss, 14, { rx: Math.PI / 2 })
      b.cyl(.035, .035, .015, -2.15, 1.36, .207, 0xfff8e0, LOOK.paint, 10, { rx: Math.PI / 2 })
      B(.58, .20, .18, -2.15, .8625, .165, 0x1a1a1c, LOOK.paint)
      B(1.35, .18, .18, 2.1, .8525, .17, 0x1a1a1c, LOOK.paint)
      for (const x of [1.55, 2.65]) {
        b.cyl(.26, .26, .04, x, 1.2025, .16, 0x1a1a1c, LOOK.gloss, 18, { rx: Math.PI / 2 })
        b.cyl(.09, .09, .02, x, 1.2025, .18, x < 2 ? 0xe45858 : 0x3f9ac4, LOOK.gloss, 12, { rx: Math.PI / 2 })
      }
      for (const [x, c] of [[4.18, 0xd6577a], [4.73, 0x3f9a8e], [5.28, 0xe6c36a], [-4.20, 0x4a78b8], [-4.75, 0xe07a44]] as const) B(.50, .56, .06, x, 1.0425, .17, c, LOOK.paint)
      break
    }
    case 4: { // Coffee: barrel awning with cream bands, cup, steam and beans.
      b.cyl(.48, .48, 10.4, 0, 3.15, .49, 0x5a3423, LOOK.paint, 20, { rz: Math.PI / 2, s: [.47, 1, 1] })
      for (const x of [-3.5, 0, 3.5]) b.cyl(.487, .487, .32, x, 3.15, .49, 0xf5e4c8, LOOK.paint, 20, { rz: Math.PI / 2, s: [.47, 1, 1] })
      b.cyl(.24, .20, .40, -2.15, 1.0125, .185, 0xf5e4c8, LOOK.gloss, 16, { s: [1, 1, .36] })
      b.cyl(.21, .21, .02, -2.15, 1.2225, .185, 0x3a2012, LOOK.gloss, 14, { s: [1, 1, .36] })
      b.cyl(.36, .36, .045, -2.15, .7875, .185, 0xf5e4c8, LOOK.gloss, 18, { s: [1, 1, .26] })
      b.ring(.14, .04, -1.82, 1.02, .17, 0xf5e4c8, LOOK.gloss)
      b.pipe([[-2.25, 1.25, .12], [-2.30, 1.38, .10], [-2.23, 1.49, .12]], .022, 0xffffff, LOOK.paint, 8)
      b.pipe([[-2.05, 1.25, .10], [-2.00, 1.39, .12], [-2.08, 1.50, .10]], .022, 0xffffff, LOOK.paint, 8)
      B(.85, .16, .20, 2.15, .8425, .17, WOOD, LOOK.wood)
      b.ball(.30, 2.15, 1.18, .17, 0x6b3f22, LOOK.gloss, { s: [1.2, .85, .28] })
      B(.055, .42, .018, 2.15, 1.18, .258, 0x2a160c, LOOK.paint, { rz: .18 })
      b.ball(.23, 4.2, .958, .17, 0x6b3f22, LOOK.gloss, { s: [1.2, .85, .28] })
      B(.045, .32, .018, 4.2, .958, .24, 0x2a160c, LOOK.paint, { rz: -.3 })
      B(.72, .68, .18, -4.2, 1.1025, .17, 0xc8a36b, LOOK.matte)
      B(.26, .18, .14, -4.2, 1.5325, .17, 0xc8a36b, LOOK.matte)
      B(.30, .05, .16, -4.2, 1.46, .17, 0x5a3423, LOOK.paint)
      break
    }
    case 5: { // Florist: sage canopy with flower medallions, pots of blooms.
      B(10.7, .10, 1.05, 0, 3.16, .53, 0x5f9a6e, LOOK.matte, { rx: .14 })
      B(10.7, .20, .06, 0, 2.94, 1.01, 0xfff4e6, LOOK.matte)
      const fc = [0xff7f9e, 0xffd257, 0xff9a62, 0xffd257, 0xff7f9e]
      for (let i = 0; i < 5; i++) b.cyl(.10, .10, .03, -4.4 + i * 2.2, 2.94, 1.055, fc[i]!, LOOK.gloss, 12, { rx: Math.PI / 2 })
      B(.42, .32, .16, -2.15, .9225, .18, 0xc56a42, LOOK.paint)
      B(.48, .07, .18, -2.15, 1.1175, .18, 0xc56a42, LOOK.paint)
      B(.055, .52, .055, -2.15, 1.41, .18, 0x3f7a55, LOOK.paint)
      b.ball(.13, -2.32, 1.28, .19, 0x4e9a5e, LOOK.gloss, { s: [1.35, .55, .35], rz: .5 })
      b.ball(.13, -1.98, 1.28, .19, 0x4e9a5e, LOOK.gloss, { s: [1.35, .55, .35], rz: -.5 })
      for (let i = 0; i < 5; i++) { const a = -.9 + i * 1.2566; b.ball(.13, -2.15 + Math.cos(a) * .24, 1.74 + Math.sin(a) * .24, .19, 0xff7f9e, LOOK.gloss, { s: [1, 1, .35] }) }
      b.ball(.125, -2.15, 1.74, .205, 0xffd257, LOOK.gloss, { s: [1, 1, .4] })
      B(.38, .28, .16, 2.15, .9025, .18, 0x9a6a4a, LOOK.paint)
      b.ball(.18, 2.15, 1.2225, .19, 0x4e9a5e, LOOK.gloss, { s: [1.25, 1, .35] })
      b.ball(.09, 2.03, 1.42, .22, 0xfff4e6, LOOK.gloss, { s: [1, 1, .4] })
      b.ball(.09, 2.27, 1.38, .22, 0xffd257, LOOK.gloss, { s: [1, 1, .4] })
      B(.40, .32, .16, 4.2, .9225, .18, 0xc56a42, LOOK.paint)
      for (const [x, h, c, rz] of [[4.08, .75, 0x3f7a55, .16], [4.2, .82, 0x4e9a5e, -.05], [4.32, .68, 0x3f7a55, -.2]] as const) B(.09, h, .08, x, .9225 + .16 + h / 2 - .01, .18, c, LOOK.paint, { rz })
      break
    }
    case 6: { // Art supplies: four-colour awning, palette, brush and paint pots.
      const ac = [0xd94a3f, 0xffd23f, 0x2f6bc4, 0x3f9a5e]
      for (let i = 0; i < 4; i++) B(2.65, .09, 1.02, -3.975 + i * 2.65, 3.15, .51, ac[i]!, LOOK.matte, { rx: .15 })
      b.cyl(.37, .37, .10, -2.15, 1.42, .16, 0xc79a5c, LOOK.wood, 18, { rx: Math.PI / 2, s: [1.25, 1, .85] })
      b.cyl(.055, .055, .02, -1.79, 1.30, .215, 0x3a2a20, LOOK.paint, 10, { rx: Math.PI / 2 })
      const brush = [[-2.38, 1.48, 0xd94a3f], [-2.20, 1.59, 0xffd23f], [-1.99, 1.53, 0x2f6bc4], [-2.18, 1.36, 0x3f9a5e]] as const
      for (const [x, y, c] of brush) b.cyl(.062, .062, .025, x, y, .22, c, LOOK.gloss, 10, { rx: Math.PI / 2 })
      B(.09, .88, .075, 2.20, 1.22, .15, 0xd96a3a, LOOK.paint, { rz: -.30 })
      B(.11, .18, .085, 2.36, 1.74, .15, 0xbfc6cc, LOOK.metal, { rz: -.30 })
      B(.16, .24, .10, 2.40, 1.94, .15, 0x8d5a3b, LOOK.paint, { rz: -.30 })
      for (const [x, c] of [[3.85, 0xffd23f], [4.15, 0xd94a3f], [4.45, 0x2f6bc4]] as const) b.cyl(.11, .11, .34, x, .9325, .18, c, LOOK.gloss, 12, { s: [1, 1, .62] })
      for (const [x, h, c] of [[-4.42, .70, 0xffd23f], [-4.15, .82, 0xd94a3f], [-3.88, .62, 0x3f9a5e]] as const) B(.10, h, .10, x, .7625 + h / 2, .18, c, LOOK.paint)
      break
    }
    default: { // Grocery: green/cream striped awning, fruit crates.
      for (let i = 0; i < 6; i++) B(1.75, .07, 1.05, -4.375 + i * 1.75, 3.16, .53, i % 2 ? 0xfff0c2 : 0x2e6b3a, LOOK.matte, { rx: .16 })
      B(10.5, .22, .06, 0, 2.94, 1.01, 0x2e6b3a, LOOK.matte)
      const fc = [0xd94a3f, 0xf39c32, 0xf2d14b, 0xd94a3f, 0x6aa84f]
      for (let i = 0; i < 5; i++) b.ball(.095, -4 + i * 2, 2.95, 1.06, fc[i]!, LOOK.gloss, { s: [1, 1, .4] })
      const crates = [[-2.15, 0xd94a3f], [-4.2, 0x6aa84f], [2.15, 0xf39c32], [4.2, 0xf2d14b]] as const
      for (const [x, c] of crates) { B(.95, .35, .18, x, .9375, .18, 0x8b6239, LOOK.wood); for (const d of [-.29, 0, .29]) b.ball(.105, x + d, 1.2175, .185, c, LOOK.gloss, { s: [1, 1, .7] }) }
    }
  }
}
