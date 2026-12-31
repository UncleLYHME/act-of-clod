import type { RigidBody } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { gait, strideOf, type Boot } from '../actor/gait.ts'
import type { PoseName } from '../actor/pose.ts'
import { Landings, type Grade } from '../actor/grade.ts'
import { clamp, damp, TAU, wrap } from '../core/math.ts'
import { GRAVITY, RAPIER, STEP, WALKABLE, type Physics } from '../physics/physics.ts'
import type { Rebound } from '../physics/rebound.ts'
import type { PersonId } from '../rules/people.ts'
import { footing } from '../world/ground.ts'
import { plant } from './kick.ts'
import type { Walker } from './walker.ts'

export const JOG = 3.7, RUN = 8.8
const v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
export const TALL = 1.72, HEIGHT = TALL / 2 + .02

export interface Wish {
  facing?: number
  suspended?: boolean
  boot?: Boot
  squat?: number
  /** Which way, in the world. Longer than 1 is no faster. */
  x: number
  z: number
  /** Fraction of the way from a jog to a flat-out sprint. */
  run: number
  jump: boolean
  jumpHeld?: boolean
  /** Showing off. */
  pose: PoseName | null
}

interface Progress {
  t: number
  speed: number
  squat?: number
  airborne: boolean
  mat: Rebound
  boot?: Boot
  adjust: boolean
}

/** The player's stride, from the displacement of the walking capsule
 * to a pair of knee and ankle angles on this particular floor. */
