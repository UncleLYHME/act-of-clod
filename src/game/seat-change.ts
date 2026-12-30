import * as THREE from 'three'
import { type Pose } from '../actor/pose.ts'
import { SEAT_DROP } from '../actor/steering.ts'
import type { Thing } from '../physics/thing.ts'
import type { Axles } from '../world/axles.ts'
import type { Cabin } from '../world/cabins.ts'
import type { FlingWorld } from './fling.ts'

export const SEATS = ['Driver', 'Passenger', 'Rear right', 'Rear left'] as const
export const seatName = (index: number) => SEATS[index] ?? 'Passenger'

/** Use the side of the car and which handle is closer. Behind a bumper
 * keep the usual driver's approach unless clearly beside a rear door. */
export function seatAt(a: Axles, x: number, z: number): number {
  if (Math.abs(x) <= .65) return 0
  const front = x < 0 ? 0 : 1, rear = x < 0 ? 3 : 2
  const back = a.doors[rear]
  return back && z < (back.outer.z + a.doors[front]!.outer.z) / 2 ? rear : front
}

export function taken(w: FlingWorld, car: Thing, index: number): boolean {
  if (index === 1 && w.town.districts.taxi.hired === car) return true
  return w.town.life.traffic.passenger(car, index)
}

/** Walk round the cabin clockwise, skipping real occupants. */
export function nextSeat(count: number, from: number, occupied: (index: number) => boolean): number | undefined {
  for (let i = 1; i < count; i++) {
    const to = (from + i) % count
    if (!occupied(to)) return to
  }
}

/** Pull knees in, shuffle across the cushion and duck the head through
 * the centre gap between the front seat backs when crossing rows. */
export class SeatChange {
  readonly from: number
  readonly to: number
  readonly at = new THREE.Vector3()
  private readonly start: THREE.Vector3
  private readonly end: THREE.Vector3
  private readonly across: boolean
  private t = 0

  constructor(cabin: Cabin, from: number, to: number) {
    this.from = from
    this.to = to
    this.start = new THREE.Vector3(...cabin.seats[from]!.at)
    this.end = new THREE.Vector3(...cabin.seats[to]!.at)
    this.start.y -= SEAT_DROP
    this.end.y -= SEAT_DROP
    this.across = this.start.z !== this.end.z
    this.at.copy(this.start)
  }

  get done(): boolean { return this.t === 1 }

  step(h: number): void {
    const { smoothstep: ease, lerp } = THREE.MathUtils
    const t = this.t = Math.min(1, this.t + h / (this.across ? .97 : .64))
    this.at.lerpVectors(this.start, this.end, ease(t, .12, .88))
    if (this.across) {
      this.at.x = this.start.x * (1 - ease(t, .06, .36)) + this.end.x * ease(t, .64, .94)
      this.at.z = lerp(this.start.z, this.end.z, ease(t, .321, .679))
    }
    this.at.y += .092 * Math.sin(Math.PI * t)
  }

  pose(start: Pose, end: Pose): Pose {
    const k = THREE.MathUtils.smoothstep(this.t, .14, .86)
    const dip = Math.sin(Math.PI * this.t)
    const mix = THREE.MathUtils.lerp, side = Math.sign(this.end.x - this.start.x) || Math.sign(this.end.x)
    const arm = (s: number) => {
      const a = s < 0 && start.right?.arm || start.arm, b = s < 0 && end.right?.arm || end.arm
      return {
        arm: [mix(a[0], b[0], k) + .332 * dip, mix(a[1], b[1], k), mix(a[2], b[2], k) + .13 * dip] as const,
        elbow: mix(s < 0 ? start.right?.elbow ?? start.elbow : start.elbow, s < 0 ? end.right?.elbow ?? end.elbow : end.elbow, k) - .382 * dip,
      }
    }
    return {
      waist: [mix(start.waist[0], end.waist[0], k) + .42 * dip, .243 * side * dip, -.21 * side * dip],
      neck: [mix(start.neck[0], end.neck[0], k) + .21 * dip, .357 * side * dip, .13 * side * dip],
      thigh: [mix(start.thigh[0], end.thigh[0], k) - .422 * dip, 0, .112],
      knee: mix(start.knee, end.knee, k) + .719 * dip,
      ...arm(1), right: arm(-1),
    }
  }
}
