import * as THREE from 'three'
import { RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import type { Doors } from '../world/doors.ts'
import { type Bay, type Glassworks, THRESHOLD } from '../world/glassworks.ts'
import { handle } from '../world/handles.ts'
import { GLASSWORKS as SHOP } from '../world/layout.ts'
import { gap, type Point, towards } from './errand.ts'
import { roomToOpen, toStreet, type Waypoint } from './exit.ts'
import { grip } from './grip.ts'
import type { Post } from './post.ts'
import type { Streets } from './streets.ts'

export const APART = 3.7
export interface Pickup { bay: Bay; entry: Bay; pane: Thing; front: Post; back: Post }
interface Journey {
  person: Post
  path: Waypoint[]
  phase: 'street' | 'knob' | 'inside' | 'rack' | 'ready'
  delay: number
  blocked: number
}

const threshold = new RAPIER.Cuboid(.34, 1.15, 1.42)
const upright = { x: 0, y: 0, z: 0, w: 1 }
const target = new THREE.Vector3(), fist = new THREE.Vector3()

/** Check the opening as well as the leaf. A torn-off door may still be
 * lying across the entrance and a player can step in after it opens. */
export function passage(s: Site, bay: Bay): boolean {
  if (!roomToOpen(s, bay.door)) return false
  return !s.physics.world.intersectionWithShape({ x: bay.x, y: 1.45, z: THRESHOLD }, upright, threshold,
    RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, bay.door.state === 'home' ? bay.door.body : undefined,
    c => {
      const owner = s.physics.ownerOf(c)
      return owner?.kind === 'thing' && owner.thing.cover !== 'people'
    })
}

function trip(person: Post, path: Waypoint[], inside: boolean): Journey {
  return { person, path, phase: inside ? 'inside' : 'street', delay: 0, blocked: 0 }
}

function distance(person: Post, path: Point[]): number {
  return path.reduce((total, p, i) => total + gap(path[i - 1] ?? person.actor.at, p), 0)
}

/** An errand ends when two people are standing at the ends of the same
 * unbroken sheet. The shop, its doors and its stock belong to the town. */
export class Collection {
  private readonly site: Site
  private readonly streets: Streets
  private readonly shop: Glassworks
  private readonly doors: Doors
  private readonly crew: readonly [Post, Post]
  private order?: Pickup
  private trips: Journey[] = []
  private retry = 0
  private readonly avoid = new Map<Thing, number>()

  constructor(site: Site, streets: Streets, shop: Glassworks, doors: Doors, crew: readonly [Post, Post]) {
    this.site = site
    this.streets = streets
    this.shop = shop
    this.doors = doors
    this.crew = crew
  }

  reset(): void {
    this.order = undefined
    this.trips = []
    this.avoid.clear()
    this.retry = 0
  }

  private plan(): void {
    const { site, crew: [a, b], shop, streets } = this
    const options = shop.bays.filter(bay => site.time >= (this.avoid.get(bay.door) ?? 0) && passage(site, bay))
    // The closer entrance usually wins. When there is little in it the
    // pair needn't always visit the same rack on every trip.
    const cost = (bay: Bay) => gap(a.actor.at, bay.door.home.p) + gap(b.actor.at, bay.door.home.p) + (bay.next ? 0 : 8)
    if (options[0] && options[1] && cost(options[1]) + site.rng.range(-3, 3) < cost(options[0])) options.reverse()
    for (const entry of options) {
      // If the stocked aisle is blocked, walk in through the empty one.
      const bay = entry.next ? entry : shop.bays.find(b => b.next)
      if (!bay) return
      const door = { x: entry.x + .24, z: THRESHOLD + .555 }
      const to = (p: Post) => shop.inside(p.actor.at) ? [] : toStreet(site, streets, p.actor.at, door, this.avoid)
      const u = to(a), v = to(b)
      if (!u || !v) continue
      // The first arrival takes the far end. After an interruption
      // inside, preserve their order instead of crossing each other.
      const leading = u.length && v.length ? distance(a, u) < distance(b, v)
        : !u.length && (v.length || a.actor.at.z < b.actor.at.z)
      const [back, front] = leading ? [a, b] : [b, a]
      const journey = (p: Post) => {
        const path = p === a ? u : v, inside = !path.length
        if (inside) {
          // Get clear of either rack before crossing between the aisles.
          const { x, z } = p.actor.at
          if (Math.abs(x - SHOP.x) > SHOP.aisle) path.push({ x: SHOP.x + Math.sign(x - SHOP.x) * SHOP.aisle, z })
        } else if (p === front) path.splice(-1, 0, { x: entry.x, z: THRESHOLD + 1.62 })
        return trip(p, path, inside)
      }
      this.trips = [journey(back), journey(front)]
      this.order = { bay, entry, pane: bay.next!, front, back }
      return
    }
    this.retry = 1.8
  }

  step(h: number): Pickup | 'empty' | undefined {
    if (!this.shop.standing || !this.shop.bays.some(b => b.next)) return 'empty'
    if (this.order && this.order.bay.next !== this.order.pane) this.reset()
    if (!this.order && (this.retry -= h) <= 0) this.plan()
    const job = this.order
    if (!job) {
      for (const p of this.crew) p.wait('scratch', h)
      return
    }
    for (const trip of this.trips) {
      this.walk(trip, job, h)
      if (trip.blocked < 2.3) continue
      const crossing = trip.path[0]?.via ?? trip.path[1]?.via
      this.avoid.set(crossing?.door ?? job.entry.door, this.site.time + 5)
      this.trips = []
      this.order = undefined
      this.retry = .28
      this.site.events.shout('Try the other side!', trip.person.actor.at.clone().setY(2.5))
      return
    }
    if (this.trips.every(t => t.phase === 'ready' && Math.cos(t.person.actor.yaw) * (t.person === job.back ? 1 : -1) > .999)) return job
  }

  private push(t: Journey, leaf: Thing, yaw: number, h: number, entry?: Bay): boolean {
    if (leaf.state !== 'home') return true
    const swing = this.doors.swing(leaf)
    this.doors.hold(leaf)
    if (swing && !swing.closing && swing.progress >= .97) return true
    const { actor } = t.person
    actor.turn(yaw, 12, h)
    t.person.wait('stand', h)
    if ((t.delay += h) >= .31 && !swing) {
      const fold = t.path[0]?.via?.face === 1 && !leaf.spec.inward
      if (entry ? passage(this.site, entry) : roomToOpen(this.site, leaf, fold)) this.doors.open(leaf, actor.at)
    }
    t.blocked += h
    return false
  }

  private walk(t: Journey, job: Pickup, h: number): void {
    const { person, path } = t, { actor } = person, { at } = actor
    const { bay, entry, back, pane } = job, { door } = entry
    const first = person === back, z = SHOP.z + (first ? -1 : 1) * APART / 2
    const waiting = () => { actor.turn(Math.PI, 9, h); person.wait('stand', h) }
    if (t.phase === 'knob') {
      if (!this.push(t, door, Math.PI, h, entry)) return
      if (entry !== bay) path.push({ x: entry.x, z })
      t.phase = 'inside'
    }
    if (t.phase === 'inside') {
      if (at.z > THRESHOLD - .65 && Math.abs(at.x - entry.x) < .8) {
        const swing = this.doors.swing(door)
        if (door.state === 'home' && (!swing || swing.closing)) { t.phase = 'knob'; t.delay = 0; path.length = 0; return }
        this.doors.hold(door)
      }
      if (!path.length) path.push({ x: bay.x, z })
    }
    if (t.phase === 'ready') {
      actor.turn(first ? 0 : Math.PI, 12, h)
      person.wait('stand', h)
      return
    }
    const point = path[0]!
    if (point.via && !this.push(t, point.via.door, Math.atan2(point.x - at.x, point.z - at.z), h)) return
    const leader = this.trips[0]!
    const waitingTurn = t.phase === 'street' && path.length === 1 &&
      (leader.phase === 'street' || leader.phase === 'knob' || back.actor.at.z >= THRESHOLD - .6)
    if (!first && (waitingTurn || gap(at, back.actor.at) < .81 && gap(point, back.actor.at) < gap(point, at))) return waiting()
    const speed = t.phase === 'street' ? 1.57 + Math.min(.6, actor.who.gait.walk * .36) : 1.25
    const state = towards(this.site, person, point, h, speed)
    t.blocked = state === 'blocked' ? t.blocked + h : 0
    if (state !== 'there') return
    path.shift()
    t.delay = 0
    if (path.length) return
    if (t.phase === 'street') t.phase = 'knob'
    else if (t.phase === 'inside') {
      if (point.x !== bay.x || point.z !== z) return
      t.phase = 'rack'
      path.push({ x: pane.home.p.x, z })
    } else t.phase = 'ready'
  }

  /** Follow the actual brass handle as the worker pushes the door. */
  hands(): void {
    for (const t of this.trips) {
      const { actor } = t.person, via = t.path[0]?.via
      const door = t.phase === 'knob' ? this.order?.entry.door : via?.door
      if (!actor.up || !door || door.state !== 'home' || t.delay < .11) continue
      const swing = this.doors.swing(door)
      if (swing && (swing.progress > .28 || swing.closing)) continue
      const face = via?.face ?? 1
      handle(door, face, 0, target)
      if (target.distanceToSquared(actor.at) < 1) grip(actor.fig, face === 1 ? -1 : 1, target, fist)
    }
  }
}
