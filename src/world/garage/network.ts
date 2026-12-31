import type { Thing } from '../../physics/thing.ts'
import { RIVER } from '../city/avenues.ts'
import type { Site } from '../context.ts'
import type { Rounds } from '../streets/rounds.ts'
import type { Yards } from '../streets/yards.ts'
import { Lift } from './lift.ts'
import { originalGarage, workshops } from './locations.ts'

/** A physical crew and rack at each site. Only the player holds the
 * service brake, so only one car can be on a lift at a time. */
export class Garages {
  readonly bays: Lift[]
  active: Lift

  constructor(s: Site, yards: Yards) {
    this.bays = [originalGarage, ...workshops].map(site => new Lift(s, yards, site))
    this.active = this.bays[0]!
  }

  staff(rounds: Rounds) {
    for (const bay of this.bays) bay.staff(rounds)
  }

  nearest(at: { x: number; z: number }): Lift {
    // A tow stays on its bank. A wreck on the northern stretch of the
    // old ring road shouldn't be sent across Burnside Bridge.
    if (at.x < RIVER.x) return this.bays[0]!
    let best = this.bays[1]!, distance = Infinity
    for (let i = 1; i < this.bays.length; ++i) {
      const bay = this.bays[i]!
      const d = (at.x - bay.place.x) ** 2 + (at.z - bay.place.z) ** 2
      if (d < distance) { distance = d; best = bay }
    }
    return best
  }

  dispatch(car?: Thing) {
    if (!car) return
    const bay = this.nearest(car.body.translation())
    if (bay.accepts(car)) return bay.place
  }

  guide(car: Thing, h: number, brake: boolean, leaving: boolean) {
    const next = this.nearest(car.body.translation())
    if (next !== this.active) {
      this.active.reset()
      this.active = next
    }
    return next.guide(car, h, brake, leaving)
  }

  reset() {
    this.active.reset()
    this.active = this.bays[0]!
  }
}
