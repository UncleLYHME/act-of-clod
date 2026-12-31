import { Vector3 } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Lot } from './blocks.ts'
import { bookRoom } from './bookshop.ts'
import { display } from './displays.ts'
import { highrise, lobby } from './highrise.ts'
import { livingRoom, loadingBay } from './interiors.ts'
import { HOMES, house } from './houses.ts'
import { canopyWidth, SHEDS, shed } from './sheds.ts'

const CLAY = [0xd2ad88, 0xb16a52, 0xb4a49b, 0x997573, 0xddb486, 0xc2895d, 0xbeb9ac, 0xc5a691]
const TILE = [0xe9ddc4, 0xbfceb7, 0xd4bd97, 0xbea798]
export const ceiling = (l: Lot) => l.use === 'house' ? 3.09 : l.use === 'shed' ? 5.75 : 3.72
export const opening = (l: Lot) => l.use === 'house'
  ? { x: 2.55, width: 1.26, base: .9, top: 2.2, door: 2.30, front: 3.97 }
  : { x: 3.30, width: 4.50, base: .55, top: 2.54, door: 2.54, front: 6.19 }

function gable(x: number, y: number, w: number, d: number, rise: number): Shape {
  return { kind: 'hull', points: [-d, d].flatMap(z => [
    new Vector3(x - w, y, z), new Vector3(x + w, y, z), new Vector3(x, y + rise, z),
  ]) }
}
function roof(variant: number, shapes: Shape[]) {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) =>
    shapes.push({ kind: 'box', half: [w / 2, h / 2, d / 2], at: [x, y, z], rx })
  switch (variant) {
    case 0:
      for (let i = 0; i < 4; i++) {
        box(14.14, .16, 3.82, 0, 7.18, -4.5 + i * 3, -Math.atan2(2.2, 3))
        box(13.76, 2.08, .08, 0, 7.14, -2.98 + i * 3)
      }
      for (const side of [-1, 1]) box(.16, 2.28, 12.02, side * 6.98, 7.14, 0)
      box(.82, 4.35, .82, -5, 8, -2.2)
      break
    case 1:
      shapes.push(gable(0, 6, 7.08, 6.15, 2.42))
      break
    case 2: {
      const points = []
      for (const [radius, y] of [[7.06, 6], [6.5, 7.15], [5.2, 7.78], [3.1, 8.16], [0, 8.25]] as const)
        for (let k = 0; k < 16; k++) points.push(new Vector3(radius * Math.cos(k * Math.PI / 8), y, radius * .87 * Math.sin(k * Math.PI / 8)))
      shapes.push({ kind: 'hull', points })
      box(.82, 4.3, .82, 5.35, 8, -3)
      break
    }
    case 3:
      box(14.1, .55, 12.1, 0, 6.275, 0)
      box(11.6, .7, 9.6, 0, 6.90, 0)
      box(8.8, .65, 7, 0, 7.575, 0)
      box(5.6, .55, 4.5, 0, 8.175, 0)
      break
    case 4:
      box(14, .22, 12, 0, 6.11, 0)
      box(10.8, 1.53, 4.4, 0, 6.95, -1.1)
      shapes.push({ kind: 'post', r: .82, h: 2, at: [4.55, 7.2, 3.45] }, { kind: 'post', r: .62, h: 1.55, at: [-4.85, 6.975, 3.05] })
      break
    default:
      for (const side of [-1, 1]) shapes.push(gable(3.5 * side, 6, 3.5, 6.15, 2.37))
  }
}

/** One description of each opening, shared by the near and distant
 * exterior, its physical walls and the separate breakable window panes. */