export class Stride {
  private readonly physics: Physics
  private readonly body: RigidBody
  private readonly who: () => PersonId
  private phase = 0
  private pace = 0
  private squat = 0
  private air = 0
  private leftLead = false
  private marks?: Landings
  private surface?: Grade
  private blend = 0
  private readonly last = new THREE.Vector3()
  private readonly inward = new THREE.Vector3()
  private turn = 0
  private readonly travel = new THREE.Vector3(0, 0, 1)
  private readonly probe = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })
  private readonly down = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })
  lean = 0
  impact = 0

  constructor(physics: Physics, body: RigidBody, who: () => PersonId) {
    this.physics = physics
    this.body = body
    this.who = who
  }

  reset(p: THREE.Vector3): void {
    this.lean = this.phase = this.impact = this.air = this.pace = this.squat = 0
    this.marks = this.surface = undefined
    this.blend = 0
    this.inward.set(0, 0, 0)
    this.turn = 0
    this.travel.set(0, 0, 1)
    this.last.copy(p)
  }

  /** Project the road into the actor's frame. Keep the two ends
   * of a ramp so that the toe can already be on the landing. */
  private grade(w: Walker, ahead: number): Grade | undefined {
    const s = Math.sin(w.yaw), c = Math.cos(w.yaw)
    const origin = this.probe.origin
    origin.x = w.pos.x + s * ahead
    origin.y = w.pos.y
    origin.z = w.pos.z + c * ahead
    const { world } = this.physics
    const pivot = w.underfoot?.spec.pivot
    const floor = world.castRayAndGetNormal(this.probe, 1.537, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS |
      (pivot ? RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC : RAPIER.QueryFilterFlags.ONLY_FIXED), WALKABLE)
    if (!floor || floor.normal.y > .998 || floor.normal.y < .58 || floor.timeOfImpact < .266) return
    const owner = this.physics.ownerOf(floor.collider)
    if (owner?.kind !== 'thing' || owner.thing.state !== 'home') return
    const t = owner.thing
    const shape = t.spec.shapes[t.colliders.indexOf(floor.collider)]
    if (!shape || (shape.kind !== 'box' && shape.kind !== 'mesh' && shape.kind !== 'hull')) return
    if (shape.kind === 'box' && !t.spec.pivot && (!shape.rx || shape.half[0] < .35 || shape.half[2] < .35)) return
    if (shape.kind === 'hull' && t.spec.nature !== 'fixed') return
    const n = floor.normal
    let along = -(s * n.x + c * n.z) / n.y, across = -(c * n.x - s * n.z) / n.y
    let plane = HEIGHT - floor.timeOfImpact - ahead * along
    const base = t.home.p.y - (w.pos.y - HEIGHT)
    const treads = shape.kind === 'hull' ? undefined : shape.treads
    let bottom = -Infinity, top = Infinity
    if (treads) {
      bottom = base + treads.bottom
      top = bottom + treads.up * treads.count
      if (treads.spiral) {
        // Adjacent triangles on a spiral alternate between steep and
        // shallow. Use its continuous pitch, on the turn the ray hit.
        const { start, arc } = treads.spiral
        const x = w.pos.x - t.home.p.x, z = w.pos.z - t.home.p.z
        const angle = Math.atan2(x, z) - start - (t.spec.ry ?? 0)
        const rise = treads.up / arc, rate = rise / (x * x + z * z)
        const turn = Math.round(((plane - bottom) / rise - angle) / TAU)
        plane = bottom + rise * (angle + turn * TAU)
        along = rate * (s * z - c * x)
        across = rate * (c * z + s * x)
      }
    } else if (shape.kind === 'box' && t.spec.pivot) {
      const mid = floor.collider.translation().y + shape.half[1] * n.y - (w.pos.y - HEIGHT)
      const half = shape.half[2] * Math.abs(n.z)
      bottom = mid - half
      top = mid + half
    } else if (shape.kind === 'box' && shape.rx) {
      const mid = base + (shape.at?.[1] ?? 0) + shape.half[1] * Math.cos(shape.rx)
      const half = shape.half[2] * Math.abs(Math.sin(shape.rx))
      bottom = mid - half
      top = mid + half
    } else if (shape.kind === 'hull') {
      top = base
      bottom = base
      for (const p of shape.points) {
        top = Math.max(top, base + p.y)
      }
    }
    // Some boards extend just below the road to seal the join.
    bottom = Math.max(bottom, HEIGHT - w.pos.y)
    const y = clamp(plane, bottom, top)
    if (Math.abs(y) > .263) return
    const rate = Math.hypot(along, across)
    const end = Math.min(plane - bottom, top - plane) / rate
    const weight = THREE.MathUtils.smoothstep(end, -.588, -.328) *
      (1 - THREE.MathUtils.smoothstep(Math.abs(y), .084, .263))
    if (!weight) return
    const stride = 1 - weight * clamp(rate * .54, 0, .382)
    return { along, across, y: y * weight, plane, weight, stride, bottom, top, treads }
  }

  /** A short circular bevel can fall entirely between two raycasts.
   * Project its radial slope into the walking frame even while the
   * leading shoe is on the deck and the capsule still on the grass. */
  private rim(w: Walker): Grade | undefined {
    const floor = w.carrier, plate = floor?.spec.pivot
    if (!w.grounded || !floor || !plate || plate === true) return
    const x = floor.home.p.x - w.pos.x, z = floor.home.p.z - w.pos.z, r = Math.hypot(x, z)
    const bottom = floor.home.p.y + HEIGHT - w.pos.y, top = bottom + plate.deck
    const d = r - plate.radius + plate.lip
    if (top < -.03 || d < -.783 || d > 1.064) return
    const s = Math.sin(w.yaw), c = Math.cos(w.yaw)
    const along = (s * x + c * z) / r, across = (c * x - s * z) / r
    const weight = THREE.MathUtils.smoothstep(d, -.783, -.41) * (1 - THREE.MathUtils.smoothstep(d, .621, 1.064))
    return { y: 0, plane: top - d, along, across, weight, bottom, top, stride: 1 - .244 * weight, rim: r }
  }

  /** Preserve the take-off pose as a jump, latch or kick takes
   * over. An ordinary swat and a held pose leave the legs alone. */
  private ground(w: Walker, dt: number, adjust: boolean): Grade | undefined {
    const found = adjust ? this.grade(w, 0) ?? this.grade(w, .59) ?? this.grade(w, -.59) : undefined
    const slope = found ?? this.surface
    if (!slope) return
    // Turning on a landing can sweep the probe across a whole
    // flight at once. Ease both ways in time. Count ground covered
    // toward the first step too, so a sprint meets it at full weight.
    // A jump landing mid-flight only gets the timed transition.
    let advance = 0
    if (found && (found.plane < found.bottom || found.plane > found.top)) {
      const dx = w.pos.x - this.last.x, dz = w.pos.z - this.last.z
      const s = Math.sin(w.yaw), c = Math.cos(w.yaw)
      advance = Math.abs(found.along * (s * dx + c * dz) + found.across * (c * dx - s * dz)) /
        Math.hypot(found.along, found.across)
    }
    this.blend = clamp(this.blend + (found ? dt * 10 + advance / .26 : -dt * 10))
    this.surface = this.blend ? slope : undefined
    const k = THREE.MathUtils.smoothstep(this.blend, 0, 1)
    if (!k) return
    return { ...slope, y: slope.y * k, weight: slope.weight * k, stride: 1 + k * (slope.stride - 1) }
  }

  /** A step towards the requested speed and heading. */
  accelerate(w: Walker, wish: Wish, h: number, busy: boolean, stunned: boolean, drift?: THREE.Vector3): number {
    const { vel } = w
    const far = Math.hypot(wish.x, wish.z), top = (JOG + (RUN - JOG) * wish.run) * (1 - Math.max(...w.limp) * 0.25)
    const k = busy ? 0 : (Math.min(1, far) * top) / Math.max(far, 1e-6)
    v.set(wish.x * k + (drift?.x ?? 0) - vel.x, 0, wish.z * k + (drift?.z ?? 0) - vel.z)
    // A walker can plant a foot to brake even on ice. A sprint still takes
    // about two metres to stop in snow and a short shuffle in the dry.
    // Let go during a somersault and carry the run-up into the roll.
    const driftLoss = w.flips.attempted ? .62 : 3
    const rate = wish.suspended && !w.grounded ? .5 :
      w.grounded ? (far < .1 ? 55 : 38) * Math.sqrt(w.grip) : far < .1 ? driftLoss : 18
    const d = v.length(), most = rate * (stunned ? .25 : 1) * h
    vel.addScaledVector(v, d > most ? most / d : 1)
    if (wish.boot && wish.facing !== undefined && w.grounded && !busy) plant(vel, wish.boot)
    const turning = (far > 0.15 || wish.facing !== undefined) && !busy
    this.lean = damp(this.lean, turning && wish.facing === undefined ? clamp(wrap(Math.atan2(wish.x, wish.z) - w.yaw), -1, 1) : 0, 9, h)
    if (turning) {
      const turn = (wish.facing ?? Math.atan2(wish.x, wish.z)) - w.yaw
      const angle = wrap(turn) * (1 - Math.exp(-(w.grounded ? 15 : 6) * h))
      // Reversing direction plants a foot before the shoulders come round.
      const limit = (wish.facing === undefined ? 10.5 : 9) * h
      w.yaw += clamp(angle, -limit, limit)
    }
    return far
  }

  incline(delta: THREE.Vector3, normal: THREE.Vector3, h: number): void {
    // Ask the controller to follow the rake. Projecting a horizontal stride
    // and gravity onto a steep ramp otherwise leaves barely a third of a step.
    const { x, y, z } = normal, rise = -(delta.x * x + delta.z * z) / y
    const flat = Math.hypot(delta.x, delta.z)
    if (flat > 1e-5) {
      const scale = flat / Math.hypot(flat, rise)
      delta.multiplyScalar(scale)
      if (rise > 0) delta.y = rise * scale - h * 0.2
    }
  }

  move(w: Walker, dt: number, { speed, mat, airborne, adjust, boot, t, squat = 0 }: Progress) {
    const who = this.who(), pace = speed <= JOG ? speed / JOG : 1 + (speed - JOG) / (RUN - JOG)
    this.pace = damp(this.pace, Math.min(2, pace), 14, dt)
    this.squat = damp(this.squat, this.impact, this.squat < this.impact ? 21 : 10, dt)
    this.impact = damp(this.impact, 0, 8, dt)
    if (airborne && !this.air) this.leftLead = Math.sin(this.phase + .65) >= 0
    this.air = airborne ? Math.min(1, this.air + dt * 9) : 0
    this.down.origin = w.pos
    // A short rebound off a wall may never reach full jump height.
    // Start blending from its predicted apex before velocity reverses.
    if (airborne && w.vel.y < 5) {
      const floor = this.physics.world.castRay(this.down, 2, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, undefined, this.body)
      const rise = Math.max(0, w.vel.y) ** 2 / (2 * GRAVITY)
      if (floor) this.air = Math.min(this.air, clamp((floor.timeOfImpact - HEIGHT + rise) / .86))
    }
    if (speed > .1) v.copy(w.vel).setY(0).normalize().applyAxisAngle(up, -w.yaw)
    else v.set(0, 0, 1)
    this.travel.lerp(v, 1 - Math.exp(-21 * dt))
    const heel = w.pos.y - HEIGHT
    const floorY = w.grounded && heel < .36 ? footing(w.pos.x, w.pos.z, w.pos.y) : -Infinity
    // At a kerb the capsule can still rest on the high side of the
    // wire when its centre is over the road, up to 16 cm lower.
    const cord = heel - floorY < .2 && heel - floorY > -.066 ? w.fuses.crossing(w.pos, w.yaw, heel) : undefined
    // Plant the free shoe on the visible paving. The walk capsule can
    // be a full cable diameter higher than the ground between the feet.
    const grade: Grade | undefined = cord ? {
      cord, y: floorY - heel, plane: 0, along: 0, across: 0, weight: 1, stride: 1, bottom: 0, top: 0,
    } : this.rim(w) ?? this.ground(w, dt, adjust)
    if (grade?.treads) {
      if (this.marks?.treads !== grade.treads) this.marks = new Landings(grade.treads)
      this.marks.limit = 17 * dt
      grade.landings = this.marks
    } else this.marks = undefined
    const { soles } = w
    // Jumping on a moving deck leaves the ground but not the train.
    const floor = w.underfoot ?? w.carrier
    // Brace toward the hub, with the head anticipating the turn.
    // Only a planted shoe can take the load. Ease off at takeoff.
    const plate = w.underfoot
    const spin = plate?.spec.pivot ? plate.body.angvel().y : 0
    if (plate && Math.abs(spin) > .01) {
      v.copy(plate.home.p).sub(w.pos).setY(0).applyAxisAngle(up, -w.yaw)
      v.setLength(clamp(v.length() * spin * spin / 21))
    } else v.set(0, 0, 0)
    this.inward.lerp(v, 1 - Math.exp(-12 * dt))
    this.turn = damp(this.turn, Math.sign(spin) * v.length(), 13, dt)
    const stress = this.inward.length()
    const brace = stress > .001 ? { x: this.inward.x, z: this.inward.z, turn: this.turn, stress } : undefined
    soles?.push(dt, this.pace, this.travel.z, adjust && !grade && !airborne && !w.onStairs,
      floor?.spec.nature === 'moved' ? floor.body : undefined)
    if (this.air < 1) {
      // A display frame can contain zero or several physics steps.
      // Count all the actual travel, only trimming position resets.
      const moved = Math.hypot(w.pos.x - this.last.x, w.pos.z - this.last.z)
      // On a turntable the body travels in a circle even with both
      // shoes planted. The walker's velocity is relative to the deck.
      const distance = grade && !floor?.spec.pivot && speed > .01 ? Math.min(RUN * (dt + STEP), moved) : speed * dt
      const stride = strideOf(who, this.pace, this.travel.x) * (grade?.stride ?? 1) * (1 + .55 * (soles?.glide ?? 0))
      this.phase += distance / stride * Math.PI * 2
    }
    this.last.copy(w.pos)
    const motion = gait(who, { boot, grade, soles, phase: this.phase, pace: this.pace, travel: this.travel, rise: airborne ? w.vel.y : null,
      air: this.air, rebound: mat.aloft, leftLead: this.leftLead, t, brace, squat: Math.max(this.squat, mat.bend, stress * .41, squat), limp: w.limp })
    if (adjust && w.pos.y < HEIGHT + .212 && w.underfoot?.spec.cover === 'street') {
      // Painted asphalt and kerb bevels sit a little above their collider.
      const lift = footing(w.pos.x, w.pos.z, w.pos.y) + HEIGHT - w.pos.y
      if (Math.abs(lift) <= .062) motion.hips += lift * (1 - (grade?.weight ?? 0))
    }
    return motion
  }
}
