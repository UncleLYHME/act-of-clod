import * as THREE from 'three'
import type { Rng } from '../core/math.ts'
import { COMPRESSION } from '../physics/rebound.ts'
import { place, type Site } from '../world/context.ts'
import { CASTLE } from '../world/inflatables.ts'
import type { Act } from './acts.ts'
import { FEET } from './actor.ts'
import { flight, heightAt, impact, land } from './bounce.ts'
import type { Order } from './looks.ts'
import { Post } from './post.ts'
import type { Rhythm } from './rhythm.ts'

interface Stall { post: Post; name: string; order: Order; cries: readonly [string, ...string[]]; acts: readonly [Act, ...Act[]]; /** Seconds of fright left. */ scared: number }
const E = Math.PI / 2, HOT = ['Hot dogs! Probably dog free!', 'Get them while they are legal!', 'Onions are extra!'] as const, FRUIT = ['Two for the price of three!', 'Lovely melons!', 'You squeeze it, you bought it!', 'Fresh! Ish!'] as const
const CASTLE_FLOOR = 1.17 + FEET

/** People who are always there: behind the stalls, and on the bouncy castle, which is not for adults. */
export class Regulars {
  private readonly site: Site
  private readonly stalls: readonly Stall[]
  private readonly bouncers: readonly { post: Post; t: number; high: number; speed: number; act: Act }[]
  private next = 0
  private cry = 4

  constructor(site: Site) {
    this.site = site
    // behind means on the other side from the customers
    const stall = (x: number, z: number, ry: number, back: number, o: Omit<Stall, 'post' | 'scared'>): Stall => ({ ...o, scared: 0, post: new Post(site, 700).at(x - Math.sin(ry) * back, z - Math.cos(ry) * back, ry) })
    const frank = { name: 'Frank', order: { hat: 'cap', garment: 'apron', prop: 'spoon' }, cries: HOT, acts: ['cook', 'cook', 'hail', 'sweep', 'text'] } as const
    const fruit = { name: 'Fruit seller', order: { garment: 'apron', prop: 'none' }, cries: FRUIT, acts: ['hail', 'present', 'toss', 'stand', 'scratch'] } as const
    this.stalls = [stall(7, 11, -E, 0.95, frank), stall(-12, -46, 0.4, 0.95, frank), ...[-60, -65, -70].map((z) => stall(19, z, -E, 1.15, fruit))]
    // Leave the middle tubes free all the way up the steps. The third
    // jumper used to rise into the lens whenever the visitor landed.
    this.bouncers = [[-2.12, -1.96], [1.9, -1.67], [-2.19, 1.13]].map(([x = 0, z = 0]) => {
      const [px, , pz] = place(CASTLE.x, CASTLE.z, CASTLE.ry)(x, 0, z)
      return { post: new Post(site, 900).at(px, pz, CASTLE.ry), t: 0, high: 1, speed: 0, act: 'jumps' }
    })
  }

  cast(r: Rng, rhythm: Rhythm): void {
    for (const s of this.stalls) {
      s.scared = 0
      if (rhythm.stalls || r.chance(0.12)) s.post.cast(s.name, s.order)
      else s.post.actor.leave()
    }
    for (const b of this.bouncers) {
      if (!r.chance(rhythm.out * 0.9)) {
        b.post.actor.leave()
        continue
      }
      b.post.cast('Grown adult on a bouncy castle', { prop: 'none', hat: r.pick(['none', 'party', 'none'] as const) })
      const { actor, x, z } = b.post
      b.high = r.range(.7, 1.7)
      b.t = COMPRESSION + r() * flight(b.high)
      b.act = r.pick(['jumps', 'hooray', 'disco', 'hail'])
      actor.at.set(x, CASTLE_FLOOR + heightAt(b.t, b.high), z)
      actor.place()
    }
  }
  scare(at: THREE.Vector3, radius: number): void {
    for (const s of this.stalls) if (s.post.actor.up && s.post.actor.at.distanceTo(at) < radius) s.scared = 3
  }

  step(h: number): void {
    const { rng, events, sound } = this.site
    this.next += h
    for (const [i, s] of this.stalls.entries()) if ((s.scared -= h, s.post.ready(h, 4))) s.post.wait(s.scared > 0 ? 'cower' : s.acts[Math.floor(this.next / 5 + i * 1.7) % s.acts.length] ?? 'stand', h)
    if ((this.cry -= h) < 0) {
      this.cry = rng.range(6, 14)
      const s = rng.pick(this.stalls as [Stall, ...Stall[]])
      if (s.post.actor.up && s.scared <= 0) events.shout(rng.pick(s.cries), s.post.actor.at.clone().setY(2.4))
    }
    for (const b of this.bouncers) {
      const { post } = b, { actor } = post
      // once thrown off, that is it for today
      if (!actor.up) {
        if (actor.shown && actor.down > 4 && !actor.thing.moving) actor.leave()
        continue
      }
      const cycle = COMPRESSION + flight(b.high)
      b.t += h
      if (b.t >= cycle) {
        b.t -= cycle
        b.speed = impact(b.high)
        b.high = rng.range(0.6, 1.9)
        if (rng.chance(0.3)) b.act = rng.pick(['jumps', 'hooray', 'disco', 'hail', 'fall'])
        this.site.mats.castle?.press(actor.at, this.site.time - b.t, b.speed)
        if (rng.chance(0.25)) sound.play('boing', { k: 0.3, at: actor.at })
      }
      actor.at.set(post.x, CASTLE_FLOOR + heightAt(b.t, b.high), post.z)
      actor.yaw += h * 0.8
      actor.do(b.act)
      actor.place(h)
    }
  }

  draw(): void {
    for (const b of this.bouncers) {
      const { actor } = b.post
      if (actor.up) land(actor.fig, b.t, b.high, b.speed)
    }
  }
}
