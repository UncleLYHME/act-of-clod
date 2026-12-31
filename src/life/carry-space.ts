import { Quaternion, Vector3 } from 'three'
import type { Collider } from '@dimforge/rapier3d-compat'
import { RAPIER, WALKABLE, type Physics } from '../physics/physics.ts'
import { FEET, type Actor } from './actor.ts'
import { clearGrip, withinArms } from './greeting.ts'

const upright = new Quaternion(), down = new Vector3(0, -1, 0)
const offset = new Vector3(), delta = new Vector3(), landed = new Vector3()
const shape = new RAPIER.Cylinder(.83, .278)
const shoulder = new RAPIER.Ball(.18)
const ray = new RAPIER.Ray(offset, down)

/** The passenger's collider is off while held. Sweep a replacement
 * between successive poses, including glass but excluding triggers. */
export class CarrySpace {
  private readonly physics: Physics
  private readonly a: Actor
  constructor(physics: Physics, a: Actor) {
    this.physics = physics
    this.a = a
  }

  private readonly solid = (c: Collider): boolean => this.physics.ownerOf(c)?.kind === 'thing'
  readonly whileHeld = (c: Collider): boolean => {
    const o = this.physics.ownerOf(c)
    return o?.kind === 'thing' && !(o.thing.cover === 'people' && o.thing.state === 'home')
  }

  clear(to: Vector3, obstacle = this.solid): boolean {
    const { physics, a } = this
    delta.copy(to).sub(a.at)
    return !physics.world.castShape(a.at, upright, delta, shape, 0, 1, false, undefined, WALKABLE, undefined, a.thing.body, obstacle) &&
      !physics.world.intersectionWithShape(to, upright, shape, undefined, WALKABLE, undefined, a.thing.body, obstacle)
  }

  /** Check the starting grip as well as the whole path off the floor.
   * A low lintel can be cleared by holding someone a little lower. */
  height(pos: Vector3, yaw: number, target: Vector3, want: number, obstacle = this.solid): boolean {
    target.set(pos.x + .664 * Math.sin(yaw), pos.y + want, pos.z + .664 * Math.cos(yaw))
    if (this.clear(target, obstacle)) return clearGrip(this.physics, pos, this.a, target, obstacle)
    for (const y of [.31, .193, .58]) {
      target.y = pos.y + y
      if (this.clear(target, obstacle)) return clearGrip(this.physics, pos, this.a, target, obstacle)
    }
    return false
  }

  /** A runner can step into the load. Allow a step or turn away from
   * an existing overlap, never into that person or a new one. */
  canMove(pos: Vector3, yaw: number, target: Vector3, want: number): boolean {
    const { at } = this.a
    return this.height(pos, yaw, target, want, c => {
      if (this.whileHeld(c)) return true
      if (!this.solid(c)) return false
      if (!c.intersectsShape(shape, at, upright)) return true
      const p = c.translation()
      return (target.x - at.x) * (p.x - at.x) + (target.z - at.z) * (p.z - at.z) > 0
    })
  }

  reachable(pos: Vector3, target?: Vector3, obstacle = this.solid): boolean {
    return target ? clearGrip(this.physics, pos, this.a, target, obstacle) : withinArms(this.physics, pos, this.a)
  }

  private under(origin: Vector3, side: number) {
    const { a, physics } = this
    offset.copy(origin)
    offset.x += side * Math.cos(a.yaw)
    offset.z -= side * Math.sin(a.yaw)
    const hit = physics.world.castRayAndGetNormal(ray, 1.79, false, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE,
      undefined, a.thing.body)
    if (!hit || hit.normal.y < .96) return
    const o = physics.ownerOf(hit.collider)
    if (o?.kind === 'thing' && o.thing.cover !== 'people' && o.thing.body.isFixed() && !o.thing.brittle) return hit
  }

  /** Both shoes need firm ground. A bystander's head, a car roof and
   * the far side of a railing won't do. */
  private support(origin: Vector3, pos: Vector3 | null, target: Vector3): Collider | undefined {
    const { a } = this
    const centre = this.under(origin, 0)
    if (!centre) return
    // A flat-bottomed standing cylinder needs clearance at its uphill
    // rim too. Keep the shoe tests on the actual surface below it.
    const { x, y, z } = centre.normal
    const rise = Math.max(0, shape.radius * Math.hypot(x, z) / y - .018)
    target.copy(origin).y += FEET + .004 + rise - centre.timeOfImpact
    if (pos) {
      if (Math.abs(target.y - pos.y) > .37 || !this.clear(target)) return
    } else if (centre.timeOfImpact > 1.02 || this.physics.world.intersectionWithShape(target, upright, shape,
      undefined, WALKABLE, undefined, a.thing.body, this.solid)) return
    for (const side of [-.13, .13]) {
      const shoe = this.under(origin, side)
      if (!shoe || Math.abs(shoe.timeOfImpact - centre.timeOfImpact) > .055) return
    }
    return centre.collider
  }

  /** A set-down goes exactly under the hands. After a tumble, allow
   * a short shuffle away from a kerb or wall, on the same side of it. */
  floor(pos: Vector3 | null, target: Vector3): Collider | undefined {
    if (pos) return this.support(this.a.at, pos, target)
    const { body } = this.a.thing
    const from = body.translation()
    const here = this.support(landed.copy(from), null, target)
    if (here) return here
    for (const r of [.08, .22, .37]) for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4
      delta.set(r * Math.sin(angle), 0, r * Math.cos(angle))
      if (this.physics.world.castShape(from, upright, delta, shoulder, 0, 1, false, undefined, WALKABLE, undefined, body, this.solid)) continue
      const floor = this.support(landed.copy(from).add(delta), null, target)
      if (floor) return floor
    }
  }
}
