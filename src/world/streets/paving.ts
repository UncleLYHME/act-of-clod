import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { CROSS, LOOP, SPURS, WASH, YARD } from '../layout.ts'
import { drains, FLAGS, LINKS, ZEBRAS, type RoadPoint } from './plan.ts'

const STONE = 0xcabdac, SAND = 0xd5bc95, WHITE = 0xf5ecdc
const { x: X, half: W, north: N, south: S } = LOOP
const inside = X - W - FLAGS, outside = X + W + FLAGS
const turn = Math.PI / 2

/** Flush gratings at the low points beside each kerb. */
function gully(b: Batch, x: number, z: number, angle: number): void {
  b.at(x, 0, z, angle, () => {
    b.box(.413, .019, .768, 0, .016, 0, 0x454450, LOOK.metal, 0)
      .box(.351, .016, .702, 0, .025, 0, 0x222632, LOOK.rubber, 0)
    for (let i = -3; i <= 3; i++)
      b.box(.373, .018, .041, 0, .032, .092 * i, 0x756f72, LOOK.metal, 0)
  })
}

/** A lane each way. The left-hand lane stops before the stripes. */
function stripes(b: Batch, mark: RoadPoint): void {
  b.at(mark.x, 0, mark.z, mark.across ? turn : 0, () => {
    for (let j = -5; j <= 5; j++)
      b.box(.433, .022, 2.65, j * .79, .027, 0, WHITE, LOOK.matte, 0)
    for (const e of [-1, 1]) {
      b.box(4.06, .018, .195, e * LOOP.lane, .027, -e * 1.97, WHITE, LOOK.matte, 0)
      const x = e * (W + .475)
      b.box(.89, .03, 2.77, x, .015, 0, 0xc86945, LOOK.paving, 0)
      for (let j = -6; j <= 6; j++) {
        b.box(.676, .017, .079, x, .028, j * .205, 0xe5945e, LOOK.matte, 0)
      }
    }
  })
}

/** A continuous walking loop beside the traffic, with narrower paths
 * along the service lanes. Cut the edges at each driveway. */
export function pavements(b: Batch): void {
  const flags = (x: number, z: number, w: number, d: number, y = .012, color = STONE) =>
    b.box(w, .042, d, x, y - .021, z, color, LOOK.paving, 0)
  for (const e of [-1, 1]) {
    const east = e === 1
    for (const z of LINKS) {
      if (east && Math.abs(z - WASH.exit) < WASH.half + 1.5) continue
      // Butt up to the gravel edge without covering it.
      flags(e * (outside + 93.016) / 2, z, 93.016 - outside, 2.42, .015, SAND)
    }
    for (const side of [-1, 1]) {
      // The connection to the tram stop, on the far bank of the main road.
      flags(e * (outside + 93.016) / 2, CROSS + side * 5.34, 93.016 - outside, 2.28, .016)
      const z = YARD + side * 4
      if (side > 0) {
        const a = SPURS.south + 3.45, end = SPURS.south - 3.45
        flags(e * (inside + a) / 2, z, inside - a, 2)
        flags(e * (end + 24) / 2, z, end - 24, 2)
      } else flags(e * (inside + 24) / 2, z, inside - 24, 2)
      // Join the southern fair road and the northern football ground.
      const low = YARD + 5, high = S - W - FLAGS
      flags(e * (SPURS.south + side * 4.28), (low + high) / 2, 1.66, high - low)
      const top = N + W + FLAGS
      flags(e * (SPURS.north + side * 4.28), (top + SPURS.top) / 2, 1.66, SPURS.top - top)
    }
  }
  for (const d of drains()) gully(b, d.x, d.z, d.across ? turn : 0)
  for (const mark of ZEBRAS) stripes(b, mark)
}
