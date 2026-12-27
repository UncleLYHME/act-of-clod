import * as THREE from 'three'
import { damp } from '../core/math.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Site } from '../world/context.ts'
import type { Actor } from './actor.ts'
import type { Act } from './acts.ts'
import { groundAt, type Frontages } from './pavement.ts'
import { FEET } from './actor.ts'

/** Metres ahead they look, and how often. */
const LOOK = 1.3, EVERY = 0.12
const FROM = new THREE.Vector3(), DIR = new THREE.Vector3()

/** Walking somewhere in the street without walking through anything. */
export class Walker {
  readonly actor: Actor
  private readonly site: Site
  private readonly fronts: Frontages | undefined
  private look = Math.random() * EVERY
  /** Which way they are going round something, and for how much longer. */
  private side = 0
  private round = 0
  /** Seconds without getting anywhere. */
  stuck = 0
  speed = 0

  constructor(site: Site, actor: Actor, fronts?: Frontages) {
    this.site = site
    this.actor = actor
    this.fronts = fronts
  }

  private blocked(yaw: number): boolean {
    const { at, thing } = this.actor
    FROM.set(at.x, at.y - 0.35, at.z)
    DIR.set(Math.sin(yaw), 0, Math.cos(yaw))
    return this.site.physics.world.castRay(new RAPIER.Ray(FROM, DIR), LOOK, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, thing.body) !== null
  }

  /** Step clear of a visitor's path and wait for them to pass. Near a wall
   * there is sometimes only room on the far side of the path. */
  giveWay(pos: THREE.Vector3, vel: THREE.Vector3, h: number): boolean {
    const { at } = this.actor
    if (at.distanceToSquared(pos) > 12 || Math.abs(at.y - pos.y) > 1.3) return false
    const speed = Math.hypot(vel.x, vel.z)
    if (speed < 0.15) return false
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

  /** One step towards a point, or in a direction. Returns the distance left. */
  go(x: number, z: number, v: number, act: Act, h: number): number {
    const { actor } = this, { at, thing } = actor, dx = x - at.x, dz = z - at.z, far = Math.hypot(dx, dz)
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
    actor.turn(way, 9, h)
    this.speed = damp(this.speed, v, 7, h)
    // nobody walks sideways: slow down to turn
    const off = Math.cos(way - actor.yaw), d = Math.min(far, Math.max(0, off) * this.speed * h)
    const sx = Math.sin(actor.yaw), sz = Math.cos(actor.yaw)
    const blocked = this.round > 0 && this.look > EVERY * 0.9 && this.blocked(actor.yaw)
    const stop = blocked || this.fronts?.crosses(at.x, at.z, at.x + sx * d, at.z + sz * d)
    this.stuck = stop ? this.stuck + (blocked ? EVERY : h) : Math.max(0, this.stuck - h * 0.2)
    if (blocked) this.side = -this.side
    const pace = stop || !h ? 0 : d / h
    thing.before.set(sx * pace, 0, sz * pace)
    actor.do(act)
    if (!stop) actor.stride(d)
    this.settle(h)
    return stop ? far : far - d
  }
  /** Stand about. */
  wait(act: Act, h: number): void {
    this.speed = 0
    this.actor.thing.before.set(0, 0, 0)
    this.actor.do(act)
    this.settle(h)
  }
  private settle(h: number): void {
    const { actor } = this
    // a kerb is one step
    actor.at.y = damp(actor.at.y, groundAt(actor.at.x, actor.at.z) + FEET + 0.01, 14, h)
    actor.place(h)
  }
}
