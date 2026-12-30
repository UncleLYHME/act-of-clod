import * as THREE from 'three'
import { Boarding } from '../actor/boarding.ts'
import { BOARD_UP, behind, clears, foldBehind, roundDoor, swingDoor } from '../actor/car-doorway.ts'
import type { Stance } from '../actor/stance.ts'
import { wrap } from '../core/math.ts'
import type { Thing } from '../physics/thing.ts'
import { paved } from '../world/ground.ts'
import { canEnter } from './car-handle.ts'
import { ClimbOut } from './climb-out.ts'
import { DriverExit } from './driver-exit.ts'
import type { FlingWorld } from './fling.ts'
import { clear } from './overlook.ts'
import { frameDoor } from './shoulder.ts'
import type { Encounters } from './walker.ts'

const origin = new THREE.Vector3(), angle = new THREE.Quaternion(), flat = new THREE.Quaternion()
const point = new THREE.Vector3(), delta = new THREE.Vector3(), axis = new THREE.Vector3(0, 1, 0)
const face = new THREE.Quaternion()

function frame(car: Thing): number {
  origin.copy(car.body.translation() as THREE.Vector3)
  angle.copy(car.body.rotation() as THREE.Quaternion)
  const front = point.set(0, 0, 1).applyQuaternion(angle)
  const yaw = Math.atan2(front.x, front.z)
  flat.setFromAxisAngle(axis, yaw)
  return yaw
}

function landing(w: FlingWorld, car: Thing, path: Boarding): THREE.Vector3 | null {
  point.copy(path.start).setY(0).applyQuaternion(flat).add(origin)
  if (clear(w.physics, origin, point, c => c.parent() !== car.body) < 1) return null
  const at = w.walker.find(point, origin.y - .18, false, behind(car, path.door)?.contact)
  if (!at || Math.hypot(at.x - point.x, at.z - point.z) > .13 || origin.y - at.y > 1.32) return null
  return at
}

type Result = 'driving' | 'walking' | 'abort' | 'wreck' | 'blocked' | null

/** The capsule walks to the handle first. During the step over the sill,
 * the doll rides the real chassis, including any spring travel. */
export class Transfer {
  readonly car: Thing
  readonly path: Boarding
  readonly at = new THREE.Vector3()
  private readonly w: FlingWorld
  private readonly start = new THREE.Vector3()
  private readonly steering: number
  private readonly alreadyOpen: boolean
  private readonly angles: readonly [number, number]
  private readonly climb?: ClimbOut
  private readonly exchange?: DriverExit
  private elapsed = 0
  private progress: number
  private readonly route: THREE.Vector3[]
  private closest = Infinity
  private stalled = 0
  private stride?: Stance
  tuck = 0
  approaching: boolean
  leaving: boolean
  yaw: number

  private constructor(w: FlingWorld, car: Thing, path: Boarding, at: THREE.Vector3, exit: boolean, steering: number, climb?: ClimbOut) {
    this.w = w
    this.car = car
    this.path = path
    this.alreadyOpen = path.door.angle > 0 && !exit
    this.yaw = frame(car)
    this.leaving = exit
    this.approaching = !exit
    this.steering = steering
    this.progress = exit ? path.end : path.begin
    this.at.copy(at)
    this.start.copy(origin)
    this.climb = climb
    if (!exit && !car.spec.axles!.parked) this.exchange = new DriverExit(w, car, path, at, this.yaw)
    path.start.y = climb ? (path.door.van ? -.82 : -.66) : at.y - origin.y
    // Looking along the rear wing keeps the departing driver out of
    // the line of sight to the player as they pass each other.
    this.angles = this.exchange ? [1.61, .94]
      : frameDoor(w.physics, this.look(1).clone(), this.look(0), this.yaw, climb?.side ?? path.door.side)
    // Come round the bumper first if approached from behind or in front.
    const local = delta.copy(w.walker.pos).sub(origin).applyAxisAngle(axis, -this.yaw)
    this.route = exit ? [] : roundDoor(path.door, local, path.start).map(p => p.applyQuaternion(flat).add(origin))
  }