export function structure(l: Lot, b?: Batch, draft = false): Shape[] {
  const shapes: Shape[] = []
  const { use, w, d, variant: v } = l, a = w / 2, c = d / 2, h = ceiling(l)
  const home = use === 'house', store = use === 'shop', works = use === 'shed'
  const color = home ? HOMES[v]!.wall : works ? SHEDS[v]![0] : CLAY[v]!
  const finish = home ? HOMES[v]!.wallLook : use === 'office' ? LOOK.plaster : LOOK.brick
  const box = (width: number, height: number, depth: number, x: number, y: number, z: number, shade = color, look: Look = finish) => {
    b?.box(width, height, depth, x, y, z, shade, look, 0)
    shapes.push({ kind: 'box', half: [width / 2, height / 2, depth / 2], at: [x, y, z] })
  }
  const panel = (lo: number, hi: number, floor: number, top: number) => {
    if (top > floor) box(hi - lo, top - floor, .22, (lo + hi) / 2, (top + floor) / 2, c - .11)
  }
  box(w, h, .22, 0, h / 2, -c + .11)
  for (const e of [-1, 1]) box(.22, h, d - .44, e * (a - .11), h / 2, 0)
  if (works) {
    panel(-a, -2.25, 0, 3.12)
    panel(2.25, a, 0, 3.12)
    panel(-a, a, 3.12, h)
  } else {
    const { x, width, base, top, door } = opening(l)
    const lo = x - width / 2, hi = x + width / 2
    for (const sign of [-1, 1]) {
      const side = (x0: number, x1: number, y: number, u: number) => sign < 0 ? panel(-x1, -x0, y, u) : panel(x0, x1, y, u)
      side(.76, lo, 0, door)
      side(hi, a, 0, door)
      side(lo, hi, 0, base)
      side(lo, hi, top, door)
    }
    panel(-a, a, door, h)
  }
  const top = home ? (v % 2 ? 6.4 : 3.5) : works ? 6 : 4
  box(w, top - h, d, 0, (top + h) / 2, 0)
  if (home) {
    shapes.push(gable(0, top, 4.23, 4.39, 1.85))
    if (b) house(b, v, draft)
    for (const e of [-1, 1]) shapes.push({ kind: 'box', half: [.121, 1.37, .12], at: [e * 1.29, 1.37, 4.98] })
    shapes.push({ kind: 'box', half: [1.7, .07, .64], at: [0, 2.8, 4.59] },
      { kind: 'box', half: [.29, .95, .32], at: [v % 4 < 2 ? 2.35 : -2.35, top + 1.3, -2.2] })
  } else if (works) {
    roof(v, shapes)
    const canopy = canopyWidth(v)
    if (canopy) shapes.push({ kind: 'box', half: [canopy / 2, .08, .64], at: [0, 4.1, 6.6] })
    if (b) shed(b, v, draft)
  } else {
    highrise(l, shapes, b, draft)
    if (store) b?.at(0, 0, 5.83, 0, () => display(b, v, draft))
    else if (b) lobby(b, v, draft)
    shapes.push({ kind: 'box', half: store ? [5.38, .105, .53] : [2.86, .095, .82], at: store ? [0, 3.17, 6.36] : [0, 2.77, 6.71] })
  }
  if (b) {
    b.box(w - .18, .055, d - .18, 0, -.013, 0, works ? 0x9e9a90 : TILE[v % 4]!, home ? LOOK.wood : LOOK.paving, 0)
    if (!draft) interior(b, l, a, c, h)
  }
  return shapes
}

function interior(b: Batch, l: Lot, a: number, c: number, h: number) {
  const home = l.use === 'house', works = l.use === 'shed'
  const paint = home ? 0xffefcf : works ? 0x827570 : 0xf2debe
  if (home) livingRoom(b, l.variant)
  else if (works) loadingBay(b, l.variant)
  else if (l.use === 'shop' && l.variant === 2) bookRoom(b)
  const band = home ? 0x855138 : works ? 0x343b52 : 0x3d6265
  b.box(a * 2 - .4, .05, c * 2 - .4, 0, h, 0, paint, LOOK.plaster, 0)
    .box(a * 2 - .44, h, .02, 0, h / 2, -c + .224, paint, LOOK.plaster, 0)
  for (const e of [-1, 1]) {
    b.box(.02, h, 2 * c - .44, e * (a - .224), h / 2, 0, paint, LOOK.plaster, 0)
    b.box(.058, .19, 2 * c - .44, e * (a - .24), .105, 0, band, LOOK.wood, 0)
    // Outside, break up the blind walls behind the displays.
    if (!home) {
      for (const z of [-4.24, -1.43, 1.43, 4.24]) {
        b.box(.15, h, .26, e * (a + .04), h / 2, z - 1.13, band, LOOK.plaster, 0)
        b.box(.08, 1.31, 1.72, e * (a + .02), h - 1.17, z + .13, 0x4f7581, LOOK.gloss, 0)
        b.box(.17, .11, 1.92, e * (a + .03), h - 1.87, z + .13, paint, LOOK.matte, 0)
      }
      b.box(.16, h - .25, .18, e * (a - .23), h / 2, -c - .06, band, LOOK.metal, 0)
      b.box(1.92, 1.28, .09, e * (a - 2.57), h - 1.17, -c - .03, 0x34516a, LOOK.gloss, 0)
        .box(2.18, .12, .21, e * (a - 2.57), h - 1.865, -c - .035, paint, LOOK.plaster, 0)
    }
    b.box(home ? .66 : 1.95, .07, .4, e * a * .47, h - .055, -.45, 0xffe8b4, LOOK.lamp, 0)
  }
  b.box(a * 2 - .48, .18, .058, 0, .105, -c + .24, band, LOOK.wood, 0)
  if (!works) {
    b.box(1.78, .01, .95, 0, .021, c - .85, band, LOOK.matte, 0)
    if (home) {
      b.box(3.56, .01, 2.45, 0, .022, -.3, band, LOOK.matte, 0)
        .box(3.33, .01, 2.24, 0, .028, -.3, HOMES[l.variant]!.door, LOOK.matte, 0)
        .box(2.25, 1.27, .08, 0, 1.74, -c + .27, band, LOOK.wood, 0)
        .box(2.12, 1.14, .09, 0, 1.74, -c + .28, 0x86b3be, LOOK.gloss, 0)
      for (const e of [-1, 1]) b.box(1.05, .3, .11, e * .46, 1.54, -c + .32, e > 0 ? 0x437555 : 0x709455, LOOK.matte, 0, { rz: e * -.34 })
    } else b.box(5.72, .69, .09, 0, 3.116, -c + .24, band, LOOK.enamel, 0)
  }
}
