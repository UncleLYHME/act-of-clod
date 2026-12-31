import type { Batch, Turn } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

const box = (b: Batch, w: number, h: number, d: number, x: number, y: number, z: number, c: number, l: Look = LOOK.paint, t?: Turn): void => {
  b.box(w, h, d, x, y, z, c, l, 0, t)
}
const cyl = (b: Batch, r: number, h: number, x: number, y: number, z: number, c: number, l: Look = LOOK.paint, seg = 12, t?: Turn): void => {
  b.cyl(r, r, h, x, y, z, c, l, seg, t)
}

const WOOD = 0xb27c47, WOOD_D = 0x855831, WOOD_L = 0xcb9860, STRAP = 0x2f3d3b
const KRAFT = 0xc6945e, KRAFT_L = 0xd8ae78, KRAFT_D = 0xac794b, TAPE = 0xe8cb8d
const TEAL = 0x2f6868, PAPER = 0xf4e8c9, INK = 0x27343a, CORAL = 0xd3613f
const RED = 0xc6372e, RED_D = 0x912323, STEEL = 0xa7b0ac, IRON = 0x3e4b55
const TIRE = 0x252a2f, HUB = 0xb6bdb8, GRIP = 0x24292d

function pallet(b: Batch, draft: boolean): void {
  if (draft) { box(b, 1.65, .16, 1.25, 0, .08, 0, WOOD_D, LOOK.wood); return }
  for (const x of [-.74, 0, .74]) box(b, .14, .072, 1.25, x, .036, 0, WOOD_D, LOOK.wood)
  for (const z of [-.54, 0, .54]) box(b, 1.65, .055, .14, 0, .0995, z, WOOD, LOOK.wood)
  for (let i = 0; i < 7; i++) box(b, 1.65, .033, .16, 0, .1435, -.545 + i * .181667, i % 2 ? WOOD_L : WOOD, LOOK.wood)
}

const tone = (i: number): number => (i % 3 === 0 ? WOOD_L : i % 3 === 1 ? WOOD : WOOD_D)

function timber(b: Batch, cx: number): void {
  const H = 1.136, D = .98
  let y = .16
  for (let i = 0; i < 10; i++) {
    if (i === 3 || i === 7) {
      for (const z of [-.30, .30]) box(b, .66, .023, .05, cx, y + .0115, z, WOOD_D, LOOK.wood)
      y += .023
    }
    const off = i % 2 ? .006 : -.006, side = cx > 0 ? 1 : 0
    box(b, .315, .109, D, cx - .18 + off, y + .0545, 0, tone(i + side), LOOK.wood)
    box(b, .345, .109, D, cx + .17 + off, y + .0545, 0, tone(i + side + 1), LOOK.wood)
    y += .109
  }
  for (const dx of [-.19, .19]) {
    const sx = cx + dx
    for (const s of [-1, 1]) box(b, .045, H, .014, sx, .728, s * .495, STRAP, LOOK.metal)
    box(b, .045, .014, 1.004, sx, 1.303, 0, STRAP, LOOK.metal)
  }
}

