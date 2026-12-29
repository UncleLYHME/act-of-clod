import { Vector3 } from 'three'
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
  constructor(name: string, x: number, z: number, yaw: number) {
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

  /** Enter from the outer lane a van-length before the parking marks.
   * Finish parallel to the curb. The quay sits at the start of a bend. */
  approach(at: { x: number; z: number }): Vector3[] {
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