  static choose(w: FlingWorld, car: Thing, exit: boolean, steering: number): Transfer | null {
    const { axles, cabin } = car.spec, seat = cabin?.seats[0]
    if (!axles || !seat) return null
    const yaw = frame(car)
    const tipped = point.copy(axis).applyQuaternion(angle).y < BOARD_UP
    if (tipped && !exit) return null
    const local = delta.copy(w.walker.pos).sub(origin).applyQuaternion(face.copy(flat).invert())
    const hired = w.town.districts.taxi.hired === car
    const passenger = hired || w.town.life.traffic.passenger(car)
    const options: { path: Boarding; at: THREE.Vector3; cost: number; climb?: ClimbOut }[] = []
    for (const door of axles.doors.slice(0, 2)) {
      // A seated passenger leaves the driver's door free. Sliding across
      // from the other side would put two people in the same seat.
      if (!exit && !canEnter(local.x, door.side, !axles.parked || passenger)) continue
      const taken = door.side > 0 && passenger
      if (taken && !hired) continue
      const path = new Boarding(door, seat.at, 0, w.doll.carrying, exit)
      const climb = tipped ? ClimbOut.plan(w, car, path, yaw, origin, angle) : null
      const at = tipped ? climb?.at : landing(w, car, path)
      if (!at || !clears(w.physics, car, path)) continue
      const cost = exit ? (taken ? 4 : paved(at.x, at.z) ? 0 : 2) + (door.side === Math.sign(seat.at[0]) ? 0 : 1) : at.distanceToSquared(w.walker.pos)
      options.push({ at, path, cost, climb: climb ?? undefined })
    }
    const best = options.sort((a, b) => a.cost - b.cost)[0]
    if (!best) return null
    const change = new Transfer(w, car, best.path, best.at, exit, steering, best.climb)
    if (change.exchange && (!change.exchange.room() || !change.exchange.hold())) return null
    if (!exit) axles.boarding = true
    return change
  }

  get view(): number {
    // Start over the hand on the outer catch, then follow the opening
    // around to the inside panel as the knees clear the frame.
    const [start, end] = this.angles
    const turn = this.exchange ? THREE.MathUtils.smoothstep(this.progress, .08, .31) : THREE.MathUtils.smoothstep(this.progress, .172, .574)
    return (this.climb?.side ?? this.path.door.side) * THREE.MathUtils.lerp(start, end, turn)
  }

  get atWheel(): boolean {
    return this.progress >= this.path.end - .009
  }

  get focus(): THREE.Vector3 {
    return this.look(1 - THREE.MathUtils.smoothstep(this.progress, .235, .56))
  }

  private look(standing: number): THREE.Vector3 {
    const { door, seat } = this.path
    if (this.climb) {
      point.set(door.side * .85, seat[1], seat[2]).applyQuaternion(this.car.body.rotation()).add(this.car.body.translation())
      point.lerp(delta.copy(this.at).setY(this.at.y + 1.14), standing)
      // Follow the climb above the high door before looking down at the landing.
      return point.setY(Math.max(point.y, this.path.pelvis.y + .21))
    }
    const aside = this.exchange?.aside ?? 0
    return point.set(door.side * (1 + .23 * standing + .48 * aside), door.van ? .55 - .236 * standing : .385, seat[2] + .02 - .34 * standing - .53 * aside)
      .applyAxisAngle(axis, this.yaw).add(this.car.body.translation() as THREE.Vector3)
  }

  private approach(h: number, meet: Encounters, passing: boolean): Result {
    const { walker } = this.w, { door } = this.path
    if (!walker.on || !walker.grounded && this.elapsed > .24) return 'abort'
    const waypoint = this.route[0], target = waypoint ?? this.at
    delta.copy(target).sub(walker.pos).setY(0)
    const gap = delta.length(), yaw = this.yaw - door.side * Math.PI / 2
    // Give a limping driver time to walk around the bumper. Only time
    // out when an obstacle stops progress towards the next mark.
    if (gap < this.closest - .025) { this.closest = gap; this.stalled = 0 }
    else if ((this.stalled += h) > 1) return 'abort'
    // Shorten the swing before the corner of the case can hit the paint.
    if (!waypoint) this.tuck = THREE.MathUtils.smoothstep(this.elapsed, 0, .15) * (1 - THREE.MathUtils.smoothstep(gap, .16, .72))
    if (waypoint && gap < .11) {
      this.route.shift()
      this.closest = Infinity
    } else if (!waypoint && !passing && gap < .045 && this.elapsed >= .15 && Math.abs(wrap(yaw - walker.yaw)) < .09 && Math.hypot(walker.vel.x, walker.vel.z) < 1) {
      if (!clears(this.w.physics, this.car, this.path)) return 'abort'
      this.path.start.y = walker.pos.y - .88 - origin.y
      this.stride = this.w.ragdoll.stance()
      walker.board()
      this.approaching = false
      this.elapsed = 0
      return null
    }
    delta.multiplyScalar(2.15).clampLength(0, .84)
    walker.want({ x: delta.x, z: delta.z, run: 0, pose: null, jump: false, facing: gap < .51 ? yaw : undefined })
    walker.step(h, meet)
    return null
  }

