import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'

type Finish = (typeof LOOK)[keyof typeof LOOK]
type Turn = { rx?: number; ry?: number; rz?: number }

const TEAL = 0x177d86, DEEP = 0x12545f, GOLD = 0xf0b54a, CORAL = 0xe8663f, CREAM = 0xffe9c0
const INK = 0x25323a, STONE = 0x9a9186, GLASS = 0xa5d7da, WARM = 0xfff0c2

const box = (b: Batch, w: number, h: number, d: number, x: number, y: number, z: number, color: number, look: Finish = LOOK.paint, t?: Turn): void => {
  b.box(w, h, d, x, y, z, color, look, 0, t)
}
const xy = (b: Batch, x1: number, y1: number, x2: number, y2: number, z: number, thick: number, depth: number, color: number, look: Finish = LOOK.paint): void => {
  const dx = x2 - x1, dy = y2 - y1
  box(b, Math.hypot(dx, dy), thick, depth, (x1 + x2) / 2, (y1 + y2) / 2, z, color, look, { rz: Math.atan2(dy, dx) })
}
const yz = (b: Batch, x: number, y1: number, z1: number, y2: number, z2: number, thick: number, color: number, look: Finish = LOOK.paint): void => {
  const dy = y2 - y1, dz = z2 - z1
  box(b, thick, Math.hypot(dy, dz), thick, x, (y1 + y2) / 2, (z1 + z2) / 2, color, look, { rx: Math.atan2(dz, dy) })
}

