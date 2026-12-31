import type { Collider } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { clamp, damp } from '../core/math.ts'
import { FEET as WALKABLE, RAPIER } from '../physics/physics.ts'
import type { Site } from '../world/context.ts'
import type { Thing } from '../physics/thing.ts'
import type { Actor } from './actor.ts'
import type { Act } from './acts.ts'
import { groundAt, onRoad, type Frontages } from './pavement.ts'
import { FEET } from './actor.ts'

/** Metres ahead they look, and how often. */
const LOOK = 1.3, EVERY = 0.12
const FROM = new THREE.Vector3(), DIR = new THREE.Vector3()
interface Pass { x: number; z: number; side: number }
const SHOULDER = new RAPIER.Ball(.27), UPRIGHT = { x: 0, y: 0, z: 0, w: 1 }
const LOOSE = RAPIER.QueryFilterFlags.ONLY_DYNAMIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS

/** Walking somewhere in the street without walking through anything. */
export class Walker {
  readonly actor: Actor
  private readonly site: Site
  private readonly fronts: Frontages | undefined
  /** Use a shoulder sweep as well as the sight line in crowded rooms
   * and on narrow pavements where there is no rectangular frontage. */
  sweep = false
  private look = Math.random() * EVERY
  /** Which way they are going round something, and for how much longer. */
  private side = 0
  private round = 0
  private passing: Pass | null = null
  /** Seconds without getting anywhere. */
  stuck = 0
  speed = 0

  constructor(site: Site, actor: Actor, fronts?: Frontages) {
    this.site = site
    this.actor = actor
    this.fronts = fronts
  }

  /** A new arrival doesn't inherit a turn or a running start from the last trip. */
  reset(): void {
    this.speed = this.stuck = this.side = this.round = 0
    this.passing = null
    this.look = (this.actor.thing.id % 12) * EVERY / 12
  }

  private blocked(yaw: number): boolean {
    const { at, thing } = this.actor
    FROM.set(at.x, at.y - 0.35, at.z)
    DIR.set(Math.sin(yaw), 0, Math.cos(yaw))
    return this.site.physics.world.castRay(new RAPIER.Ray(FROM, DIR), LOOK, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, thing.body) !== null
  }

  /** Make way along the pavement before the latch turns. Steering only
   * round the visitor can lead straight into the swinging door. */
  letThrough(door: Thing, visitor: THREE.Vector3, h: number): boolean {
    const { at } = this.actor
    if (at.distanceToSquared(door.home.p) > 10) return false
    const normal = DIR.set(0, 0, 1).applyQuaternion(door.home.q)
    const delta = FROM.copy(at).sub(door.home.p)
    const depth = delta.dot(normal), across = delta.x * normal.z - delta.z * normal.x
    if (depth < 0 || depth > 2.26 || Math.abs(across) > 1.86) return false
    if (Math.abs(across) < 1.62) {
      // Near the middle, walk away from the visitor's shoulder. Taking
      // the shorter way out can pin both people against the moving edge.
      const offset = (visitor.x - door.home.p.x) * normal.z - (visitor.z - door.home.p.z) * normal.x
      const side = across < clamp(offset, -.64, .64) ? -1 : 1
      this.round = 0
      this.advance(Math.atan2(side * normal.z, -side * normal.x), 1.68 - side * across, 2.65, 'walk', h, visitor)
    } else {
      this.actor.turn(Math.atan2(-delta.x, -delta.z), 6, h)
      this.wait('lookout', h)
    }
    return true
  }