  /** Check the original patch of pavement, even if the car has moved. */
  private recheck(): THREE.Vector3 | null {
    const at = this.w.walker.find(this.at, this.at.y + .15)
    return at && at.distanceTo(this.at) < .15 ? at : null
  }

  step(h: number, meet: Encounters, passing: boolean): Result {
    const { path, w, car } = this
    this.yaw = frame(car)
    this.elapsed += h
    const shifted = this.climb ? !this.climb.stable(angle) : point.copy(axis).applyQuaternion(angle).y < BOARD_UP
    if (car.state !== 'home' || shifted ||
      origin.distanceToSquared(this.start) > .14 || car.before.lengthSq() > 6.25) {
      // Once the driver has both feet outside, a passing car can knock
      // the wreck away without pulling the driver back into the seat.
      if (this.leaving && this.progress < .18) {
        const at = this.recheck()
        if (at) {
          path.door.pose(0)
          w.walker.start(at, this.climb?.heading ?? this.yaw - path.door.side * Math.PI / 2, false)
          return 'walking'
        }
      }
      return 'wreck'
    }
    if (this.exchange && !this.exchange.hold()) return 'abort'
    if (foldBehind(w.sound, car, path.door, h)) {
      if (this.approaching) {
        w.walker.want({ x: 0, z: 0, run: 0, pose: null, jump: false })
        w.walker.step(h, meet)
      }
      return null
    }
    if (this.approaching) return this.approach(h, meet, passing)
    const t = this.exchange ? this.exchange.step(this.progress, h) : swingDoor(w.sound, car, path, this.progress, this.leaving, h, this.alreadyOpen)
    if (t === null) return 'abort'
    this.progress = t
    if (!this.leaving && t === path.end) {
      car.spec.axles!.boarding = false
      return 'driving'
    }
    if (this.leaving && t === path.begin) {
      const floor = this.climb ? this.recheck() : landing(w, car, path)
      if (!floor) return 'blocked'
      w.walker.start(floor, this.climb?.heading ?? this.yaw - path.door.side * Math.PI / 2, false)
      return 'walking'
    }
    return null
  }

  draw(): void {
    const { car, path, w } = this
    // The car can wake in the very last substep, after the moving set
    // was collected. Align the paintwork before solving for either hand.
    car.sync()
    frame(car)
    if (car.spec.axles) angle.multiply(car.spec.axles.chassis.quaternion)
    const gear = w.walker.soles
    gear?.settle()
    this.exchange?.draw()
    const pose = path.sample(this.progress, origin, angle, this.steering, gear?.sole, this.exchange?.aside)
    this.climb?.adjust(path, pose, this.progress)
    w.walker.pos.copy(path.pelvis)
    w.walker.vel.copy(car.body.linvel() as THREE.Vector3)
    w.walker.yaw = this.yaw
    const blend = this.stride && this.elapsed < .17 ? {
      from: this.stride, k: THREE.MathUtils.smoothstep(this.elapsed, 0, .17),
      floor: origin.y + path.start.y, sole: gear?.sole, ankles: path.ankles,
    } : undefined
    w.ragdoll.place(path.pelvis, path.facing, pose, blend, path.reach.weight || path.reach.other?.weight ? path.reach : undefined)
  }

  /** Interrupting a transfer must never leave a hidden, disabled walker. */
  stop(): void {
    this.car.spec.axles!.boarding = false
    this.exchange?.stop()
    if (this.approaching) return
    this.path.door.pose(0)
    if (this.leaving) return
    this.w.walker.start(this.at, this.yaw - this.path.door.side * Math.PI / 2, false)
  }
}
