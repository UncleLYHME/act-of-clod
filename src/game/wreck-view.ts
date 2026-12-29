import * as THREE from 'three'
import type { Controls } from '../core/input.ts'
import { clamp } from '../core/math.ts'
import { RAPIER, type Physics } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { GROUPS } from './overlook.ts'

type Intent = Pick<Controls, 'lookX' | 'lookY' | 'grab' | 'changeView' | 'cancel' | 'file' | 'x' | 'y'>

/** A one-off look at the corner that took the blow. Keep the normal
 * chase running underneath so looking round or driving away wins at once. */
export class WreckView {
  readonly eye = new THREE.Vector3()
  readonly at = new THREE.Vector3()
  lens = 0
  private car?: Thing
  private lost = 0
  private front = false
  private rear = false
  private time = Infinity
  private side = 1
  private end = 1
  private readonly start = new THREE.Vector3()
  private readonly stop = new THREE.Vector3()
  private readonly direction = new THREE.Vector3()
  private readonly corner = new THREE.Vector3()
  private readonly centre = new THREE.Vector3()
  private aspect = 0

  reset(): void {
    this.car = undefined
    this.time = Infinity
  }

  frame(physics: Physics, car: Thing, c: Intent, cab: boolean, aspect: number, dt: number): boolean {
    const { wear, root } = car.spec.axles!
    const front = wear.front.crease >= .78, rear = wear.rear.crease >= .78
    const disabled = wear.missing >= 2
    const lost = wear.missing ? wear.wheels.reduce((mask, w, i) => w === 1 ? mask | (1 << i) : mask, 0) : 0
    if (car === this.car && ((lost & ~this.lost) || front && !this.front || rear && !this.rear)) {
      const wheel = wear.wheels.findIndex((w, i) => w === 1 && !(this.lost & (1 << i)))
      this.end = wheel < 0 ? (front && !this.front ? 1 : -1) : wheel % 2 ? 1 : -1
      this.side = wheel < 0 ? wear.impactSide : wheel < 2 ? -1 : 1
      this.time = -.32
      this.aspect = 0
    }
    this.car = car
    this.lost = lost
    this.front = front
    this.rear = rear
    if (this.time === Infinity) return false
    if (c.lookX || c.lookY || c.grab || c.changeView || c.cancel || c.file || !disabled && cab) {
      this.time = Infinity
      return false
    }
    this.time += dt
    if (this.time < 0) return false
    if (!disabled && (Math.abs(c.y) > .08 || Math.abs(c.x) > .12)) {
      this.time = Infinity
      return false
    }
    const v = car.body.linvel(), spin = car.body.angvel()
    const moving = Math.hypot(v.x, v.y, v.z) > 4.6 || Math.hypot(spin.x, spin.y, spin.z) > 1.15
    // A corner hit can spin the car for a while. Let it settle before
    // picking a side, and leave the chase alone if it keeps going.
    if (moving && disabled) { this.aspect = 0; return false }
    if (!this.aspect && moving && this.time < 1.65) return false
    if (moving || this.time > 1.8 && !disabled || car.spec.burning?.()) {
      this.time = Infinity
      return false
    }
    this.centre.copy(root.position)
    this.centre.y += .38
    if (aspect !== this.aspect) {
      if (!this.aspect) this.time = 0
      if (!this.compose(physics, car, aspect)) {
        this.time = disabled ? -.4 : Infinity
        return false
      }
      this.aspect = aspect
    }
    const k = clamp(this.time / 1.65)
    this.eye.lerpVectors(this.start, this.stop, 1 - (1 - k) ** 3).add(this.centre)
    this.at.copy(this.centre)
    // A passing car or bouncing wheel can cross the shot. Only solid
    // scenery can force the lens to move once we've found a clear angle.
    if (!this.clear(physics, car, this.at, this.eye, RAPIER.QueryFilterFlags.ONLY_FIXED)) {
      // The car can still be sliding toward a post after composition.
      this.start.copy(this.stop)
      this.eye.copy(this.stop).add(this.centre)
      if (this.clear(physics, car, this.at, this.eye, RAPIER.QueryFilterFlags.ONLY_FIXED)) return true
      this.aspect = 0
      this.time = disabled ? -.4 : Infinity
      return false
    }
    return true
  }

  /** A wall at the bumper may leave only a side view. Check both the
   * axle and centreline before cutting, ignoring the car itself. */
  private compose(physics: Physics, car: Thing, aspect: number): boolean {
    const { root, truck } = car.spec.axles!
    const narrow = clamp((1.2 - aspect) / .78)
    this.lens = 44 + narrow * 33
    const reach = (truck ? 6.4 : 5.65) + narrow * narrow * 2.25
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(root.quaternion)
    const yaw = Math.atan2(forward.x, forward.z)
    this.corner.set(this.side * .78, -.31, this.end * 1.33).applyQuaternion(root.quaternion).add(this.centre)
    const place = (at: THREE.Vector3, angle: number, side: number): boolean => {
      at.set(Math.sin(angle) * side, .26, Math.cos(angle) * this.end).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw)
      at.multiplyScalar(reach).add(this.centre)
      return this.clear(physics, car, this.centre, at) && this.clear(physics, car, this.corner, at)
    }
    for (const side of [this.side, -this.side]) for (const angle of [.88, 1.29, 1.61, 1.96]) {
      if (!place(this.stop, angle, side)) continue
      if (!place(this.start, angle + .38, side)) this.start.copy(this.stop)
      this.start.sub(this.centre)
      this.stop.sub(this.centre)
      if (!this.start.equals(this.stop) && this.blockedSweep(physics)) this.start.copy(this.stop)
      return true
    }
    return false
  }

  /** The sight line sweeps a triangle. Give that triangle a little
   * thickness so even a thin post between two clear rays stops the pan. */
  private blockedSweep(physics: Physics): boolean {
    const a = this.start, b = this.stop
    const hull = new RAPIER.ConvexPolyhedron(new Float32Array([
      0, -.1, 0, a.x, a.y - .1, a.z, b.x, b.y - .1, b.z,
      0, .1, 0, a.x, a.y + .1, a.z, b.x, b.y + .1, b.z,
    ]))
    return !!physics.world.intersectionWithShape(this.centre, new THREE.Quaternion(), hull,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.ONLY_FIXED, GROUPS)
  }

  private clear(physics: Physics, car: Thing, from: THREE.Vector3, to: THREE.Vector3, filter = 0): boolean {
    const dir = this.direction.subVectors(to, from), length = dir.length()
    const ray = new RAPIER.Ray(from, dir.normalize())
    return !physics.world.castRay(ray, length + .24, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | filter, GROUPS, undefined, car.body)
  }
}
