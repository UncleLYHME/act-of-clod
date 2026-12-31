import { Itinerary, type Hall, type Leg, type Mode, type Passage } from './itinerary.ts'
import type { RailPlan } from './rail-guide.ts'
import type { Point, Survey } from './survey.ts'

const gap = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z)
const copy = (p: Point): Point => ({ x: p.x, z: p.z })
export interface Trail {
  /** Remaining corners after the player, with the mode used to reach each. */
  legs: Leg[]
  aim: Point
  metres: number
  park: boolean
  via?: Hall
  rail?: RailPlan
}

function closest(p: Point, a: Point, b: Point): Point {
  const u = b.x - a.x, v = b.z - a.z
  const f = Math.min(1, Math.max(0, ((p.x - a.x) * u + (p.z - a.z) * v) / (u * u + v * v || 1)))
  return { x: a.x + f * u, z: a.z + f * v }
}

/** Track progress along the printed route. A passing car can push us
 * a long way off course. In that case start over from the new street. */
export class Directions {
  private readonly survey: Survey
  private readonly shops: readonly Passage[]
  private search?: Itinerary
  private route: Leg[] = []
  private mode?: Mode
  private ferry = false
  private goal?: Point
  private origin?: Point
  private last?: Point
  private trail: Trail | null = null
  private cursor = 0
  private sideStreet = false

  constructor(survey: Survey, shops: readonly Passage[] = []) {
    this.survey = survey
    this.shops = shops
  }

  reset(): void {
    this.mode = undefined
    this.trail = null
  }

  get via(): Hall | undefined { return this.trail?.via }

  private get planner(): Itinerary {
    return this.search ??= new Itinerary(this.survey, this.shops)
  }

  /** The route search owns a large scratch grid. Each synchronous search
   * returns independent legs, so only progress needs a separate tracker. */
  preview(): Directions {
    const view = new Directions(this.survey, this.shops)
    view.search = this.planner
    return view
  }

