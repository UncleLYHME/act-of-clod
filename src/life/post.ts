import * as THREE from 'three'
import type { Site } from '../world/context.ts'
import { Actor, FEET } from './actor.ts'
import type { Act } from './acts.ts'
import { somebody, type Order } from './looks.ts'
import { groundAt } from './pavement.ts'
import { Walker } from './walker.ts'

const V = new THREE.Vector3()

/** Somebody with a job to do in one place, who goes back to it whatever happens to them. */
export class Post {
  readonly actor: Actor
  readonly feet: Walker
  x = 0
  z = 0
  yaw = 0
  private walking = 0
  private readonly site: Site

  constructor(site: Site, value = 600) {
    this.site = site
    this.actor = new Actor(site, site.crowd, { indoors: false, value })
    this.feet = new Walker(site, this.actor)
    site.extras.push(this.actor)
  }

  at(x: number, z: number, yaw: number): this {
    this.x = x
    this.z = z
    this.yaw = yaw
    return this
  }
  cast(name: string, order: Order): this {
    this.feet.speed = this.feet.stuck = this.walking = 0
    this.actor.cast(somebody(this.site.rng, order), V.set(this.x, groundAt(this.x, this.z) + FEET, this.z), this.yaw, name)
    return this
  }

  /** Get up where they fell, without promising to go back to work. */
  recover(after = 3): boolean {
    const { actor } = this
    if (!actor.shown) return false
    if (actor.thing.state === 'loose') {
      const p = actor.thing.body.translation()
      // on a roof, or in something that will not keep still, they have had enough after a while
      if (actor.down > 15 || (actor.down > after && !actor.thing.moving && p.y < groundAt(p.x, p.z) + 1.3)) actor.rise()
      return false
    }
    return actor.up
  }

  /** Get up if need be, walk back if need be. True once they are where they should be. */
  ready(h: number, after = 3): boolean {
    if (!this.recover(after)) return false
    const { actor, feet } = this
    if (Math.hypot(actor.at.x - this.x, actor.at.z - this.z) < 0.25) {
      actor.turn(this.yaw, 7, h)
      this.walking = 0
      return true
    }
    this.walking += h
    // somebody has parked on it, or a building has
    if (this.walking > 20) {
      actor.at.set(this.x, groundAt(this.x, this.z) + FEET, this.z)
      return true
    }
    feet.go(this.x, this.z, actor.who.gait.walk * 1.15, 'walk', h)
    return false
  }
  wait(act: Act, h: number): void {
    this.feet.wait(act, h)
  }
}
