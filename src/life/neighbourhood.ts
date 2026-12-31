import { Quaternion, Vector3 } from 'three'
import { makeRng } from '../core/math.ts'
import { RAPIER, WALKABLE } from '../physics/physics.ts'
import type { TimeId, WeatherId } from '../rules/conditions.ts'
import type { Site } from '../world/context.ts'
import { kerb } from '../world/city/avenues.ts'
import type { Point } from '../world/city/blocks.ts'
import { posts, open, type Post } from '../world/city/neighbours.ts'
import { walks, type Link } from '../world/city/pavements.ts'
import { FEET, type Actor } from './actor.ts'
import { Neighbour, type CrossingFree } from './neighbour.ts'
import { groundAt } from './pavement.ts'
import { rhythm } from './rhythm.ts'

const waist = new RAPIER.Capsule(.43, .352), upright = new Quaternion(), at = new Vector3()
const distance = (a: Point, p: Point) => (a.x - p.x) ** 2 + (a.z - p.z) ** 2
const SPACES = 26, STREETS = 40
interface Role { post: Post; seed: number }

/** The visible neighbourhood fits in a fixed cast. Only open buildings
 * and a few blocks of pavements around the player need actual bodies.
 * A job has a stable face and a single worker even after a round trip. */
export class Neighbourhood {
  readonly people: Neighbour[] = []
  private site: Site
  private jobs: Role[] = []
  private booked = new Set<Post>()
  private rng = makeRng(226)
  private centre = new Vector3()
  private vacant: Neighbour[] = []
  private near: Link[] = []
  private roll = -1
  private active = false
  private age = 0
  private nextChat = 0
  private wet = false
  private cold = false
  private day = rhythm('day', 'clear')
  safe: CrossingFree = () => true
  /** The same recovery check as a person thrown or set down by hand. */
  fallen: (a: Actor) => void = () => {}
  private retired: (a: Actor) => void

  constructor(s: Site, retired: (a: Actor) => void) {
    this.site = s
    this.retired = retired
    for (let i = 0; i < SPACES + STREETS; i++) this.people.push(new Neighbour(s, this.rng))
  }

  reset(time: TimeId, weather: WeatherId, wild: boolean) {
    this.day = rhythm(time, weather)
    this.wet = weather === 'storm' || weather === 'rain'
    this.cold = weather === 'snow'
    this.rng = makeRng(wild ? Math.floor(Math.random() * 2 ** 31) : 327)
    this.age = this.nextChat = 0
    this.active = false
    this.roll = -1
    this.booked.clear()
    this.jobs.length = 0
    for (const p of this.people) this.release(p)
    for (const post of posts) {
      if (!open(post, time, this.day.stalls)) continue
      if (post.hours === 'home' && !this.rng.chance(this.day.home.flats * .72)) continue
      this.jobs.push({ post, seed: this.rng.int(1, 2147483647) })
    }
  }

  scare(p: Vector3, radius: number) {
    for (const n of this.people) n.scare(p, radius, this.rng)
  }

  putDown(a: Actor) {
    return this.people.find(p => p.actor === a)?.released()
  }

  /** No spawning on a player, a moving car or a piece of furniture that
   * has landed in an otherwise safe place. Newly placed kinematic bodies
   * are not in Rapier's query pipeline until the next step. */
  clear(p: Point, apart: number) {
    at.set(p.x, groundAt(p.x, p.z) + FEET + .012, p.z)
    if (this.centre.distanceToSquared(at) < apart * apart) return false
    for (const a of this.people) if (a.actor.shown && a.actor.at.distanceToSquared(at) < 1.44) return false
    return !this.site.physics.world.intersectionWithShape(at, upright, waist, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE)
  }

  private release(n: Neighbour) {
    if (n.post) this.booked.delete(n.post)
    n.post = undefined
    n.link = undefined
    this.retired(n.actor)
    n.actor.leave()
  }

