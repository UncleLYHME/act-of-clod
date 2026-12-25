import * as THREE from 'three'
import type { Rng } from '../../core/math.ts'
import type { Building } from '../../world/building.ts'
import type { Site } from '../../world/context.ts'
import type { Suite } from '../../world/shell.ts'
import { Actor, FEET } from '../actor.ts'
import type { Act } from '../acts.ts'
import { somebody, type Order } from '../looks.ts'
import { groundAt } from '../pavement.ts'
import type { Residents } from '../residents.ts'
import type { Streets } from '../streets.ts'
import type { Switchboard } from '../switchboard.ts'
import type { Traffic } from '../traffic.ts'
import { Walker } from '../walker.ts'

/** Something going on in town that the player did not ask for. */
/** What the two sides of the law wear, whichever of them turn up. */
export const ROBBERS: Order = { hat: 'balaclava', coat: 0x33343f, garment: 'none', fit: 0.8 }, POLICE: Order = { hat: 'police', garment: 'tunic', coat: 0x24345c, legs: 0x1d2233, fit: 0.85 }

export interface Happening {
  readonly id: string
  /** For the news. Different every time it can be. */
  readonly news: readonly [string, ...string[]]
  /** False if there is nowhere to do it today. */
  begin(r: Rng): boolean
  /** False once it is over. */
  step(h: number): boolean
  /** Tidy up. Also called half way through, when the town is put back. */
  end(): void
}
/** A room, and the building it is in. */
export interface Home { suite: Suite; building: Building; cell: number }

const V = new THREE.Vector3()

/** One of the troupe: somebody hired to be in the way. */
export class Player {
  readonly actor: Actor
  readonly feet: Walker
  private readonly stage: Stage
  route: number[] = []
  busy = false
  /** Seconds left of walking off as if nothing had happened. */
  leaving = 0
  constructor(stage: Stage, actor: Actor) {
    this.stage = stage
    this.actor = actor
    this.feet = new Walker(stage.site, actor)
    stage.site.extras.push(actor)
  }

  /** Head for a corner of the pavement. */
  toward(x: number, z: number): this {
    const { map } = this.stage.streets
    this.route = map.route(map.nearest(this.actor.at.x, this.actor.at.z), map.nearest(x, z))
    return this
  }
  /** Along the way they were sent. False when they get there. */
  run(v: number, act: Act, h: number): boolean {
    const next = this.route[0]
    if (next === undefined) return false
    const c = this.stage.streets.map.corner(next)
    if (this.feet.go(c.x, c.z, v, act, h) < 0.6 || this.feet.stuck > 1) {
      this.feet.stuck = 0
      this.route.shift()
    }
    return true
  }
  /** Straight at somebody, kerbs and all. Returns how far away they still are. */
  after(at: { x: number; z: number }, v: number, act: Act, h: number): number {
    return this.feet.go(at.x, at.z, v, act, h)
  }
}

/** What a happening has to work with: people, lights, traffic, and somewhere to announce it. */
export class Stage {
  readonly site: Site
  readonly streets: Streets
  readonly traffic: Traffic
  readonly residents: Residents
  readonly lights: Switchboard
  readonly homes: readonly Home[]
  /** Where something is going on already. One disaster at a time. */
  readonly taken = new Set<Suite>()
  readonly eye = new THREE.Vector3()
  rng: Rng
  private readonly troupe: Player[] = []

  constructor(o: { site: Site; streets: Streets; traffic: Traffic; residents: Residents; lights: Switchboard; homes: readonly Home[]; size: number }) {
    this.site = o.site
    this.streets = o.streets
    this.traffic = o.traffic
    this.residents = o.residents
    this.lights = o.lights
    this.homes = o.homes
    this.rng = o.site.rng
    for (let i = 0; i < o.size; i++) this.troupe.push(new Player(this, new Actor(o.site, o.site.crowd, { indoors: false, value: 700 })))
  }

  /** Somebody new, on the ground at a spot. Null when everybody is already busy. */
  hire(x: number, z: number, yaw: number, name: string, order: Order): Player | null {
    const p = this.troupe.find((q) => !q.busy && !q.actor.shown) ?? this.troupe.find((q) => !q.busy)
    if (!p) return null
    p.busy = true
    p.route = []
    p.feet.stuck = p.feet.speed = 0
    p.actor.cast(somebody(this.rng, order), V.set(x, groundAt(x, z) + FEET, z), yaw, name)
    return p
  }
  /** Finished with them. They wander off, and are gone once nobody is looking. */
  dismiss(p: Player): void {
    p.busy = false
    p.leaving = 30
    p.route = []
    p.actor.onHit = null
  }

  /** Hit by something bigger than they are. */
  bowl(a: Actor, v: { x: number; z: number }, lift = 5): void {
    if (!a.up) return
    a.thing.loosen()
    a.thing.body.setLinvel({ x: v.x * 0.75, y: lift, z: v.z * 0.75 }, true)
    a.thing.body.setAngvel({ x: v.z * 0.6, y: this.rng.range(-3, 3), z: -v.x * 0.6 }, true)
    this.site.sound.play('yelp', { at: a.at })
  }
  /** Everybody on foot within `r` metres. */
  *near(x: number, z: number, r: number): Generator<Actor> {
    for (const c of this.streets.people) if (c.actor.up && Math.hypot(c.actor.at.x - x, c.actor.at.z - z) < r) yield c.actor
    for (const p of this.troupe) if (p.actor.up && Math.hypot(p.actor.at.x - x, p.actor.at.z - z) < r) yield p.actor
  }

  say(text: string, at: { x: number; y: number; z: number }, up = 1.3): void {
    this.site.events.shout(text, new THREE.Vector3(at.x, at.y + up, at.z))
  }

  step(h: number): void {
    for (const p of this.troupe) {
      const { actor } = p
      if (!actor.shown) continue
      if (actor.thing.state === 'loose') {
        const b = actor.thing.body.translation()
        // lying there is enough for some
        if (p.busy || actor.down < 3 || b.y > groundAt(b.x, b.z) + 1.2) continue
        actor.rise()
      }
      if (p.busy) continue
      p.leaving -= h
      if (p.leaving < 0 || (p.leaving < 24 && actor.at.distanceToSquared(this.eye) > 45 ** 2)) {
        actor.leave()
        continue
      }
      actor.hold('none')
      if (!p.route.length) p.toward(this.rng.range(-20, 20), this.rng.range(-60, 30))
      p.run(actor.who.gait.walk, 'walk', h)
    }
  }
  reset(): void {
    for (const p of this.troupe) {
      p.busy = false
      p.actor.leave()
    }
  }
}
