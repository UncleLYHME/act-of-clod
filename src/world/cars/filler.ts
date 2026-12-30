import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { distance } from './views.ts'

// A capless inlet just above the driver's rear wheel. Drawing, reach
// checks and the end of the spout all use the same point on the body.
const hatch = { x: -.893, y: .198, z: -1.23 }
const van = { x: -.984, y: .232, z: -1.26 }
export const filler = (truck: boolean) => truck ? van : hatch

export function drawFiller(b: Batch, truck: boolean): void {
  if (distance(b)) return
  const { x, y, z } = filler(truck), side = { rz: Math.PI / 2 }
  b.cyl(.098, .098, .026, x + .01, y, z, 0x282837, LOOK.rubber, 16, side)
    .cyl(.084, .084, .019, x - .005, y, z, 0xffc842, LOOK.paint, 16, side)
    .cyl(.067, .067, .013, x - .013, y, z, 0x273041, LOOK.matte, 16, side)
    .ring(.044, .007, x - .021, y, z, 0xc6ced1, LOOK.metal, { ry: Math.PI / 2 }, 14)
}
