import type { Collider } from '@dimforge/rapier3d-compat'
import { Vector3 } from 'three'
import { clamp } from '../core/math.ts'
import { RAPIER, WALKABLE, type Physics } from './physics.ts'
import type { Thing } from './thing.ts'

const down = new Vector3(0, -1, 0), upright = { x: 0, y: 0, z: 0, w: 1 }
const sole = new Vector3()
/** Rapier can say grounded a step before the first collision, especially
 * when snapping down. Use the round heel so a lip under just one edge of
 * the shoe counts, but a wall or a sensor beside it does not. Replace
 * the takeoff normal with the grade under the heel. */
export function support(physics: Physics, at: Vector3, capsule: Collider, heel: InstanceType<typeof RAPIER.Ball>, drop: number, normal: Vector3): Thing | null {
  const from = sole.copy(at).setY(at.y - drop + .05)
  const hit = physics.world.castShape(from, upright, down, heel, 0, .17, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, capsule)
  normal.set(0, 1, 0)
  if (!hit || hit.normal1.y < .58) return null
  normal.copy(hit.normal1)
  const who = physics.ownerOf(hit.collider)
  return who?.kind === 'thing' ? who.thing : null
}

/** The mat takes the weight before releasing it. The legs bend with the
 * fabric, but the capsule stays above the real ground throughout. */
export const COMPRESSION = .117
/** Metres of travel at the centre of a landing at 8 m/s. */
export const MAT_DEPTH = .212
export const deflection = (t: number, speed: number): number =>
  Math.sin(t * Math.PI / COMPRESSION) * Math.exp(-Math.max(0, t - .055) * 8) * clamp(speed / 8, .25, 1.2)

export class Rebound {
  private left = 0
  private speed = 0
  private fall = 0
  private surface: Thing | null = null

  get aloft(): number { return !this.loading && this.surface ? clamp(this.speed / 9) : 0 }
  get loading(): boolean { return this.left > 0 }
  get sink(): number { return this.surface?.spec.flexible ? this.bend * .19 : 0 }
  get bend(): number { return this.loading ? deflection(COMPRESSION - this.left, this.fall) : 0 }
  clear(): void {
    this.left = 0
    this.surface = null
  }
  land(on: Thing | null, fall: number, speed: number): void {
    this.surface = on
    this.speed = speed
    this.fall = fall
    this.left = COMPRESSION
  }
  push(jumpSpeed: number): void {
    const k = this.surface?.spec.spring
    if (k && this.loading) this.speed = Math.max(jumpSpeed, bounce(k, this.fall, true))
  }
  release(h: number, on: Thing | null, standing: boolean): number {
    if (!this.loading) return 0
    if (!standing || !on || on !== this.surface || on.state === 'gone') {
      this.clear()
      return 0
    }
    this.left = Math.max(0, this.left - h)
    return this.left === 0 ? this.speed : 0
  }
}

/** A deliberate jump gets a kick. Subsequent bounces lose energy unless
 * the player keeps pushing. Never build up enough speed to ragdoll on a
 * return to the same mat. Ordinary objects retain their own restitution. */
export function bounce(spring: number, fall: number, push: boolean): number {
  if (fall <= 2.5) return 0
  const v = push ? Math.max(8.95, fall * 1.18) * spring : fall * Math.min(.79, .72 * spring)
  return v < 2.6 ? 0 : Math.min(9.8, v)
}