export function skid(b: Batch, draft: boolean, style: number): void {
  pallet(b, draft)
  if (style === 0) {
    if (draft) {
      box(b, .68, 1.136, .98, -.415, .728, 0, WOOD, LOOK.wood)
      box(b, .68, 1.136, .98, .415, .728, 0, WOOD_L, LOOK.wood)
      for (const cx of [-.415, .415]) {
        for (const s of [-1, 1]) box(b, .05, 1.136, .014, cx, .728, s * .495, STRAP, LOOK.metal)
        box(b, .05, .014, 1.004, cx, 1.303, 0, STRAP, LOOK.metal)
      }
    } else {
      timber(b, -.415)
      timber(b, .415)
    }
    return
  }
  if (style === 1) {
    if (draft) {
      box(b, 1.21, .49, .88, 0, .405, 0, KRAFT, LOOK.matte)
      box(b, 1.145, .50, .72, 0, .90, -.04, KRAFT_L, LOOK.matte)
      box(b, .52, .16, .46, 0, 1.23, .02, KRAFT, LOOK.matte)
      box(b, .062, .49, .014, 0, .405, .445, TAPE, LOOK.gloss)
      box(b, .062, .50, .014, -.2925, .90, .326, TAPE, LOOK.gloss)
      box(b, .15, .10, .012, .11, .31, .445, PAPER, LOOK.matte)
      for (const s of [-1, 1]) box(b, .05, .494, .022, s * .58, .407, .448, TEAL, LOOK.paint)
      return
    }
    for (const x of [-.41, 0, .41]) box(b, .39, .49, .88, x, .405, 0, x < 0 ? KRAFT_D : x > 0 ? KRAFT_L : KRAFT, LOOK.matte)
    for (const x of [-.2925, .2925]) box(b, .56, .50, .72, x, .90, -.04, x < 0 ? KRAFT_L : KRAFT, LOOK.matte)
    box(b, .52, .154, .46, 0, 1.227, .02, KRAFT_L, LOOK.matte)
    for (const x of [-.41, 0, .41]) for (const s of [-1, 1]) box(b, .062, .494, .008, x, .407, s * .442, TAPE, LOOK.gloss)
    for (const x of [-.2925, .2925]) {
      for (const s of [-1, 1]) box(b, .062, .50, .008, x, .90, -.04 + s * .362, TAPE, LOOK.gloss)
      box(b, .062, .008, .73, x, 1.152, -.04, TAPE, LOOK.gloss)
    }
    for (const s of [-1, 1]) box(b, .062, .154, .008, 0, 1.227, .02 + s * .232, TAPE, LOOK.gloss)
    box(b, .062, .008, .47, 0, 1.306, .02, TAPE, LOOK.gloss)
    const corner = (hw: number, hd: number, cz: number, y: number, h: number): void => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        box(b, .022, h + .004, .075, sx * (hw + .008), y, cz + sz * (hd - .0375), TEAL, LOOK.paint)
        box(b, .075, h + .004, .022, sx * (hw - .0375), y, cz + sz * (hd + .008), TEAL, LOOK.paint)
      }
    }
    const label = (x: number, y: number, z: number, w: number, h: number, accent: number): void => {
      box(b, w, h, .008, x, y, z + .002, PAPER, LOOK.matte)
      box(b, w * .58, h * .16, .004, x - w * .14, y + h * .20, z + .007, INK, LOOK.matte)
      box(b, w * .40, h * .14, .004, x - w * .24, y - h * .02, z + .007, accent, LOOK.matte)
    }
    corner(.605, .44, 0, .405, .49)
    corner(.5725, .36, -.04, .90, .50)
    label(-.295, .47, .44, .13, .11, CORAL)
    label(.105, .31, .44, .12, .10, TEAL)
    label(.12, .98, .32, .20, .13, TEAL)
    label(.12, 1.227, .25, .14, .09, CORAL)
    return
  }
  if (draft) {
    for (const x of [-.565, 0, .565]) {
      cyl(b, .255, 1.15, x, .735, 0, STEEL, LOOK.metal, 5)
      box(b, .05, 1.15, .014, x, .735, .261, STRAP, LOOK.metal)
    }
    return
  }
  const cables = [0x292e34, 0x353c43, 0x272c31]
  for (const x of [-.565, 0, .565]) {
    cyl(b, .255, .055, x, .1875, 0, STEEL, LOOK.metal)
    cyl(b, .165, 1.011, x, .7205, 0, IRON, LOOK.metal, 10)
    for (let i = 0; i < 3; i++) cyl(b, .195, .20, x, .7205 + (i - 1) * .235, 0, cables[i]!, LOOK.rubber, 10)
    cyl(b, .255, .055, x, 1.2535, 0, STEEL, LOOK.metal)
    cyl(b, .075, .015, x, 1.2885, 0, IRON, LOOK.metal, 8)
    for (const s of [-1, 1]) box(b, .05, 1.136, .014, x, .728, s * .259, STRAP, LOOK.metal)
    box(b, .05, .014, .54, x, 1.303, 0, STRAP, LOOK.metal)
  }
}

export function handTruck(b: Batch, draft: boolean): void {
  if (draft) {
    for (const s of [-1, 1]) {
      cyl(b, .13, .064, s * .245, .13, -.1974, TIRE, LOOK.tyre, 6, { rx: Math.PI / 6, rz: Math.PI / 2 })
      box(b, .048, 1.05, .048, s * .20, .625, -.10, RED, LOOK.gloss)
    }
    box(b, .52, .032, .38, 0, .056, .12, RED, LOOK.gloss)
    box(b, .48, .08, .10, 0, .085, -.10, RED_D, LOOK.gloss)
    box(b, .62, .07, .06, 0, 1.165, -.12, RED, LOOK.gloss)
    return
  }
  for (const s of [-1, 1]) {
    cyl(b, .13, .064, s * .262, .13, -.18, TIRE, LOOK.tyre, 16, { rz: Math.PI / 2 })
    cyl(b, .055, .02, s * .30, .13, -.18, HUB, LOOK.metal, 12, { rz: Math.PI / 2 })
    box(b, .048, 1.05, .048, s * .20, .625, -.10, RED, LOOK.gloss)
    box(b, .055, .14, .13, s * .20, .145, -.135, RED_D, LOOK.gloss)
  }
  cyl(b, .022, .54, 0, .13, -.18, IRON, LOOK.metal, 8, { rz: Math.PI / 2 })
  for (const y of [.36, .68, 1.00]) box(b, .40, .038, .038, 0, y, -.10, RED, LOOK.gloss)
  box(b, .48, .08, .10, 0, .085, -.10, RED, LOOK.gloss)
  box(b, .52, .032, .38, 0, .056, .12, RED, LOOK.gloss)
  box(b, .50, .028, .02, 0, .085, .296, STEEL, LOOK.metal)
  for (const z of [.18, .255]) box(b, .44, .008, .045, 0, .075, z, GRIP, LOOK.rubber)
  cyl(b, .027, .60, 0, 1.164, -.12, RED, LOOK.gloss, 10, { rz: Math.PI / 2 })
  for (const s of [-1, 1]) cyl(b, .036, .13, s * .245, 1.164, -.12, GRIP, LOOK.rubber, 10, { rx: Math.PI / 10, rz: Math.PI / 2 })
}