  /** Step clear of a visitor's path and wait for them to pass. Near a wall
   * there is sometimes only room on the far side of the path. */
  giveWay(pos: THREE.Vector3, vel: THREE.Vector3, h: number): boolean {
    const { at } = this.actor
    const passing = this.passing
    this.passing = null
    if (at.distanceToSquared(pos) > 12 || Math.abs(at.y - pos.y) > 1.3) return false
    const speed = Math.hypot(vel.x, vel.z)
    if (speed < 0.15) return this.passBy(pos, h, passing)
    const x = vel.x / speed, z = vel.z / speed, dx = at.x - pos.x, dz = at.z - pos.z
    const along = x * dx + z * dz, across = z * dx - x * dz
    if (along < -0.35 || along > 0.85 + speed * 0.6 || Math.abs(across) > 1.1) return false
    if (Math.abs(across) < 0.94) {
      let side = across < 0 ? -1 : 1
      const u = pos.x + x * along, v = pos.z + z * along
      if (this.fronts?.crosses(at.x, at.z, u + z * side, v - x * side)) side = -side
      this.go(u + z * side, v - x * side, 2.8, 'walk', h)
    } else {
      this.actor.turn(Math.atan2(-dx, -dz), 7, h)
      this.wait('lookout', h)
    }
    return true
  }

  /** Pick a side once. At a kerb, follow the pavement past the visitor,
   * even if we approached at an angle that would lead into traffic. */
  private detour(pos: THREE.Vector3, dx: number, dz: number): Pass | null {
    const { at, yaw } = this.actor, x = Math.sin(yaw), z = Math.cos(yaw)
    const along = dx * x + dz * z, across = dx * z - dz * x
    if (along < -2.65 || along > -.2 || Math.abs(across) > .9) return null
    if (this.fronts?.crosses(at.x, at.z, pos.x, pos.z)) return null
    if (!onRoad(at.x, at.z) && !onRoad(pos.x, pos.z)) {
      for (const sign of [-1, 1]) {
        if (onRoad(pos.x + sign * 1.25, pos.z)) {
          const dir = Math.sign(Math.abs(z) > .45 ? z : -dz) || 1
          return { x: 0, z: dir, side: -sign * dir }
        }
        if (onRoad(pos.x, pos.z + sign * 1.25)) {
          const dir = Math.sign(Math.abs(x) > .45 ? x : -dx) || 1
          return { x: dir, z: 0, side: sign * dir }
        }
      }
    }
    let side = across < 0 ? -1 : 1
    if (this.fronts?.crosses(at.x, at.z, pos.x + z * side * 1.12, pos.z - x * side * 1.12)) side *= -1
    return { x, z, side }
  }

  private passBy(pos: THREE.Vector3, h: number, passing: Pass | null): boolean {
    const { at, act, who } = this.actor
    if ((act !== 'walk' && act !== 'run') || this.stuck > 1.2) return false
    const dx = at.x - pos.x, dz = at.z - pos.z
    const path = passing ?? this.detour(pos, dx, dz)
    if (!path) return false
    const { x, z, side } = path, along = dx * x + dz * z
    if (along > .66) return false
    const ahead = Math.max(-.25, along + .95)
    const u = x * ahead + z * side * 1.12 - dx, v = z * ahead - x * side * 1.12 - dz
    // Bend the next stride round their shoulder if the straight line
    // towards the exit of the turn would cut across them.
    const r2 = dx * dx + dz * dz
    const outward = Math.max(0, (1.04 * Math.sqrt(r2) - r2 - u * dx - v * dz) / Math.max(.01, r2))
    this.passing = path
    // If somebody else takes the same gap, follow them. The usual
    // obstacle turn here could send a jogger straight into the visitor.
    this.round = 0
    this.advance(Math.atan2(u + dx * outward, v + dz * outward), Math.hypot(u, v),
      act === 'run' ? who.gait.run * .72 : who.gait.walk, act, h, pos)
    return true
  }

  /** A waypoint can be under the visitor. Don't double back for it. */
  passed(corner: { x: number; z: number }): boolean {
    if (!this.passing) return false
    const dx = corner.x - this.actor.at.x, dz = corner.z - this.actor.at.z
    return dx * dx + dz * dz < 2.2 ** 2 && dx * this.passing.x + dz * this.passing.z < .45
  }