  follow(at: Point, to: Point, mode: Mode, ferry: boolean, turnIn = 3.5,
    bay?: { approach(start: Point, joins?: (via: Point, next: Point) => boolean): Point[] }): Trail | null {
    const changed = this.mode !== mode || this.ferry !== ferry || !this.goal || gap(this.goal, to) > .85 ||
      this.route.some(leg => leg.hall && !leg.hall.shop.open())
    if (!changed && this.last && !gap(this.last, at)) return this.trail
    this.last = copy(at)
    const drive = mode !== 'walk'
    const tolerance = !drive ? 1.6 : this.cursor + 1 === this.route.length ? Math.max(4, turnIn + .5) : 4
    let next = 0, best = Infinity
    // Only follow the part of the route we can use in this vehicle.
    // Passing a later footpath shouldn't make the driving leg disappear.
    if (!changed) for (let i = this.cursor; i < this.route.length; i++) {
      const b = this.route[i]!
      if (drive && b.by !== 'drive') break
      const a = this.route[i - 1] ?? this.origin ?? b
      const distance = gap(at, closest(at, a, b))
      if (distance < best) { best = distance; next = i }
    }
    if (changed || best > tolerance && (!this.origin || gap(this.origin, at) > tolerance)) {
      this.origin = copy(at)
      this.goal = copy(to)
      this.mode = mode
      this.ferry = ferry
      // A longer run-up helps a van coming straight down the street.
      // Reject it when a side road would require doubling back to the bay.
      this.sideStreet = false
      let runUp: Leg[] | undefined
      let [lane, ...entry] = bay?.approach(at, (via, next) => {
        const path = this.planner.find(at, via, mode, ferry)
        const a = path.at(-2), b = path.at(-1)
        if (!a || !b || (b.x - a.x) * (next.x - via.x) + (b.z - a.z) * (next.z - via.z) <= 0) {
          this.sideStreet = true
          return false
        }
        runUp = path
        return true
      }) ?? []
      // A signed route right from the kerb already includes its merge.
      // Snapping to the closest grid cell first would point sideways.
      this.route = bay && (!lane || gap(lane, at) < .01) ? [{ ...copy(at), by: 'drive' }]
        : runUp ?? this.planner.find(at, lane ?? to, mode, ferry)
      // Starting just west of a bay can still bring us to the junction
      // on its east. Use the window on the way in, without driving past it.
      if (bay && lane && this.sideStreet) {
        const corner = this.route.findLast(p => gap(p, to) > 12)
        if (corner && gap(corner, to) < 22 && gap(corner, lane) > 12) {
          const [near, ...turn] = bay.approach(corner)
          if (near && gap(near, corner) < 12) {
            this.route = this.planner.find(at, near, mode, ferry)
            entry = turn
          }
        }
      }
      if (bay && this.route.length) {
        for (const p of [...entry, to]) this.route.push({ ...copy(p), by: 'drive' })
      }
      // A narrow alley can put the first mapped square several metres
      // away. Guide the walker out before aiming round the first bend.
      next = this.route.length > 1 &&
        (drive ? this.route[1]!.by === 'drive' : gap(at, this.route[0]!) <= tolerance) ? 1 : 0
    }
    if (!this.route.length) return this.trail = null
    // Look through a turn only when close. A long look-ahead is useful
    // at the wheel but can take a walker through the corner of a shop.
    while (next + 1 < this.route.length) {
      const after = this.route[next + 1]!
      if (drive && after.by !== 'drive') break
      // The grid can round a corner with a one-cell bevel. Count
      // that final diagonal as part of the turn into the forecourt.
      const here = this.route[next]!
      const ahead = next + 2 === this.route.length ? turnIn :
        next + 3 === this.route.length ? Math.max(3.5, turnIn - Math.max(Math.abs(here.x - after.x), Math.abs(here.z - after.z))) : 3.5
      if (gap(at, here) >= (drive ? ahead : after.hall ? .73 : .46)) break
      ++next
    }
    this.cursor = next
    const end = this.route.at(-1)!
    const legs = this.route.slice(next), first = legs[0]!
    const park = mode === 'park' && legs[1]?.by === 'walk' && gap(at, first) < 4
    const via = legs.find(l => l.hall)?.hall
    let aim = first.hall?.entry ?? (!drive && first === end && gap(at, first) < 1 ? to : first)
    // Rejoin the lane ahead of the bonnet. Aiming straight for a bend
    // eighty metres away from the parking bay cuts through parked cars.
    const before = this.route[next - 1]
    if (before && !first.hall && first.by !== 'ferry') {
      const p = closest(at, before, first), along = gap(p, first), lead = drive ? 6.5 : 1.6
      if (along > lead) {
        const x = p.x + (first.x - p.x) * lead / along
        const z = p.z + (first.z - p.z) * lead / along
        aim = { x, z }
        if (gap(p, at) > .04) legs.unshift({ x, z, by: first.by })
      }
    }
    // Look through the last junction early enough to straighten a van
    // before it reaches the box. Keep tracking the road into the turn
    // until we cross it, even when the grid puts a bevel on that corner.
    const lane = this.sideStreet && next + 3 < this.route.length && this.route.at(-3)
    if (lane && gap(at, first) < 7.8 && gap(first, end) < 22 && gap(first, lane) < 12) aim = lane
    // The centre of the walker has to pass the sill before the floor
    // plan takes over. Keep pointing into the lobby during that stride.
    if (first.hall && gap(at, aim) < 1.05) {
      const { entry, exit } = first.hall
      aim = { x: entry.x + (exit.x - entry.x) * .14, z: entry.z + (exit.z - entry.z) * .14 }
    }
    if (park) aim = legs[1] && gap(at, legs[1]) > .2 ? legs[1] : via?.entry ?? to
    let previous = at, metres = gap(end, to)
    for (const bend of legs) {
      metres += gap(previous, bend)
      previous = bend
    }
    return this.trail = { legs, aim, metres: Math.round(metres), park, via }
  }
}