  private fill(p: Vector3, cut: boolean) {
    const { people, site, rng: r, vacant, near, centre, booked, day } = this
    centre.copy(p)
    this.roll = .41
    vacant.length = 0
    let out = 0
    const share = day.out + (day.later - day.out) * Math.min(1, this.age / 110)
    // One pavement on each side of the river crossings carries a
    // fraction of the footfall on a whole block of intersecting streets.
    const capacity = p.x < 200 ? 8 : STREETS
    const count = Math.max(3, Math.round(capacity * share))
    const hires: Neighbour[] = []
    for (const [i, n] of people.entries()) {
      const a = n.actor
      if (a.held) { if (!n.post) out++; continue }
      if (a.shown) {
        const position = a.up ? a.at : a.fig.p
        const d = distance(position, p)
        const away = d > (n.post ? 61 : 77) ** 2
        const offSite = !n.post || distance(n.post.stops[0]!, p) > 52 ** 2
        if (away && offSite && (a.up || !a.thing.moving && a.down > 6) && (cut || d > 136 ** 2 || !site.crowd.sees(position)))
          this.release(n)
      } else if (n.post || n.link) this.release(n)
      if (!a.shown) (i < SPACES ? hires : vacant).push(n)
      else if (i >= SPACES) out++
    }
    if (p.x < 30) return
    if (hires.length) {
      const roles = this.jobs.filter(({ post }) => !booked.has(post) && distance(post.stops[0]!, p) < 49 ** 2)
      roles.sort((a, b) => distance(a.post.stops[0]!, p) - distance(b.post.stops[0]!, p))
      for (const { post, seed } of roles) {
        if (!hires.length) break
        const stop = post.stops[0]!
        if (!this.clear(stop, 1.45)) continue
        if (!cut && distance(p, stop) < 32 ** 2 && site.crowd.sees(at)) continue
        const n = hires.pop()!
        n.work(post, makeRng(seed))
        this.watch(n.actor)
        booked.add(post)
      }
    }
    if (!vacant.length || out >= count) return
    near.length = 0
    for (const link of walks.stretches) {
      const { from, to } = link
      if (Math.abs((from.x + to.x) * .5 - p.x) > 76 + link.length / 2 ||
          Math.abs((from.z + to.z) * .5 - p.z) > 76 + link.length / 2) continue
      near.push(link)
    }
    if (!near.length) return
    for (let i = 0; i < Math.min(240, near.length * 4) && vacant.length && out < count; i++) {
      const road = near[r.int(0, near.length - 1)]!, { from, to } = road
      const t = r.range(.12, .88)
      const spot = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t }
      const d = distance(spot, p)
      if (d > 72 ** 2 || (!cut && d < 24 ** 2) || kerb(spot.x, spot.z) < .8) continue
      if (!this.clear(spot, 3.6) || !cut && d < 56 ** 2 && site.crowd.sees(at)) continue
      const spacing = spot.x < 227 ? 17 : 5.1
      if (people.some(n => n.actor.shown && !n.post && n.actor.at.distanceToSquared(at) < spacing ** 2)) continue
      const chosen = r.chance(.5) ? road : to.exits.find(e => e.to === from)!
      const n = vacant.pop()!
      n.walk(r, spot, chosen, this.wet, this.cold, r.chance(day.joggers), day.hurry)
      this.watch(n.actor)
      out++
    }
  }

  private watch(a: Actor) {
    a.onHit = () => this.scare(a.at, 8)
  }

  step(h: number) {
    const visitor = this.site.events.pedestrian()
    const p = visitor?.pos ?? this.site.events.claimant() ?? this.site.eye
    this.age += h
    const cut = this.roll < 0 || distance(this.centre, p) > 37 ** 2
    if (cut || (this.roll -= h) <= 0) {
      this.fill(p, cut)
      this.active = this.people.some(n => n.actor.shown)
    }
    if (!this.active) return
    this.nextChat -= h
    const meet = this.nextChat <= 0
    if (meet) this.nextChat = .82
    for (const n of this.people) {
      const { actor: a } = n
      if (!a.shown || a.held) continue
      if (!a.up) { this.fallen(a); continue }
      if (a.at.distanceToSquared(p) > 88 ** 2) continue
      if (meet && n.isFree() && this.rng.chance(.48)) {
        for (const b of this.people) {
          if (n === b || distance(b.actor.at, a.at) >= 2.1 ** 2 || !b.isFree()) continue
          n.greet(b, this.rng.range(2.6, 6.3))
          break
        }
      }
      n.step(h, visitor, this.safe, this.rng)
    }
  }
}
