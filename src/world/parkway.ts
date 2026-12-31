import { makeRng } from '../core/math.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Site } from './context.ts'
import { CROSS, LOOP, washLane } from './layout.ts'
import { planter } from './planter.ts'
import { bench, bin } from './props.ts'
import { lamp } from './streetlight.ts'

const WALK = LOOP.x + 13.57, WIDTH = 2.78
const paths = [[-128, CROSS - 4.21], [CROSS + 4.21, 93]] as const

export function gravel(x: number, z: number): boolean {
  return Math.abs(Math.abs(x) - WALK) <= WIDTH / 2 && paths.some(([a, end]) => z >= a && z <= end) && !washLane(x, z)
}

/** A gravel walk behind the poplar avenue. Leave gaps at the tram,
 * both zebras and Backlash Lane, including the lines of sight. */
export function parkway(s: Site): void {
  const r = makeRng(81932), b = s.scenery
  for (const side of [-1, 1]) {
    const x = WALK * side
    for (const [a, z] of paths) {
      const d = z - a, mid = (a + z) / 2
      b.box(WIDTH, .052, d, x, -.019, mid, 0xd4b887, LOOK.asphalt, 0)
      for (const e of [-1, 1]) {
        b.box(.17, .056, d, x + 1.47 * e, -.011, mid, 0xb69b7e, LOOK.matte, 0)
        b.box(.47, .038, d, x + 1.78 * e, -.028, mid, 0x798339, LOOK.grass, 0)
      }
    }
    for (const z of [-124, -111, -98, -85, -72, -59, -46, -33, -23, 7, 20, 33, 46, 59, 75, 88]) {
      // Leave a sightline around the back of each taxi rank, even
      // when the cab stops short of the arrow.
      const row = side > 0 && z === 7 ? 5.7 : side < 0 && z === -85 ? -80.6 : side > 0 && z === 59 ? 56.2 : z
      s.trees.park(91.02 * side, row + r.range(-.42, .42), r, 'poplar')
    }
    // Spread shade across the walk, opening up opposite each bench.
    for (const [z, size] of [[-118, 1.4], [-89, 1.6], [-60, 1.4], [-40, 1.6], [-21.6, 1.4],
      [9, 1.6], [38, 1.4], [56, 1.6], [74, 1.6]] as const) {
      const offset = z === 9 && side > 0 ? -3.6 : z === 56 && side < 0 ? .72 : side * 1.1
      s.trees.park(98.14 * side, z + offset, r, 'shade', size)
    }
    for (const z of [-108.56, -78.46, -49.61, -17.78, 2.54, 23.4, 51.11, 84.55]) lamp(s, [96.463 * side, z], 0)
    for (const z of [-119, side > 0 ? -55.6 : -64, -16, 41, 78.55]) planter(s, 92.43 * side, z, r.int(0, 2))
    for (const z of [-93.2, -35, side > 0 ? 20.15 : 15, 63.9]) planter(s, 96.72 * side, z, r.int(0, 2))
    for (const z of [-104.5, -52.5, -27.5, 26.5, 81.5]) {
      bench(s, [92.45 * side, z, side * Math.PI / 2])
      bin(s, [92.376 * side, z + 1.96])
    }
  }
}
