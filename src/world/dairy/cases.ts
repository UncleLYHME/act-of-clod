import * as THREE from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

export const DAIRY_BLUE = 0x205599, MILK = 0xfff6dd, FOIL = 0xdf4330
const SLAT = 0x347ab7, STRAP = 0x173d7a
const glass = new THREE.LatheGeometry([
  [0, 0], [.064, 0], [.075, .013], [.075, .184], [.071, .208],
  [.041, .263], [.034, .285], [.034, .303], [.04, .309], [.04, .319], [0, .319],
].map(([r, h]) => new THREE.Vector2(r, h)), 10)

/** Square-shouldered pints with crimped foil caps. The rounded edge
 * at the heel catches a line of light inside the blue crates. */
export function pint(b: Batch, x: number, y: number, z: number, foil = FOIL): void {
  b.put(glass, MILK, LOOK.gloss, x, y, z)
    .cyl(.039, .046, .023, x, y + .321, z, foil, LOOK.metal, 10)
    .cyl(.0758, .0758, .034, x, y + .139, z, foil, LOOK.paint, 10)
}

/** Open handholds on the ends. A tray and a stack of three empty
 * return trays can share the same runners. */
export function rack(b: Batch, x: number, y: number, z: number): void {
  b.box(.831, .045, .703, x, y + .023, z, STRAP, LOOK.gloss, 0)
  for (const e of [-1, 1]) {
    const u = x + e * .404, v = z + e * .339
    for (const h of [.054, .183]) {
      b.box(.043, .048, .709, u, y + h, z, DAIRY_BLUE, LOOK.gloss, 0)
        .box(.846, .048, .039, x, y + h, v, DAIRY_BLUE, LOOK.gloss, 0)
    }
    for (let j = -3; j <= 3; j++) {
      b.box(.034, .129, .047, u, y + .116, z + j * .104, SLAT, LOOK.gloss, 0)
      if (Math.abs(j) > 1) b.box(.058, .131, .035, x + .12 * j, y + .116, v, SLAT, LOOK.gloss, 0)
    }
    b.box(.267, .025, .047, x, y + .178, v, STRAP, LOOK.gloss, 0)
  }
}

export function bottled(b: Batch, x: number, y: number, z: number, foil = FOIL): void {
  rack(b, x, y, z)
  for (const i of [-1.5, -.5, .5, 1.5]) {
    for (const k of [-1, 0, 1]) pint(b, x + i * .19, y + .046, z + k * .206, foil)
  }
}
