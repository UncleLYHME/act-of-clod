import type { Batch } from '../gfx/batch.ts'
import { makeRng } from '../core/math.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Bay } from './facade.ts'
import type { Site } from './context.ts'

const IRON = 0x445162, COLLAR = 0x677179

/** Each floor owns its own section of drainpipe. The brackets go with the wall. */
export function downspout(b: Batch, bay: Bay, side: number): void {
  const x = side * (bay.w / 2 - 0.2), lo = Math.max(0.38, bay.y0)
  b.cyl(0.069, 0.069, bay.y1 - lo, x, (lo + bay.y1) / 2, 0.11, IRON, LOOK.metal, 8)
  b.cyl(0.084, 0.082, 0.12, x, lo + 0.18, 0.11, COLLAR, LOOK.metal, 8)
  b.box(0.22, 0.06, 0.125, x, lo + 0.18, 0.05, IRON, LOOK.metal, 0)
  if (!bay.y0) {
    b.cyl(0.068, 0.081, 0.33, x, 0.28, 0.21, IRON, LOOK.metal, 9, { rx: -0.69 })
    b.cyl(0.064, 0.064, 0.016, x, 0.15, 0.319, 0x1e232f, LOOK.matte, 9, { rx: -0.69 })
  }
}

/** The small wall light over a tradesman's entrance. */
export function porch(b: Batch): void {
  const x = 1.36, y = 2.34
  b.box(0.18, 0.34, 0.1, x, y, 0.054, IRON, LOOK.metal, 0.012)
  b.box(0.055, 0.065, 0.28, x, y + 0.1, 0.188, IRON, LOOK.metal, 0)
  b.cyl(0.08, 0.22, 0.133, x, y + 0.04, 0.32, 0x475849, LOOK.gloss, 12)
  b.cyl(0.117, 0.08, 0.2, x, y - 0.12, 0.32, 0xffda91, LOOK.lamp, 10)
  b.cyl(0.09, 0.035, 0.056, x, y - 0.23, 0.32, IRON, LOOK.metal, 10)
}

/** The narrow service lanes end at the gardens. The setts sit flush with
 * the grass, with iron drains on the low side and grass breaking up the kerb. */
export function lanes(s: Site): void {
  const r = makeRng(9983), b = s.scenery
  const path = (x: number, z: number, yaw: number, length: number): void => {
    const across = Math.abs(yaw) === Math.PI / 2
    s.yards.paving(x, z, across ? length : 2.24, across ? 2.24 : length)
    b.at(x, 0, z, yaw, () => {
      b.box(2.24, 0.05, length, 0, -0.023, 0, 0x968979, LOOK.setts, 0)
      b.box(0.28, 0.056, length, 1.07, -0.021, 0, 0x756f6c, LOOK.paving, 0)
      b.box(0.11, 0.07, length, -1.065, -0.02, 0, 0xbba28b, LOOK.plaster, 0)
      for (let dz = -length / 2 + 3; dz < length / 2; dz += 8.5) {
        b.box(0.31, 0.025, 0.68, 1.02, 0.001, dz, 0x33313b, LOOK.matte, 0)
        for (let n = -3; n <= 3; n++) b.box(0.27, 0.021, 0.04, 1.02, 0.013, dz + n * 0.086, COLLAR, LOOK.metal, 0)
      }
      for (let dz = -length / 2 + 0.5; dz < length / 2; dz += r.range(0.7, 2.2)) {
        const side = r.chance(0.5) ? 1 : -1
        for (let n = 0; n < 6; n++) {
          const tilt = r.range(-0.87, 0.87)
          b.cyl(0, r.range(0.035, 0.082), r.range(0.11, 0.34), side * r.range(1.22, 1.54), 0.04, dz + r.range(-0.22, 0.22),
            r.pick([0x5c7b48, 0x72933c, 0x92a34c, 0x577448] as const), LOOK.matte, 4, { rz: tilt, rx: tilt * 0.6 })
        }
      }
    })
  }
  for (const side of [-1, 1]) {
    path(side * 25.1, 23.5, side > 0 ? 0 : Math.PI, 47)
    path(side * 50.05, -65.5, side > 0 ? 0 : Math.PI, 47.8)
  }
  path(0, -111.06, Math.PI / 2, 69)
  path(0, 83.66, -Math.PI / 2, 47)
}
