import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import type { Footprint } from './blocks.ts'
import { editions } from './editions.ts'
import { fit } from './fittings.ts'
import { Volume } from './lending.ts'

const spines = [0x764949, 0x405574, 0xbc5639, 0x83b2ab, 0xffdf89, 0x913c2d, 0x335954, 0xea8751, 0xe2cbac, 0xd18c9a, 0x8a5163]
type Case = 'low' | 'tall' | 'home'
const rows = { low: 3, home: 4, tall: 7 }
const width = { low: 2.18, home: 1.6, tall: 2.14 }
const rise = .386, third = .155 + rise * 2

/** The top of a low stack is below eye level. At a bookseller the
 * cases reach right up to the picture rail. Leave a face-out space in
 * the third row, with the binding of the featured book facing out. */
export function stack(b: Batch, type: Case, seed: number, draft: boolean) {
  const n = rows[type], w = width[type], h = height(type)
  const pale = type === 'low', trim = pale ? 0xf7eddb : 0x653321, stile = pale ? 0xd9ae7d : 0x8a4c31
  const back = pale ? 0xb79062 : 0x372225
  b.box(w, h, .051, 0, h / 2, -.202, back, LOOK.wood, 0)
    .box(w, .136, .422, 0, .068, 0, trim, LOOK.wood, 0)
    .box(w + .026, .077, .467, 0, h - .0385, 0, stile, LOOK.wood, 0)
  for (const e of [-1, 1]) b.box(.061, h, .44, e * (w / 2 - .031), h / 2, 0, trim, LOOK.wood, 0)
  if (draft) {
    for (let j = 0; j < n; j++) b.box(w - .13, .29, .3, 0, .32 + j * rise, .02, spines[(j + seed) % spines.length]!, LOOK.matte, 0)
    return
  }
  for (let j = 0; j < n; j++) {
    const y = .155 + j * rise
    b.box(w - .12, .038, .454, 0, y - .019, 0, trim, LOOK.wood, 0)
    // Different sizes, title bands and spine colours, with library
    // call numbers running along the foot of the lighter stacks.
    const span = w / 2 - .079, m = Math.floor(span * 10)
    for (const side of [-1, 1]) {
      let x = j === 2 ? .206 : .006
      for (let i = 0; i < m + 5 && x + .048 < span; i++) {
        const code = i * 7 + j * 23 + seed * 13 + (side === 1 ? 47 : 0)
        const depth = .216 + .019 * (code % 6), tint = spines[(code + i * j) % spines.length]!
        const height = .201 + .022 * (code % 7)
        const dx = Math.min(span - x, .063 + (code % 5) * .012)
        const u = side * (x + dx / 2), v = .168 + (code % 4) * .011
        b.box(dx - .003, height, depth, u, y + height / 2, v - depth / 2, tint, LOOK.matte, 0)
        if (i % 3 !== 2) b.box(dx * .97, i % 2 ? .049 : .014, .007, u, y + (pale ? .058 : height - .051), v,
          pale || i % 2 ? 0xffebc3 : 0xe9ac47, LOOK.matte, 0)
        x += dx
      }
    }
  }
  b.box(.372, .033, .29, 0, third + .016, .132, 0xe2ad4b, LOOK.metal, 0)
    .box(.296, .064, .014, 0, third - .021, .246, pale ? 0x216c67 : 0xb83928, LOOK.enamel, 0)
  if (type === 'tall') {
    b.box(w + .071, .13, .53, 0, h - .12, 0, trim, LOOK.wood, 0)
      .box(w + .071, .027, .022, 0, h - .087, .268, 0xdba463, LOOK.metal, 0)
      .box(w - .28, .029, .065, 0, h - .195, .222, 0xffda9a, LOOK.lamp, 0)
  }
}

const height = (type: Case) => .182 + rows[type] * rise + (type === 'tall' ? .145 : 0)
export function bookcase(s: Site, room: Footprint, x: number, z: number, turn: number, type: Case, index: number) {
  const h = height(type)
  const rack = fit(s, room, x, z, turn, {
    name: type === 'tall' ? 'Oak bookcase' : type === 'low' ? 'Library stack' : 'Bookcase',
    finish: String(index % 4), model: (b, draft) => stack(b, type, index % 4, draft),
    size: [width[type], h, .46], mass: type === 'tall' ? 72 : 44, price: 420,
  })
  const shelf = s.fixtures.add(rack, 'shelf', 0, third + .201 - h / 2, .211)
  shelf.book = new Volume(s, shelf, editions[index % editions.length]!)
  return rack
}
