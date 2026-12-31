import type { Vector3 } from 'three'
import { TREAD, treadOf } from '../audio/tread.ts'
import { gravel } from '../world/parkway.ts'
import type { FlingWorld } from './fling.ts'

/** Landings and footsteps share the same contact sounds and prints. */
export function tread({ town, sound, walker }: FlingWorld, at: Vector3, k: number, left?: boolean): number {
  walker.underfoot?.spec.onTread?.(at, k)
  const step = walker.onStairs ? TREAD.stairs : town.indoors(walker.pos) ? TREAD.indoor
    : town.spout.wade(at, .39 + k * 1.19) || town.harbour.water.wade(at, .39 + k * 1.19) || town.east.parks.wade(at, .39 + k * 1.19) ? TREAD.pool
    : town.wash.splash(at, k) || town.railway.sprinkler.splash(at, k) || town.districts.works.splash(at, k) || town.east.parks.water.spray(at, k) ? TREAD.wet
    : walker.grip < .2 ? TREAD.snow : walker.grip < .8 ? TREAD.wet : TREAD.pavement
  town.footprints.strike(at, walker.yaw, step, left, walker.soles)
  let cue = treadOf(step, walker.soles?.kind)
  if (cue === TREAD.pavement) {
    const floor = walker.underfoot
    if (floor === town.east.shuttle.boat || floor === town.harbour.ferry.boat || floor === town.railway.van.body || floor === town.districts.boatyard.boat.body) cue = TREAD.boards
    else if (at.y < .12) {
      if (gravel(at.x, at.z)) cue = TREAD.gravel
      else if (town.meadow.brushing(at.x, at.z)) cue = TREAD.grass
    }
  }
  sound.play('step', { k, at, step: cue })
  return step
}
