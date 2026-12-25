import * as THREE from 'three'
import { damp } from '../core/math.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Site } from '../world/context.ts'
import type { Actor } from './actor.ts'
import type { Act } from './acts.ts'
import { groundAt } from './pavement.ts'
import { FEET } from './actor.ts'

/** Metres ahead they look, and how often. */
const LOOK = 1.3, EVERY = 0.12
const FROM = new THREE.Vector3(), DIR = new THREE.Vector3()

/** Walking somewhere in the street without walking through anything. */
export class Walker {
  readonly actor: Actor
  private readonly site: Site
  private look = Math.random() * EVERY
  /** Which way they are going round something, and for how much longer. */
  private side = 0
  private round = 0
  /** Seconds without getting anywhere. */
  stuck = 0
  speed = 0

  constructor(site: Site, actor: Actor) {
    this.site = site
    this.actor = actor
  }

  private blocked(yaw: number): boolean {
    const { at, thing } = this.actor
    FROM.set(at.x, at.y - 0.35, at.z)
    DIR.set(Math.sin(yaw), 0, Math.cos(yaw))
    return this.site.physics.world.castRay(new RAPIER.Ray(FROM, DIR), LOOK, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, thing.body) !== null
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
    if (this.round > 0) way += this.side * 1.05
    actor.turn(way, 9, h)
    this.speed = damp(this.speed, v, 7, h)
    // nobody walks sideways: slow down to turn
    const off = Math.cos(way - actor.yaw), d = Math.min(far, Math.max(0, off) * this.speed * h)
    const stop = this.round > 0 && this.look > EVERY * 0.9 && this.blocked(actor.yaw)
    this.stuck = stop ? this.stuck + EVERY : Math.max(0, this.stuck - h * 0.2)
    if (stop) this.side = -this.side
    thing.before.set(Math.sin(actor.yaw) * this.speed, 0, Math.cos(actor.yaw) * this.speed)
    actor.do(act)
    if (!stop) actor.stride(d)
    this.settle(h)
    return far - d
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
