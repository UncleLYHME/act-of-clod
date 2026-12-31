import { Vector3 } from 'three'
import { damp, wrap, type Rng } from '../core/math.ts'
import { BRIDGES } from '../world/city/avenues.ts'
import type { Point } from '../world/city/blocks.ts'
import type { Link } from '../world/city/pavements.ts'
import type { Post } from '../world/city/neighbours.ts'
import type { Site } from '../world/context.ts'
import type { Act } from './acts.ts'
import { Actor, FEET } from './actor.ts'
import { somebody, type Character } from './looks.ts'
import { groundAt, onRoad } from './pavement.ts'
import { Walker } from './walker.ts'

type Visitor = ReturnType<Site['events']['pedestrian']>
export type CrossingFree = (at: Point, toward: Point) => boolean
const turn = (at: Point, to: Point) => Math.atan2(to.x - at.x, to.z - at.z)
const distance = (at: Point, to: Point) => Math.hypot(to.x - at.x, to.z - at.z)
const avoid = new Vector3()

/** A job stays in the same shop for a whole outing. A passer-by
 * chooses their next street when they reach the corner. */
export class Neighbour {
  readonly actor: Actor
  private feet: Walker
  post?: Post
  link?: Link
  away = false
  private to = 0
  private wait = 0
  private pause: Act = 'stand'
  private settled = false
  private hurry = 1
  private crossing = false
  private patience = 0
  private jog = false
  private frightened = 0
  private partner?: Actor
  private progress = 0
  private closest = Infinity

  constructor(s: Site, r: Rng) {
    this.actor = new Actor(s, s.crowd, { indoors: false, rng: r })
    this.feet = new Walker(s, this.actor)
    this.feet.sweep = true
  }

  private start(who: Character, name: string, place: Point, yaw: number) {
    this.actor.cast(who, avoid.set(place.x, groundAt(place.x, place.z) + FEET + .012, place.z), yaw, name)
    this.actor.thing.before.set(0, 0, 0)
    this.feet.reset()
    this.to = this.wait = this.patience = this.progress = this.frightened = 0
    this.closest = Infinity
    this.partner = this.post = this.link = undefined
    this.settled = this.jog = this.away = this.crossing = false
  }

  work(job: Post, seed: Rng) {
    const p = job.stops[0]!
    this.start(somebody(seed, { hat: 'none', prop: 'none', ...job.dress }), job.name, p, p.yaw)
    this.post = job
    this.actor.do(p.act)
    this.wait = seed.range(3, 9)
    this.settled = true
  }

  walk(r: Rng, at: Point, route: Link, wet: boolean, cold: boolean, jog: boolean, hurry: number) {
    const messenger = !jog && r.chance(.21)
    const who = somebody(r, jog ? { shorts: !cold, hat: 'headphones', prop: 'none', cold } :
      messenger ? { wear: 'office', prop: 'case' } : { rain: wet, cold })
    this.start(who, jog ? 'Runner' : messenger ? 'Commuter' : 'Pedestrian', at, turn(at, route.to))
    this.link = route
    this.jog = jog
    this.hurry = hurry * r.range(.91, 1.13)
  }

  /** Even after a lift, only resume a route within walking distance.
   * Never move a person through a wall to reach their old job. */
  released() {
    const { at } = this.actor
    this.feet.reset()
    this.frightened = 0
    this.partner = undefined
    this.settled = false
    this.crossing = false
    this.wait = 1.41
    this.pause = 'scratch'
    const end = this.post?.stops[this.to] ?? this.link?.to
    this.away = !end || Math.abs(at.y - groundAt(at.x, at.z) - FEET) > .17 ||
      (this.post ? distance(at, end) > 3.8 : !this.link || distance(at, end) + distance(at, this.link.from) > this.link.length + 1)
    if (this.away) this.actor.do('lookout')
    return this.away
  }

  scare(at: Vector3, radius: number, r: Rng) {
    const a = this.actor
    if (!a.up || this.away || a.at.distanceToSquared(at) > radius * radius) return
    this.frightened = r.range(1.3, 2.8)
    this.partner = undefined
    this.wait = 0
    if (!this.link || this.link.crossing || distance(at, this.link.to) > distance(at, this.link.from)) return
    this.back()
  }

  private back() {
    const link = this.link!
    this.link = link.to.exits.find(e => e.to === link.from)!
    this.closest = Infinity
    this.progress = 0
    this.feet.reset()
  }

  /** Notice a neighbour on the same side of the road and stop for a word. */
  greet(b: Neighbour, seconds: number) {
    this.partner = b.actor
    b.partner = this.actor
    this.wait = b.wait = seconds
    this.pause = b.pause = 'chat'
  }

