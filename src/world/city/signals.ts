import { AVENUE, LANE } from './avenues.ts'
import type { Point } from './blocks.ts'
import type { Junction, Lane } from './lanes.ts'

export type Aspect = 0 | 1 | 2
export const RED = 0, AMBER = 1, GREEN = 2
// Busy junctions on the long streets. Leave Sandy and the diagonal
// avenues through Ladd's Gardens clear of masts in the middle of the road.
const coordinated = new Map([
  [-220, [328, 552, 808]],
  [-148, [328, 488, 680, 808, 1000]],
  [-80, [552, 936]],
  [-48, [328, 648, 808]],
  [14, [328, 552, 648, 808, 1000]],
  [108, [328, 488, 936]],
  [204, [488, 872]],
])

export function signalled(j: Junction) {
  return j.school || !!coordinated.get(j.z)?.includes(j.x)
}

/** The half width of the road we must cross. */
export function width(j: Junction, across: boolean) {
  return j.exits.find(e => !!e.dx !== across)?.half ?? 0
}

/** Heading into a junction, the lamp stands on the far left. Its
 * face looks back along the road. Leave the paving behind it clear. */
export function pole(into: Lane) {
  const { dx, dz, half, to } = into
  const reach = to.school ? 2.66 : width(to, !!dx) + .54
  return { x: to.x + dx * reach + dz * (half + .54),
    z: to.z + dz * reach - dx * (half + .54), yaw: Math.atan2(-dx, -dz) }
}

/** Space between the driver's bumper and the junction centre. */
export function stopLine(into: Lane) {
  if (into.to.school) return 1.74
  return (width(into.to, !!into.dx) || AVENUE) + (signalled(into.to) ? 3.15 : 2.24)
}

/** Every pair gets a short all-red before the next street opens.
 * Offset the next lights by the time to travel there at town speed. */
export function aspect(at: Point, across: boolean, time: number): Aspect {
  const cycle = (time + 180 - at.x / 9 - at.z / 12 + (across ? 0 : 11)) % 22
  return cycle < 7.2 ? GREEN : cycle < 9.5 ? AMBER : RED
}

const CLEAR = 2.7, LAST = 5.55, RELEASE = 10.75
/** A call latches even while the previous queue of vehicles pulls
 * away. Nobody gets a walk signal until the last car is clear. */
export class School {
  readonly at: Point
  private age = 0
  private rest = 0
  pending = false
  constructor(at: Point) { this.at = at }

  get light(): Aspect {
    return this.age >= 2.1 ? RED : this.age > 0 ? AMBER : GREEN
  }
  get walk() { return this.age >= CLEAR && this.age < LAST }
  get clearing() { return this.age >= LAST }
  get waiting() { return this.pending || this.age > 0 && this.age < CLEAR }

  call() {
    if (!this.age || this.clearing) this.pending = true
  }

  includes(p: Point) {
    return Math.abs(p.x - this.at.x) < 1.57 && Math.abs(p.z - this.at.z) < LANE + .16
  }

  reset() {
    this.age = this.rest = 0
    this.pending = false
  }

  step(h: number, car: boolean, pedestrian: boolean) {
    this.rest = Math.max(0, this.rest - h)
    if (!this.age) {
      if (!this.pending || this.rest > 0) return
      this.pending = false
    }
    if (this.age < CLEAR && this.age + h >= CLEAR && car) return
    this.age += h
    if (this.age >= RELEASE && !pedestrian) {
      this.age = 0
      this.rest = 4.8
    }
  }
}
