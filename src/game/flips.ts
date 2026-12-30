import { Vector3 } from 'three'
import type { Collider } from '@dimforge/rapier3d-compat'
import { spinOf } from '../actor/somersault.ts'
import { clamp, lerp } from '../core/math.ts'
import { RAPIER, WALKABLE, type Physics } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { HEIGHT, JOG, RUN, type Wish } from './stride.ts'

/** A short jump needs almost all of its air time. Leave enough at the end
 * to straighten the legs before the controller snaps the last few cm. */
const SHORTEST = .49, LONGEST = .76, FEET = .079, ROLL = .67
export const HARD_FALL = 10.5
const MAX_FALL = 23.8

/** At most one revolution per tap. The air belongs to the original jump.
 * A completed flip buys the chance to roll, never a second takeoff. */
export class Flips {
  private readonly down = new RAPIER.Ray(new Vector3(), new Vector3(0, -1, 0))
  private window = 0
  private duration = 0
  private time = 0
  private speed = 0
  private finished = false
  direction: -1 | 1 = 1
  yaw = 0
  rolling = false

  get spin(): Vector3 | undefined { return this.active ? spinOf(this, this.duration) : undefined }
  get ready(): boolean { return this.window > 0 }
  get active(): boolean { return this.duration > 0 }
  get progress(): number { return this.duration ? this.time / this.duration : 0 }
  get attempted(): boolean { return this.active || this.finished }

  reset(): void {
    this.window = this.duration = this.time = 0
    this.rolling = this.finished = false
  }

  /** Only offer a turn when there is room to complete it. A rising jumper
   * may still be above the takeoff, or already out over a much lower road. */
  survey(physics: Physics, self: Collider, pos: Vector3, rise: number, gravity: number): void {
    this.window = 0
    if (this.active || rise < -HARD_FALL) return
    const t = LONGEST + FEET, depth = Math.max(0, t * (gravity * t / 2 - rise))
    this.down.origin = pos
    const hit = depth && physics.world.castRay(this.down, HEIGHT + depth, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, self)
    const drop = hit ? Math.max(0, hit.timeOfImpact - HEIGHT) : depth
    const air = (rise + Math.sqrt(rise * rise + 2 * gravity * drop)) / gravity
    if (air >= SHORTEST + FEET) this.window = Math.min(LONGEST, air - FEET)
  }

  begin(back: boolean, yaw: number): void {
    if (!this.ready) return
    this.direction = back ? -1 : 1
    this.yaw = yaw
    this.duration = this.window
    this.finished = false
    this.window = this.time = 0
  }

  advance(dt: number): void {
    if (!this.active) return
    this.time += dt
    if (this.time < this.duration) return
    const landed = this.rolling
    this.reset()
    this.finished = !landed
  }

  /** A solid obstacle during a turn hands the tucked body to the ragdoll.
   * A spring handles its own rebound. A moving car, stairs or a steep bank
   * cannot take the weight of a hard running landing. */
  land(fall: number, vel: Vector3, floor: Thing | null, normal: number, spring: boolean): boolean {
    const short = this.active && this.progress < .89
    // The handoff to the ragdoll reads the current spin before resetting.
    if (short && !spring) return false
    const completed = this.attempted
    this.reset()
    if (spring) return true
    if (!completed || fall <= HARD_FALL) return true
    const speed = Math.hypot(vel.x, vel.z)
    if (speed < 1.7 || fall > MAX_FALL || normal < .94 || floor?.spec.stairs ||
        floor && (floor.state !== 'home' || floor.spec.nature !== 'fixed')) return false
    this.speed = clamp(speed, 3.6, 6)
    this.yaw = Math.atan2(vel.x, vel.z)
    this.duration = ROLL
    this.direction = 1
    this.rolling = true
    return true
  }

  canFall(fall: number): boolean {
    return fall <= HARD_FALL || (this.attempted && fall <= MAX_FALL)
  }

  /** Keep the first shoulder moving along the approach. Feed the stick
   * back in as the shoes take over. The usual controller checks every cm. */
  steer(wish: Wish): Wish {
    if (!this.rolling) return this.active ? { ...wish, facing: this.yaw } : wish
    const letGo = clamp((this.progress - .66) / .34)
    const speed = this.speed * (1 - .28 * this.progress)
    const leg = Math.min(1, speed / JOG)
    return {
      x: lerp(Math.sin(this.yaw) * leg, wish.x, letGo),
      z: lerp(Math.cos(this.yaw) * leg, wish.z, letGo),
      run: lerp(Math.max(0, (speed - JOG) / (RUN - JOG)), wish.run, letGo),
      jump: false, pose: null,
    }
  }
}