  /** One step towards a point, or in a direction. Returns the distance left. */
  go(x: number, z: number, v: number, act: Act, h: number): number {
    this.passing = null
    const { actor } = this, { at } = actor, dx = x - at.x, dz = z - at.z, far = Math.hypot(dx, dz)
    let way = Math.atan2(dx, dz)
    this.look -= h
    if (this.look <= 0) {
      this.look = EVERY
      if (this.round > 0 ? this.blocked(way) : far > 0.7 && this.blocked(way)) {
        if (this.round <= 0) this.side = this.blocked(way + 0.9) ? -1 : this.blocked(way - 0.9) ? 1 : this.side || (Math.random() < 0.5 ? 1 : -1)
        this.round = 0.55
      }
    }
    this.round -= h
    const along = this.fronts?.along(at.x, at.z, way, actor.yaw, far)
    if (along != null) way = along
    else if (this.round > 0) way += this.side * 1.05
    // Keep a shoulder's width clear as they rejoin the foot traffic
    // beyond a stationary visitor. A centre ray can miss a coat sleeve.
    const walker = (this.fronts || this.sweep) && act !== 'flee' ? this.site.events.pedestrian() : null
    const nearby = walker && at.distanceToSquared(walker.pos) < 16 && Math.hypot(walker.vel.x, walker.vel.z) < .15
    return this.advance(way, far, v, act, h, nearby ? walker.pos : undefined)
  }

  private advance(way: number, far: number, v: number, act: Act, h: number, visitor?: THREE.Vector3): number {
    const { actor } = this, { at, thing } = actor
    actor.turn(way, 9, h)
    const sx = Math.sin(actor.yaw), sz = Math.cos(actor.yaw)
    let room = far
    if (visitor || this.sweep) {
      FROM.copy(at)
      DIR.set(sx, 0, sz)
      const hit = this.site.physics.world.castShape(FROM, UPRIGHT, DIR, SHOULDER, 0, LOOK, false,
        RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, undefined, thing.body)
      if (hit) room = Math.min(room, hit.time_of_impact)
    }
    if (visitor) {
      const dx = at.x - visitor.x, dz = at.z - visitor.z
      const toward = -dx * sx - dz * sz, side = dx * sz - dz * sx
      if (toward > 0 && Math.abs(side) < .84) room = Math.min(room, Math.max(0, toward - Math.sqrt(.84 ** 2 - side ** 2)))
      v = Math.min(v, room * 4.5)
    }
    this.speed = damp(this.speed, v, 7, h)
    // nobody walks sideways: slow down to turn
    const off = Math.cos(way - actor.yaw), d = Math.min(room, Math.max(0, off) * this.speed * h)
    const blocked = this.round > 0 && this.look > EVERY * 0.9 && this.blocked(actor.yaw)
    const stop = blocked || ((visitor || this.sweep) && room < .001) || this.fronts?.crosses(at.x, at.z, at.x + sx * d, at.z + sz * d)
      || d > 0 && this.bumper(sx, sz, d)
    this.stuck = stop ? this.stuck + (blocked ? EVERY : h) : Math.max(0, this.stuck - h * 0.2)
    if (blocked) this.side = -this.side
    const pace = stop || !h ? 0 : d / h
    thing.before.set(sx * pace, 0, sz * pace)
    actor.do(act)
    actor.stride(stop ? 0 : d)
    this.settle(h)
    return stop ? far : far - d
  }

  /** A kinematic body has unlimited pushing power. The occasional
   * steering ray can miss a bumper during a turn or near a waypoint. */
  private bumper(x: number, z: number, step: number): boolean {
    FROM.copy(this.actor.at).y -= .3
    return !!this.site.physics.world.castShape(FROM, UPRIGHT, DIR.set(x, 0, z), SHOULDER, .02, step, false,
      LOOSE, WALKABLE, undefined, undefined, this.vehicle)
  }
  private readonly vehicle = (c: Collider): boolean => {
    const owner = this.site.physics.ownerOf(c)
    return owner?.kind === 'thing' && !!owner.thing.spec.cabin
  }
  /** Stand about. */
  wait(act: Act, h: number): void {
    this.passing = null
    this.speed = 0
    this.actor.thing.before.set(0, 0, 0)
    this.actor.do(act)
    this.settle(h)
  }
  settle(h: number): void {
    const { actor } = this
    // a kerb is one step
    const floor = actor.floor?.(actor.at.x, actor.at.z) ?? groundAt(actor.at.x, actor.at.z)
    actor.at.y = damp(actor.at.y, floor + FEET + 0.01, 14, h)
    actor.place(h)
  }
}
