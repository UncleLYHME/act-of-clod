import * as THREE from 'three'
import { Boarding } from '../actor/boarding.ts'
import type { Stance } from '../actor/stance.ts'
import { TREAD } from '../audio/tread.ts'
import { wrap } from '../core/math.ts'
import { FEET, RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { jamb, VAN_STEP } from '../world/car-door.ts'
import { paved } from '../world/ground.ts'
import type { FlingWorld } from './fling.ts'
import { clear } from './overlook.ts'
import { frameDoor } from './shoulder.ts'
import type { Encounters } from './walker.ts'

const origin = new THREE.Vector3(), angle = new THREE.Quaternion(), flat = new THREE.Quaternion()
const point = new THREE.Vector3(), delta = new THREE.Vector3(), axis = new THREE.Vector3(0, 1, 0)
const face = new THREE.Quaternion(), spin = new THREE.Quaternion()
const duration = 1.86
/** Beyond this lean the step and hand holds no longer line up with the road. */
export const BOARD_UP = .79

function frame(car: Thing): number {
  origin.copy(car.body.translation() as THREE.Vector3)
  angle.copy(car.body.rotation() as THREE.Quaternion)
  const front = point.set(0, 0, 1).applyQuaternion(angle)
  const yaw = Math.atan2(front.x, front.z)
  flat.setFromAxisAngle(axis, yaw)
  return yaw
}

/** Leave room for the full thickness of the panel at every point along
 * the arc. Vans also need space to step up onto the running board. */
function clearance(w: FlingWorld, car: Thing, path: Boarding): boolean {
  const { door } = path
  const { low, roof, front, back } = jamb(door.van)
  if (door.step) {
    // A low crate or a fallen pole can be below the sweep of the panel
    // and still be in the path of the step as it slides out and forward.
    const { y, width, length } = VAN_STEP
    const tread = new RAPIER.Cuboid(width / 2, .052, length / 2)
    for (let i = 0; i <= 4; i++) {
      door.tread(point, i / 4).setY(y - .042).applyQuaternion(angle).add(origin)
      if (w.physics.world.intersectionWithShape(point, angle, tread, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        FEET, undefined, car.body)) return false
    }
  }
  const shape = new RAPIER.Cuboid(.122, (roof - low) / 2, (front - back) / 2 + .036)
  const minimum = door.van ? 1.1 : .77
  // Include the narrowest usable angle even if the last bin or bollard
  // falls between two samples.
  const through = Math.ceil(minimum / .08)
  const steps = through + Math.ceil((path.arc - minimum) / .08)
  let free = 0
  for (let k = 1; k <= steps; k++) {
    const turn = k <= through ? minimum * k / through : minimum + (path.arc - minimum) * (k - through) / (steps - through)
    door.edge(turn, point).lerp(door.pivot, .5).setY((roof + low) / 2).applyQuaternion(angle).add(origin)
    face.copy(angle).multiply(spin.setFromAxisAngle(axis, -door.side * turn))
    if (w.physics.world.intersectionWithShape(point, face, shape, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      FEET, undefined, car.body)) {
      path.arc = free
      return k > through
    }
    free = turn
  }
  return true
}

function landing(w: FlingWorld, car: Thing, path: Boarding): THREE.Vector3 | null {
  point.copy(path.start).setY(0).applyQuaternion(flat).add(origin)
  if (clear(w.physics, origin, point) < 1) return null
  const at = w.walker.find(point, origin.y - .18)
  if (!at || Math.hypot(at.x - point.x, at.z - point.z) > .13 || origin.y - at.y > 1.32) return null
  return at
}

type Result = 'driving' | 'walking' | 'abort' | 'wreck' | null

/** The capsule walks to the handle first. During the step over the sill,
 * the doll rides the real chassis, including any spring travel. */
export class Transfer {
  readonly car: Thing
  readonly path: Boarding
  readonly at = new THREE.Vector3()
  private readonly w: FlingWorld
  private readonly start = new THREE.Vector3()
  private readonly steering: number
  private readonly angles: readonly [number, number]
  private elapsed = 0
  private progress: number
  private waypoint?: THREE.Vector3
  private closest = Infinity
  private stalled = 0
  private stride?: Stance
  tuck = 0
  approaching: boolean
  leaving: boolean
  yaw: number

  private constructor(w: FlingWorld, car: Thing, path: Boarding, at: THREE.Vector3, exit: boolean, steering: number) {
    this.w = w
    this.car = car
    this.path = path
    this.yaw = frame(car)
    this.leaving = exit
    this.approaching = !exit
    this.steering = steering
    this.progress = exit ? path.end : path.begin
    this.at.copy(at)
    this.start.copy(origin)
    path.start.y = at.y - origin.y
    const start = this.look(1).clone()
    this.angles = frameDoor(w.physics, start, this.look(0), this.yaw, path.door.side)
    // Come round the bumper first if C was pressed from behind or in front.
    const local = delta.copy(w.walker.pos).sub(origin).applyAxisAngle(axis, -this.yaw)
    if (!exit && path.door.side * local.x < jamb(path.door.van).width + .25) {
      this.waypoint = new THREE.Vector3(path.start.x, 0, local.z).applyQuaternion(flat).add(origin)
    }
  }

  static choose(w: FlingWorld, car: Thing, exit: boolean, steering: number): Transfer | null {
    const { axles, cabin } = car.spec, seat = cabin?.seats[0]
    if (!axles || !seat) return null
    frame(car)
    const local = delta.copy(w.walker.pos).sub(origin).applyQuaternion(face.copy(flat).invert())
    const side = Math.sign(local.x)
    const options: { path: Boarding; at: THREE.Vector3; cost: number }[] = []
    for (const door of axles.doors) {
      if (!exit && Math.abs(local.x) > .65 && door.side !== side) continue
      const path = new Boarding(door, seat.at, 0, w.doll.carrying, exit)
      const at = landing(w, car, path)
      if (!at || !clearance(w, car, path)) continue
      const cost = exit ? (paved(at.x, at.z) ? 0 : 2) + (door.side === Math.sign(seat.at[0]) ? 0 : 1) : at.distanceToSquared(w.walker.pos)
      options.push({ at, path, cost })
    }
    const best = options.sort((a, b) => a.cost - b.cost)[0]
    return best ? new Transfer(w, car, best.path, best.at, exit, steering) : null
  }

  get view(): number {
    // Start over the hand on the outer catch, then follow the opening
    // around to the inside panel as the knees clear the frame.
    const [start, end] = this.angles
    return this.path.door.side * THREE.MathUtils.lerp(start, end, THREE.MathUtils.smoothstep(this.progress, .172, .574))
  }

  get atWheel(): boolean {
    return this.progress >= this.path.end - .009
  }

  get focus(): THREE.Vector3 {
    return this.look(1 - THREE.MathUtils.smoothstep(this.progress, .235, .56))
  }

  private look(standing: number): THREE.Vector3 {
    const { door, seat } = this.path
    return point.set(door.side * (1 + .23 * standing), door.van ? .55 - .236 * standing : .385, seat[2] + .02 - .34 * standing)
      .applyAxisAngle(axis, this.yaw).add(this.car.body.translation() as THREE.Vector3)
  }

  private approach(h: number, meet: Encounters, passing: boolean): Result {
    const { walker } = this.w, { door } = this.path
    if (!walker.on || !walker.grounded && this.elapsed > .24) return 'abort'
    const target = this.waypoint ?? this.at
    delta.copy(target).sub(walker.pos).setY(0)
    const gap = delta.length(), yaw = this.yaw - door.side * Math.PI / 2
    // Give a limping driver time to walk around the bumper. Only time
    // out when an obstacle stops progress towards the next mark.
    if (gap < this.closest - .025) { this.closest = gap; this.stalled = 0 }
    else if ((this.stalled += h) > 1) return 'abort'
    // Shorten the swing before the corner of the case can hit the paint.
    if (!this.waypoint) this.tuck = THREE.MathUtils.smoothstep(this.elapsed, 0, .15) * (1 - THREE.MathUtils.smoothstep(gap, .16, .72))
    if (this.waypoint && gap < .11) {
      this.waypoint = undefined
      this.closest = Infinity
    } else if (!this.waypoint && !passing && gap < .045 && this.elapsed >= .15 && Math.abs(wrap(yaw - walker.yaw)) < .09 && Math.hypot(walker.vel.x, walker.vel.z) < 1) {
      if (!clearance(this.w, this.car, this.path)) return 'abort'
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

  step(h: number, meet: Encounters, passing: boolean): Result {
    const { path, w, car } = this
    this.yaw = frame(car)
    this.elapsed += h
    if (car.state !== 'home' || point.set(0, 1, 0).applyQuaternion(angle).y < BOARD_UP ||
      origin.distanceToSquared(this.start) > .14 || car.before.lengthSq() > 6.25) return 'wreck'
    if (this.approaching) return this.approach(h, meet, passing)
    const before = this.progress
    // Once latched, settle the last heel and release the controls. The
    // case can change hands during the first stride on the pavement.
    const rate = this.leaving ? -1 - .52 * (1 - THREE.MathUtils.smoothstep(before, .06, .169)) : 1
    const t = this.progress = THREE.MathUtils.clamp(before + rate * h / duration, path.begin, path.end)
    path.swing(t, this.leaving)
    const crossed = (value: number) => this.leaving ? t <= value && before > value : before < value && t >= value
    const at = point.copy(t > .5 ? path.door.lever.position : path.door.handle.position).applyMatrix4(path.door.leaf.matrix).applyQuaternion(angle).add(origin)
    if (crossed(this.leaving ? .948 : .164)) w.sound.play('latch', { at, k: .94 })
    const board = path.door.step
    if (board && (crossed(this.leaving ? .566 : .435) || crossed(this.leaving ? .516 : .54))) {
      w.sound.play('step', { at: delta.copy(board.position).applyQuaternion(angle).add(origin), k: .47, step: TREAD.metal })
    }
    if ((!board && crossed(.449)) || (this.leaving && crossed(.316))) {
      w.sound.play('step', { at: delta.copy(path.start).applyQuaternion(angle).add(origin), k: .41 })
    }
    if (!this.leaving && crossed(.653)) w.sound.play('thud', { at, k: .14 })
    if (path.carrying && crossed(1.033)) w.sound.play('grab', { at: origin, k: .22 })
    if (crossed(this.leaving ? .169 : .94)) w.sound.play('carShut', { at })
    if (!this.leaving && t === path.end) return 'driving'
    if (this.leaving && t === path.begin) {
      const floor = landing(w, car, path)
      if (!floor) return 'wreck'
      w.walker.start(floor, this.yaw - path.door.side * Math.PI / 2, false)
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
    const pose = path.sample(this.progress, origin, angle, this.steering, gear?.sole)
    w.walker.pos.copy(path.pelvis)
    w.walker.vel.copy(car.body.linvel() as THREE.Vector3)
    w.walker.yaw = this.yaw
    const blend = this.stride && this.elapsed < .17 ? {
      from: this.stride, k: THREE.MathUtils.smoothstep(this.elapsed, 0, .17),
      floor: origin.y + path.start.y, sole: gear?.sole, ankles: path.ankles,
    } : undefined
    w.ragdoll.place(path.pelvis, path.facing, pose, blend, path.reach.weight ? path.reach : undefined)
  }

  /** Interrupting a transfer must never leave a hidden, disabled walker. */
  stop(): void {
    this.path.door.pose(0)
    if (this.approaching || this.leaving) return
    this.w.walker.start(this.at, this.yaw - this.path.door.side * Math.PI / 2, false)
  }
}
