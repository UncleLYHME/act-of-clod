import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { INK, type Tint } from './item.ts'

/** Top of the landing board in the local frame of the hive. */
export const BOARD = -0.36

/** Stacked wooden boxes with a recessed grip on each one. The entrance
 * is the gap below the bottom box, just behind the protruding board. */
export function hive(b: Batch, [paint]: Tint): void {
  const cedar = 0xba7141, cut = 0x66371f, wax = 0xffba37, lid = 0x84a9ad
  for (const side of [-1, 1]) {
    b.box(.085, .148, .605, side * .231, -.476, -.027, cedar, LOOK.wood, .007)
    b.box(.152, .054, .55, side * .228, BOARD + .027, -.03, cedar, LOOK.wood, .005)
  }
  b.box(.67, .042, .715, 0, BOARD - .021, .021, 0xeda95a, LOOK.wood, .007)
  b.box(.308, .054, .454, 0, BOARD + .027, -.032, INK, LOOK.matte, 0)
  for (let i = 0; i < 3; i++) {
    const y = -.18 + .26 * i, colour = i === 0 ? paint : i === 1 ? wax : 0xfff2cb
    // Four pieces of face board around the handhold, with a sloping sill.
    b.box(.62, .253, .532, 0, y, -.053, colour, LOOK.wood, .006)
    b.box(.62, .145, .039, 0, y - .054, .229, colour, LOOK.wood, 0)
    b.box(.62, .059, .039, 0, y + .097, .229, colour, LOOK.wood, 0)
    b.box(.182, .055, .013, 0, y + .042, .216, cut, LOOK.wood, 0)
    b.box(.176, .014, .037, 0, y + .025, .233, colour, LOOK.wood, 0, { rx: .46 })
    for (const side of [-1, 1]) {
      b.box(.22, .049, .039, side * .2, y + .043, .229, colour, LOOK.wood, 0)
      for (const depth of [-.258, .19]) {
        b.box(.023, .222, .044, side * .311, y, depth, cedar, LOOK.wood, 0)
      }
      for (const h of [-.086, .085]) b.cyl(.006, .006, .006, side * .278, y + h, .25, cut, LOOK.metal, 6, { rx: Math.PI / 2 })
    }
    b.box(.609, .01, .559, 0, y + .13, -.035, cut, LOOK.wood, 0)
  }
  // A small honeycomb mark stamped below the top handhold.
  for (const x of [-.036, 0, .036]) {
    const y = x ? .303 : .282
    b.cyl(.024, .024, .006, x, y, .25, cut, LOOK.wood, 6, { rx: Math.PI / 2 })
    b.cyl(.018, .018, .006, x, y, .254, wax, LOOK.paint, 6, { rx: Math.PI / 2 })
  }
  b.box(.706, .074, .65, 0, .512, -.03, lid, LOOK.metal, .01)
  b.box(.71, .017, .654, 0, .478, -.03, 0x436473, LOOK.metal, .004)
  for (const side of [-1, 1]) b.box(.016, .021, .643, side * .327, .539, -.03, 0xc0d1c7, LOOK.metal, 0)
}
