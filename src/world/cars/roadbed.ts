import { asphalt, paved } from '../ground.ts'
import { YARD } from '../layout.ts'
import { DISC } from '../park/spin.ts'
import { gravel } from '../parkway.ts'
import { nearest, RAIL } from '../rail/line.ts'
import { footpath } from '../streets/plan.ts'
import type { Yards } from '../streets/yards.ts'

// The outside plank on each side of the crossing overhangs the ballast.
const HALF_DECK = .736 + .549 / 2

/** What a tyre or a bare brake disc meets on the town's shared ground
 * collider. Railway boards cross the asphalt, and the gravel walk
 * continues past the ends of the paved paths. */
export function roadbed(yards: Yards, x: number, z: number) {
  if ((x - DISC.x) ** 2 + (z - DISC.z) ** 2 < DISC.pad ** 2) return 'rubber'
  if (Math.abs(x - RAIL.x) < RAIL.radius + HALF_DECK) {
    const { gap } = nearest(x, z)
    if (Math.abs(gap - RAIL.gauge / 2) < .043) return 'hard'
    if (gap < HALF_DECK && Math.abs(z - YARD) < 3.024) return 'timber'
    if (gap < .922) return 'gravel'
  }
  // The two court drives are laid over the gravel. Other paths stop at it.
  if (asphalt(x, z) || paved(x, z) || yards.paved(x, z, true)) return 'hard'
  if (gravel(x, z)) return 'gravel'
  return footpath(x, z) ? 'hard' : 'grass'
}