/** Four-legged portal crane, ~17 m tall, with its trussed boom over local +z and a separate travelling hoist. */
export function derrick(b: Batch): Shape[] {
  const shapes: Shape[] = []
  const Z0 = .55, Z1 = 12.75, STEP = (Z1 - Z0) / 6

  // Four legs on stone pads, with gold collars for the ground-level read.
  for (const x of [-3, 3]) for (const z of [-3, 3]) {
    box(b, 1.05, .4, 1.05, x, .2, z, STONE, LOOK.matte)
    box(b, .5, 10.2, .5, x, 5.5, z, TEAL)
    box(b, .62, .6, .62, x, 1.0, z, GOLD, LOOK.gloss)
    shapes.push(
      { kind: 'box', half: [.55, .2, .55], at: [x, .2, z] },
      { kind: 'box', half: [.33, 5.3, .33], at: [x, 5.3, z] },
    )
  }

  // Girts and X bracing on all four sides, high enough to walk under.
  for (const z of [-3, 3]) {
    box(b, 6, .28, .28, 0, 5.6, z, DEEP)
    box(b, 6, .36, .36, 0, 10.42, z, TEAL)
    shapes.push({ kind: 'box', half: [3.08, 2.57, .14], at: [0, 8.02, z] })
    xy(b, -3, 5.74, 3, 10.24, z - .05, .16, .14, DEEP)
    xy(b, 3, 5.74, -3, 10.24, z + .05, .16, .14, DEEP)
  }
  for (const x of [-3, 3]) {
    box(b, .28, .28, 6, x, 5.6, 0, DEEP)
    box(b, .36, .36, 6, x, 10.42, 0, TEAL)
    shapes.push({ kind: 'box', half: [.14, 2.57, 3.08], at: [x, 8.02, 0] })
    yz(b, x - .05, 5.74, -3, 10.24, 3, .16, DEEP)
    yz(b, x + .05, 10.24, -3, 5.74, 3, .16, DEEP)
  }

  // Deck, slewing ring and turntable.
  box(b, 7, .4, 7, 0, 10.8, 0, INK, LOOK.metal)
  b.cyl(1.9, 1.9, .28, 0, 11.14, 0, GOLD, LOOK.gloss, 16)
  box(b, 4.4, .24, 7.8, 0, 11.4, -1.3, DEEP)
  shapes.push({ kind: 'box', half: [3.5, .2, 3.5], at: [0, 10.8, 0] })

  // Machinery house, side louvres and striped counterweight.
  box(b, 3.6, 1.4, 3.2, 0, 12.22, -2.1, TEAL)
  box(b, 3.9, .18, 3.5, 0, 13.01, -2.1, GOLD, LOOK.gloss)
  for (const x of [-1.83, 1.83]) box(b, .08, .62, 1.9, x, 12.28, -2.1, INK, LOOK.metal)
  box(b, 3.4, .85, .95, 0, 11.945, -4.65, 0x7a7d78, LOOK.matte)
  box(b, 3.46, .18, .99, 0, 12.46, -4.65, CORAL)
  box(b, 3.4, .14, .95, 0, 12.62, -4.65, DEEP)
  shapes.push(
    { kind: 'box', half: [1.95, .9, 1.9], at: [0, 12.25, -2.15] },
    { kind: 'box', half: [1.75, .6, .55], at: [0, 12.1, -4.65] },
  )

  // Cantilevered operator cabin with framed glazing and two roof floods.
  box(b, 1.55, .14, 2.0, -2.35, 11.59, 1.55, DEEP)
  box(b, 1.45, 1.7, 1.65, -2.35, 12.51, 1.55, TEAL)
  box(b, 1.65, .16, 1.85, -2.35, 13.44, 1.55, GOLD, LOOK.gloss)
  box(b, 1.15, .86, .08, -2.35, 12.8, 2.39, INK, LOOK.metal)
  box(b, 1.0, .7, .05, -2.35, 12.8, 2.445, GLASS, LOOK.glow)
  box(b, .08, .8, 1.15, -3.09, 12.8, 1.55, INK, LOOK.metal)
  box(b, .05, .64, 1.0, -3.14, 12.8, 1.55, GLASS, LOOK.glow)
  for (const x of [-2.85, -1.85]) box(b, .28, .16, .26, x, 13.6, 2.25, WARM, LOOK.lamp)
  shapes.push({ kind: 'box', half: [.95, 1.05, 1.05], at: [-2.35, 12.55, 1.55] })

  // A-frame mast, boom pedestal, pivot pin, beacon and three stays.
  xy(b, 1.55, 11.52, 0, 16.6, -.55, .34, .36, TEAL)
  xy(b, -1.55, 11.52, 0, 16.6, -.55, .34, .36, TEAL)
  box(b, .48, .42, .5, 0, 16.64, -.55, DEEP, LOOK.gloss)
  b.cyl(.14, .16, .26, 0, 16.98, -.55, CORAL, LOOK.lamp, 10)
  box(b, 1.3, 2.0, 1.2, 0, 12.52, .1, DEEP)
  b.cyl(.2, .2, 1.5, 0, 13.55, Z0, GOLD, LOOK.metal, 10, { rz: Math.PI / 2 })
  yz(b, 0, 16.8, -.55, 15.13, Z0 + 2 * STEP, .09, INK, LOOK.metal)
  yz(b, 0, 16.8, -.55, 15.13, Z1, .09, INK, LOOK.metal)
  yz(b, 0, 16.75, -.55, 12.65, -4.65, .09, INK, LOOK.metal)
  shapes.push({ kind: 'box', half: [1.55, 2.75, .4], at: [0, 14.05, -.55] })

  // Triangular trussed boom, straight out over the water to z≈13.
  box(b, .24, .24, Z1 - Z0, 0, 15.05, (Z0 + Z1) / 2, TEAL)
  for (const x of [-.55, .55]) box(b, .22, .22, Z1 - Z0, x, 13.55, (Z0 + Z1) / 2, TEAL)
  for (let i = 0; i <= 6; i++) box(b, 1.32, .15, .15, 0, 13.55, Z0 + i * STEP, DEEP)
  for (const x of [-.55, .55]) for (const z of [Z0, Z1]) box(b, .14, 1.5, .14, x, 14.3, z, DEEP)
  for (const x of [-.55, .55]) for (let i = 0; i < 6; i++) {
    const z0 = Z0 + i * STEP, up = i % 2 === 0
    yz(b, x, up ? 15.05 : 13.55, z0, up ? 13.55 : 15.05, z0 + STEP, .13, DEEP)
  }
  box(b, 1.4, .18, .34, 0, 14.3, Z1, DEEP)
  b.cyl(.34, .34, .36, 0, 14.3, Z1 + .08, GOLD, LOOK.metal, 12, { rz: Math.PI / 2 })
  for (const z of [Z0 + 2 * STEP, Z0 + 4 * STEP]) box(b, .46, .16, .22, 0, 13.41, z, WARM, LOOK.lamp)
  shapes.push({ kind: 'box', half: [.7, .9, 6.35], at: [0, 14.3, 6.8] })

  return shapes
}

/** These pieces travel independently along the truss and down the fall.
 * Local +z points over the water. y = 0 is the centre of the box. */
export function trolley(b: Batch) {
  box(b, 1.7, .4, 1.2, 0, 13.3, 0, GOLD)
  b.cyl(.24, .24, .72, 0, 12.9, 0, INK, LOOK.metal, 10, { rz: Math.PI / 2 })
}

export function fall(b: Batch) {
  for (const e of [-1, 1]) b.cyl(.032, .032, 1, e * .26, .5, 0, INK, LOOK.metal, 7)
}

export function spreader(b: Batch) {
  box(b, .78, .64, .58, 0, 3.38, 0, TEAL)
  box(b, .86, .14, .66, 0, 3.73, 0, GOLD, LOOK.gloss)
  for (const e of [-1, 1]) {
    xy(b, e * .28, 3.18, e * 1.53, 1.48, 0, .07, .07, INK, LOOK.metal)
    box(b, .16, .16, 2.12, e * 1.986, 1.28, 0, INK, LOOK.metal)
  }
  for (let i = 0; i < 10; i++) box(b, .48, .33, .38, -2.16 + i * .48, 1.39, 0, i % 2 ? CORAL : CREAM)
}
