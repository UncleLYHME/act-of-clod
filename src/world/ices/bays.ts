import { Vector3 } from 'three'
import type { Point } from '../city/blocks.ts'
import { kerb } from '../city/avenues.ts'
import { junctions } from '../city/lanes.ts'
import { pitches } from '../city/calls.ts'
import { LOOP } from '../layout.ts'

/** Each lay-by faces with the traffic. Local x points from the road
 * towards the customer, local z points along the kerb. */
export class Bay {
  readonly name: string
  readonly x: number
  readonly z: number
  readonly yaw: number
  readonly aim: Vector3
  readonly stand: Vector3
  /** Half the adjoining street width for an East Bank pull-in. */
  readonly street?: number
  constructor(name: string, x: number, z: number, yaw: number, street?: number) {
    this.street = street
    this.name = name
    this.x = x
    this.z = z
    this.yaw = yaw
    this.aim = this.point(0, 0)
    this.stand = this.point(4.812, -.841)
  }

  point(out: number, along: number): Vector3 {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw)
    return new Vector3(this.x + c * out + s * along, .88, this.z - s * out + c * along)
  }

  /** Aim for the near traffic lane, then ease into the marked box.
   * Taxis have one passenger door, so approach those from behind. */
  protected enter(at: Point, taxi: boolean, joins?: (via: Point, next: Point) => boolean): Vector3[] {
    const dx = at.x - this.x, dz = at.z - this.z
    const along = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)
    const side = !taxi && along > 0 ? 1 : -1
    if (Math.hypot(dx, dz) < 6.7) return []
    const turn = this.point(-.89, side * 4.79)
    if (side * along >= 0 && Math.hypot(dx, dz) < 11) return [turn]
    const lane = (d: number) => this.point(-1.97 - this.street! * .54, side * d)
    const route = [lane(10.12), turn]
    // A right-angle turn just before the box sends a long van across
    // both lanes. Join the approach before that junction when possible.
    if (!taxi && Math.hypot(dx, dz) > 28) {
      const line = this.point(-1.97 - this.street!, side * 15.5)
      const early = lane(24)
      if (kerb(early.x, early.z) < -1.4 && junctions.some(j => Math.hypot(j.x - line.x, j.z - line.z) < 5.5) &&
          (!joins || joins(early, route[0]!))) route.unshift(early)
    }
    return route
  }

  /** Enter from the outer lane a van-length before the parking marks.
   * Finish parallel to the curb. The quay sits at the start of a bend. */
  approach(at: Point, joins?: (via: Point, next: Point) => boolean): Vector3[] {
    if (this.street) return this.enter(at, false, joins)
    const x = at.x - this.x, z = at.z - this.z
    const along = x * Math.sin(this.yaw) + z * Math.cos(this.yaw)
    if (Math.hypot(x, z) < 7.2) return []
    const side = along > 0 ? 1 : -1
    const across = Math.abs(Math.sin(this.yaw)) > .5
    const kerb = across ? Math.max(LOOP.north - this.z, this.z - LOOP.south) : Math.abs(this.x) - LOOP.x
    const turn = kerb + 3.8
    const lane = this.point(LOOP.lane - kerb, side * turn)
    if (across) {
      const bend = Math.max(0, Math.abs(lane.x) - LOOP.x + LOOP.bend)
      const radius = LOOP.bend + LOOP.lane
      lane.z -= Math.sign(lane.z) * (radius - Math.sqrt(radius ** 2 - bend ** 2))
    }
    return [lane, this.point(-.63, side * 4.86)]
  }

  /** Customers can use either window. Allow enough skew for a driver
   * on a phone to pull in without a three-point turn. */
  window(p: { x: number; y: number; z: number }, yaw: number): number {
    const x = p.x - this.x, z = p.z - this.z
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw)
    const facing = Math.cos(yaw - this.yaw)
    if (p.y < .45 || p.y > 1.18 || Math.abs(facing) < .743 ||
      Math.abs(c * x - s * z) > 1.73 || Math.abs(s * x + c * z) > 2.996) return 0
    return Math.sign(facing)
  }
}

export const QUAYSIDE = new Bay('Quayside', 61.475, -158.37, Math.PI / 2)
export const BAYS = [
  QUAYSIDE, new Bay('East park', 87.63, 37.28, 0),
  new Bay('Fairground', 48.45, 118.14, -Math.PI / 2), new Bay('West park', -87.63, 63.38, Math.PI),
]

export const STANDS = [...BAYS, ...pitches.map(b => new Bay(b.name, b.x, b.z, b.yaw, b.half))]
