import * as THREE from 'three'
import type { Boarding } from '../actor/boarding.ts'
import type { Pose } from '../actor/pose.ts'
import { FEET, RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { jamb } from '../world/car-door.ts'
import type { FlingWorld } from './fling.ts'
import { HEIGHT } from './stride.ts'

const up = new THREE.Vector3(0, 1, 0), upright = new THREE.Quaternion()
const shoulder = new RAPIER.Ball(.31), delta = new THREE.Vector3()
const ease = THREE.MathUtils.smoothstep

/** A rolled car has a different 'up' from the pavement. The first part
 * of the exit still follows the real seat, catch, hinge and door rail.
 * Once over the sill, turn feet down and drop beside the wreck. */
export class ClimbOut {
  readonly at: THREE.Vector3
  readonly side: number
  private readonly start: THREE.Quaternion
  private readonly halfway: THREE.Quaternion
  private readonly standing: THREE.Quaternion
  private readonly rim: THREE.Vector3
  private readonly hips: THREE.Vector3
  readonly heading: number
  private readonly high: boolean

  private constructor(at: THREE.Vector3, side: number, yaw: number, rim: THREE.Vector3, angle: THREE.Quaternion) {
    this.at = at
    this.side = side
    this.rim = rim
    this.hips = at.clone().setY(at.y + .916)
    this.start = angle.clone()
    this.high = rim.y - at.y > 1.45
    this.heading = yaw + (this.high ? -side : side) * Math.PI / 2
    this.standing = new THREE.Quaternion().setFromAxisAngle(up, this.heading)
    // Pick the direction of the half-turn once. Tiny amounts of spring
    // travel at 180 degrees mustn't reverse the rotation halfway through.
    this.halfway = this.high ? angle.clone().slerp(this.standing, .5) :
      this.standing.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 1.26))
  }

  static plan(w: FlingWorld, car: Thing, path: Boarding, yaw: number, origin: THREE.Vector3, angle: THREE.Quaternion): ClimbOut | null {
    const { door, seat } = path, { width, bar } = jamb(door.van)
    const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
    const out = new THREE.Vector3(door.side, 0, 0).applyQuaternion(angle)
    if (out.y < -.32) return null
    const sill = new THREE.Vector3(door.side * width, seat[1], seat[2]).applyQuaternion(angle).add(origin)
    const rim = sill.clone().addScaledVector(out, .54)
    // With a door pointing straight up, the feet can go down on either
    // side. Prefer sliding off the roof to stepping over running gear.
    const across = out.dot(side), near = Math.abs(across) < .4 ? -door.side : Math.sign(across)
    for (const sign of Math.abs(across) < .4 ? [near, -near] : [near]) {
      const point = new THREE.Vector3(sign * (width + .86), -.51, bar - .32).applyAxisAngle(up, yaw).add(origin)
      const at = w.walker.find(point, origin.y - .16)
      if (!at || Math.hypot(at.x - point.x, at.z - point.z) > .13 || origin.y - at.y > 1.77) continue
      const edge = rim.clone().setY(Math.max(rim.y, at.y + .94))
      const end = at.clone().setY(at.y + HEIGHT), over = end.clone().setY(edge.y)
      const blocked = (a: THREE.Vector3, b: THREE.Vector3) => w.physics.world.castShape(a, upright,
        delta.subVectors(b, a), shoulder, 0, 1, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, FEET, undefined, car.body)
      if (blocked(sill, edge) || blocked(edge, over) || blocked(over, end)) continue
      return new ClimbOut(at, sign, yaw, edge, angle)
    }
    return null
  }

  stable(angle: THREE.Quaternion): boolean {
    return this.start.angleTo(angle) < .18
  }

  adjust(path: Boarding, pose: Pose, t: number): void {
    if (t >= .79) return
    const { pelvis, facing, reach } = path
    const climb = 1 - ease(t, .397, .65), turn = 1 - ease(t, .365, .565)
    const across = 1 - ease(t, .154, .437), down = (1 - ease(t, .114, .372)) ** 1.6
    pelvis.lerp(this.rim, climb)
    const y = pelvis.y
    pelvis.lerp(this.hips, across)
    const rise = 1 - ease(t, .016, .256)
    const brace = this.high ? Math.sin(Math.PI * (1 - ease(t, .015, .229))) : ease(turn, .31, 1) * (1 - rise)
    pelvis.y = this.high ? THREE.MathUtils.lerp(y, this.hips.y, down) - .135 * brace :
      THREE.MathUtils.lerp(y, this.hips.y, turn) - .32 * brace
    facing.slerp(this.halfway, turn).slerp(this.standing, this.high ? 1 - ease(t, .179, .365) : 1 - ease(t, .128, .398))
    // Let go of the rail before dropping, tuck the knees and absorb
    // the landing with a short bend, then stand up into the walk pose.
    reach.weight *= 1 - turn
    if (reach.other) reach.other.weight *= 1 - turn
    const tuck = 1 - ease(t, .49, .79)
    const fold = this.high ? .67 * (1 - down) + .55 * brace : 1 - rise
    const bend = (thigh: Pose['thigh']): Pose['thigh'] => [THREE.MathUtils.lerp(thigh[0], -.98 * fold, tuck), thigh[1] * (1 - tuck), thigh[2]]
    const knee = (angle: number) => THREE.MathUtils.lerp(angle, 1.94 * fold, tuck)
    pose.thigh = bend(pose.thigh)
    pose.knee = knee(pose.knee)
    if (pose.right?.thigh) pose.right.thigh = bend(pose.right.thigh)
    if (pose.right?.knee !== undefined) pose.right.knee = knee(pose.right.knee)
    const lean = this.high ? .44 * tuck * fold : .56 * brace * ease(.36 - t, 0, .147)
    pose.waist = [pose.waist[0] + lean, pose.waist[1], pose.waist[2]]
    pose.neck = [pose.neck[0] - .78 * lean, pose.neck[1], pose.neck[2]]
    const push = (arm: Pose['arm']): Pose['arm'] => [arm[0] - fold * turn * .83, arm[1], arm[2] + turn * fold * .33]
    pose.arm = push(pose.arm)
    if (pose.right?.arm) pose.right.arm = push(pose.right.arm)
  }
}