  isFree() {
    const a = this.actor
    return !!this.link && a.up && !this.away && !this.jog && !this.frightened && this.wait <= 0 &&
      !this.crossing && !a.reply && !onRoad(a.at.x, a.at.z)
  }

  step(h: number, visitor: Visitor, safe: CrossingFree, r: Rng) {
    const { actor: a, feet } = this, { at } = a
    if (!a.up || this.away) return
    this.frightened = Math.max(0, this.frightened - h)
    const you = visitor && at.distanceToSquared(visitor.pos) < 5.5 ** 2 && Math.abs(at.y - visitor.pos.y) < 1.4
      ? visitor : undefined
    const glance = you ? wrap(turn(at, you.pos) - a.yaw) : 0
    a.eyes.turn = damp(a.eyes.turn, Math.abs(glance) < 1.33 ? glance * .69 : 0, 6, h)
    // On a narrow span a runner needs a clear strip to the far end.
    // Choose the wider gap rather than backing into a truss or traffic.
    if (you && at.x > 108 && at.x < 226 && Math.abs(you.vel.x) > .4 &&
        (at.x - you.pos.x) * Math.sign(you.vel.x) > -.7) {
      const z = BRIDGES.find(b => Math.abs(at.z - b) < 6.1)
      if (z !== undefined && Math.abs(at.z - you.pos.z) < 1.06) {
        const side = Math.sign(at.z - z)
        const edge = z + side * (Math.abs(you.pos.z - z) > 4.78 ? 4.02 : 5.72)
        if (Math.abs(at.z - edge) > .105) feet.go(at.x, edge, 2.7, 'walk', h)
        else feet.wait('lookout', h)
        return
      }
    }
    if (you && feet.giveWay(you.pos, you.vel, h)) {
      if (this.link && feet.passed(this.link.to)) this.choose(r, this.link.to, this.link.from)
      this.settled = false
      return
    }
    if (this.post) {
      const p = this.post.stops[this.to]!
      if (this.frightened) { feet.wait('cower', h); return }
      if (!this.settled && distance(at, p) > .22) {
        feet.go(p.x, p.z, 1.13, 'walk', h)
        if (feet.stuck > 1) { feet.reset(); this.wait = 2; this.settled = true }
        return
      }
      this.settled = true
      const customer = a.reply?.from ?? (you && at.distanceToSquared(you.pos) < 8 ? you.pos : undefined)
      a.turn(customer ? turn(at, customer) : p.yaw, 5, h)
      feet.wait(customer ? 'chat' : p.act, h)
      if (!customer && (this.wait -= h) <= 0) {
        this.wait = r.range(4.5, 12)
        this.to = (this.to + 1) % this.post.stops.length
        this.settled = false
      }
      return
    }
    const road = this.link
    if (!road) return
    if (this.wait > 0 && !this.frightened) {
      if (this.partner?.up) a.turn(turn(at, this.partner.at), 6, h)
      feet.wait(this.pause, h)
      this.wait -= h
      return
    }
    this.partner = undefined
    if (road.crossing && !this.crossing) {
      if (!safe(road.crossing, road.to)) {
        a.turn(turn(at, road.to) + .73 * Math.sin(this.patience * 3), 6, h)
        feet.wait('lookout', h)
        this.patience += h
        if (this.patience > 11 && road.from.exits.length > 1) this.choose(r, road.from, road.to)
        return
      }
      this.crossing = true
    }
    const { gait } = a.who
    const act = this.frightened ? 'flee' : this.jog ? 'run' : 'walk'
    const speed = this.frightened ? gait.run : this.jog ? gait.run * .71 :
      Math.max(this.crossing ? 1.95 : .81, gait.walk * this.hurry)
    const left = feet.go(road.to.x, road.to.z, speed, act, h)
    if (left < .35) {
      this.choose(r, road.to, road.from)
      if (!this.frightened && r.chance(this.jog ? .067 : .23) && !onRoad(at.x, at.z)) {
        this.wait = r.range(1.36, 5.42)
        this.pause = this.jog ? 'stretch' : a.fig.prop === 'phone' ? 'text' : r.pick(['lookout', 'stretch', 'scratch', 'peer'])
      }
    } else {
      if (left < this.closest - .24) { this.closest = left; this.progress = 0 }
      else this.progress += h
      if (feet.stuck > 1.22 || this.progress > 3.1) this.back()
    }
  }

  private choose(r: Rng, at: Link['from'], last: Point) {
    const choices = at.exits.length === 1 ? at.exits : at.exits.filter(e => e.to !== last)
    const link = choices[r.int(0, choices.length - 1)]!
    this.link = link
    this.crossing = false
    this.patience = this.progress = 0
    this.closest = Infinity
  }
}
