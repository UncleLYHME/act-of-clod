import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import type { ItemKey } from '../rooms/items.ts'
import type { Lot } from './blocks.ts'
import { fit } from './fittings.ts'
import { displayTable } from './readingroom.ts'
import { bookcase } from './stacks.ts'

const WOOD = 0x583622, BRASS = 0xc88a3f, GLASS = 0x8fb2ac
export function bookRoom(b: Batch) {
  for (const e of [-1, 1]) {
    b.box(.032, 3.44, 11.54, e * 5.745, 1.82, 0, 0x325655, LOOK.plaster, 0)
      .box(.22, .154, 11.48, e * 5.61, 3.17, 0, WOOD, LOOK.wood, 0)
      .box(.07, .026, 11.48, e * 5.488, 3.16, 0, BRASS, LOOK.metal, 0)
    for (const z of [-3.53, .02, 3.39]) {
      b.cyl(.018, .018, .77, 2.28 * e, 3.4, z, BRASS, LOOK.metal, 5)
        .cyl(.083, .267, .26, 2.28 * e, 2.94, z, 0x285148, LOOK.enamel, 12)
        .cyl(.248, .198, .081, 2.28 * e, 2.794, z, 0xffdf9e, LOOK.lamp, 12)
    }
    b.box(3.92, .018, 3.48, 2.79 * e, .031, .87, 0x813b38, LOOK.matte, 0)
      .box(3.67, .012, 3.26, 2.79 * e, .043, .87, 0xd89e5a, LOOK.matte, 0)
      .box(3.59, .01, 3.18, 2.79 * e, .051, .87, 0x963f32, LOOK.matte, 0)
  }
  // A fanlight over the till and a cluster of prints above the chair.
  b.box(11.52, 3.49, .032, 0, 1.79, -5.736, 0x365552, LOOK.plaster, 0)
    .box(1.81, 1.07, .061, -.54, 1.368, -5.689, GLASS, LOOK.gloss, 0)
    .cyl(.901, .901, .05, -.54, 1.89, -5.677, GLASS, LOOK.gloss, 28, { rx: Math.PI / 2 })
    .ring(.91, .067, -.54, 1.89, -5.627, WOOD, LOOK.wood)
    .box(1.86, .049, .088, -.54, 1.89, -5.625, WOOD, LOOK.wood, 0)
  for (const e of [-1, 1]) b.box(.078, 1.14, .08, -.54 + .91 * e, 1.343, -5.622, WOOD, LOOK.wood, 0)
  for (let i = -2; i <= 2; i++) {
    const a = i * .515
    b.box(.034, .88, .037, -.54 + .44 * Math.sin(a), 1.89 + .44 * Math.cos(a), -5.618, BRASS, LOOK.metal, 0, { rz: -a })
  }
  for (let i = 0; i < 3; i++) {
    const x = 1.1 + .59 * i, y = i === 1 ? 1.95 : 1.67
    b.box(.53, .8, .055, x, y, -5.693, WOOD, LOOK.wood, 0)
      .box(.442, .708, .024, x, y, -5.656, 0xffedc5, LOOK.matte, 0)
      .box(.337, .485, .017, x, y + .051, -5.637, [0xad5442, 0x5e7992, 0xc6923e][i]!, LOOK.matte, 0)
      .cyl(.11, .11, .024, x, y + .128, -5.622, 0xffeab1, LOOK.matte, 10, { rx: Math.PI / 2 })
      .box(.231, .041, .018, x, y - .276, -5.632, WOOD, LOOK.matte, 0)
  }
}

export function bookshop(s: Site, l: Lot, index: number, put: (k: ItemKey, x: number, z: number, turn?: number) => unknown) {
  let title = index
  for (const e of [-1, 1]) {
    for (const z of [-3.43, -1.22, .99, 3.2]) bookcase(s, l, e * 5.425, z, -e * Math.PI / 2, 'tall', title++)
    bookcase(s, l, 3.81 * e, -5.39, 0, 'tall', title++)
    fit(s, l, 2.645 * e, .9, -e * .084, {
      name: 'Bookseller’s table', model: displayTable, size: [2.36, .99, 1.18], mass: 42, price: 370,
    })
  }
  put('armchair', 1.94, -4.49, -.56)
  put('desk', -1.26, -3.47)
  put('gramophone', -3.57, -2.07)
  put('monstera', 3.94, -2.52)
  put('armchair', -3.75, 4.02, 2.23)
  put('bookpile', 3.3, 4.31)
}
