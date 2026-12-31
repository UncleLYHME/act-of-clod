import { Quaternion, Vector3 } from 'three'
import { makeRng } from '../core/math.ts'
import { RAPIER } from '../physics/physics.ts'
import { AVENUE } from '../world/city/avenues.ts'
import type { Point } from '../world/city/blocks.ts'
import { lanes, type Junction, type Lane } from '../world/city/lanes.ts'
import type { Lights } from '../world/city/lights.ts'
import { AMBER, RED, stopLine, width } from '../world/city/signals.ts'
import type { Site } from '../world/context.ts'
import type { Collider } from '@dimforge/rapier3d-compat'
import { movable, type Car } from './car.ts'
import type { Pose } from './roads.ts'
import type { Fleet } from './fleet.ts'
import type { Driver } from './traffic.ts'
import { bend, onward, OVERLAP } from './turns.ts'

interface Trip {
  into: Lane
  out: Lane
  /** Distances along the road, measured at the centre of this car. */
  stop: number
  leave: number
  allowed: boolean
  clear: boolean
}
const spot = new Vector3(), turn = new Quaternion(), up = new Vector3(0, 1, 0)
const hatch = new RAPIER.Cuboid(.98, .76, 1.89), van = new RAPIER.Cuboid(1.06, 1.19, 2.11)
const through = new RAPIER.Cuboid(1.01, .95, 3.98)
const obstacles = RAPIER.QueryFilterFlags.EXCLUDE_FIXED | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
const gap = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2

/** City cars join the same fleet as the west bank and can be
 * borrowed, parked, towed, tipped over or followed as far as you like.
 * Only a few blocks around the player need the weight of real traffic. */
export class Regional {
  readonly lights: Lights
  private readonly s: Site
  private readonly drivers: Driver[]
  private readonly fleet: Fleet
  private readonly trips = new Map<Driver, Trip>()
  private readonly centre = new Vector3()
  private rng = makeRng(73)
  private target = 0
  private next = -1

  constructor(s: Site, drivers: Driver[], fleet: Fleet, lights: Lights) {
    this.s = s
    this.fleet = fleet
    this.drivers = drivers
    this.lights = lights
  }

  reset(share: number, wet: boolean, wild: boolean) {
    this.trips.clear()
    this.lights.reset()
    this.rng = makeRng(wild ? Math.floor(Math.random() * 2 ** 31) : 73)
    this.target = Math.round(share * this.drivers.length)
    this.next = -1
    for (const d of this.drivers) {
      d.pace = this.rng.range(7.4, 10.5) * (wet ? .8 : 1)
      d.patience = this.rng.range(3.1, 7.4)
      d.waited = d.hold = d.pause = d.back = 0
    }
  }

  forget(d: Driver) { this.trips.delete(d) }

  /** Only a vehicle already committed to the junction can delay Walk.
   * Opposite queues can go together when both are going straight on. */
  private occupied = (p: Junction, trip?: Trip) => {
    for (const other of this.trips.values()) {
      if (other.into.to !== p || !other.allowed || other.clear || other === trip) continue
      if (trip && trip.into.from === other.out.to && other.into.from === trip.out.to &&
        other.into.dx === other.out.dx && other.into.dz === other.out.dz) continue
      return true
    }
    return false
  }

  /** Fleet reservations include this tick's moves. The physical
   * footprint also catches overturned cars, fallen poles and walkers. */
  private open(car: Car, p: Pose, pad: number, clearing = false) {
    if (this.fleet.clash(car, p.x, p.z, p.yaw, pad, clearing ? 'drive' : 'spawn')) return false
    const shape = car.thing.spec.axles?.truck ? van : hatch
    return !this.s.physics.world.intersectionWithShape(spot.set(p.x, shape.halfExtents.y + .045, p.z),
      turn.setFromAxisAngle(up, p.yaw), shape, obstacles, undefined, undefined, car.thing.body,
      clearing ? this.handsOff : undefined)
  }

  private handsOff = (c: Collider) => {
    const o = this.s.physics.ownerOf(c)
    if (o?.kind !== 'thing' || !movable(o.thing) || o.thing === this.s.physics.held()) return true
    // Debris already moving at more than the gentle pushing speed
    // gets to clear the way on its own.
    const v = o.thing.body.linvel()
    return v.x * v.x + v.y * v.y + v.z * v.z > 2.4 ** 2
  }

  /** Look beyond the obstruction too. The driver's normal rays end
   * at the back of the wreck, hiding anyone on its far side. */
  private safeToPush(car: Car) {
    const { x, z, yaw } = car.spot
    spot.set(x + 5.5 * Math.sin(yaw), 1, z + 5.5 * Math.cos(yaw))
    return !this.s.physics.world.intersectionWithShape(spot, turn.setFromAxisAngle(up, yaw),
      through, obstacles, undefined, undefined, car.thing.body, this.handsOff)
  }

  private start(d: Driver, into: Lane, spawn: boolean) {
    const { car } = d
    const out = onward(into, this.rng), road = bend(into, out)
    const stop = into.length / 2 - stopLine(into) - car.long - .32
    if (spawn) {
      if (!this.open(car, road.at(0), 2.4)) return
      const limit = this.lights.color(into.to, !!into.dx)
      const v = limit === RED ? 0 : Math.min(d.pace * .81, Math.sqrt(12 * stop))
      car.enter(road, 0, v)
      d.pause = d.waited = d.hold = 0
    } else {
      d.hold = 0
      // The final three metres are shared. Preserve the distance
      // already driven this tick so no velocity or seat pose jumps.
      car.s -= car.road!.length - OVERLAP
      car.road = road
    }
    const clearance = into.to.school ? 1.84 : width(into.to, !!out.dx) + 2.56
    const leave = road.length - OVERLAP - out.length / 2 + car.long + clearance
    this.trips.set(d, { into, out, stop, leave, allowed: false, clear: false })
  }

  /** Distribute new arrivals without ever moving a broken car, an
   * occupied door or a driver who stopped for a player to get in. */
  private fill(p: Vector3, cut: boolean) {
    const { s, rng } = this
    this.centre.copy(p)
    this.next = .5
    for (const d of this.trips.keys()) {
      const { car } = d
      if (d.pause > 0 || car.thing.spec.axles?.boarding || gap(car.spot, p) < 117 ** 2) continue
      spot.set(car.spot.x, .8, car.spot.z)
      if (!cut && gap(car.spot, p) < 172 ** 2 && (s.crowd.sees(spot) || s.crowd.inMirror(spot))) continue
      car.leave()
      this.forget(d)
    }
    if (p.x < 133 || p.x > 1180 || p.z < -392 || p.z > 371 || this.trips.size >= this.target) return
    const open = this.drivers.filter(d => !d.car.thing.spec.axles?.parked && d.car.thing.state === 'gone')
    if (!open.length) return
    const near: Lane[] = []
    for (const e of lanes) {
      const x = (e.from.x + e.to.x) / 2, z = (e.from.z + e.to.z) / 2
      const dist = gap(spot.set(x, .8, z), p)
      if (dist < (cut ? 10 : 39) ** 2 || dist > (cut ? 80 : 97) ** 2) continue
      if (!cut && (s.crowd.sees(spot) || s.crowd.inMirror(spot))) continue
      if (dist > 46 ** 2 && e.dx * (x - p.x) + e.dz * (z - p.z) > 0) continue
      near.push(e)
      if (e.half === AVENUE || e.to.school) near.push(e)
    }
    while (near.length && open.length && this.trips.size < this.target) {
      const i = rng.int(0, near.length - 1), e = near[i]!
      near[i] = near[near.length - 1]!
      near.pop()
      const d = open[open.length - 1]!
      this.start(d, e, true)
      if (d.car.driving) open.pop()
    }
  }

  step(h: number, enabled: boolean) {
    const { events, eye } = this.s
    const walker = events.pedestrian(), driver = walker ? undefined : events.claimant() ?? undefined
    const centre = walker?.pos ?? driver ?? eye
    for (const d of this.trips.keys()) if (!d.car.driving || d.car.thing.spec.axles?.parked) this.forget(d)
    this.lights.step(h, this.occupied, walker && walker.pos.y < 2 ? walker.pos : undefined,
      driver && driver.y < 2.6 ? driver : undefined)
    const cut = this.next < 0 || gap(centre, this.centre) > 38 ** 2
    if (enabled && (cut || (this.next -= h) <= 0)) this.fill(centre, cut)
  }

  drive(d: Driver, h: number, pace: number) {
    const trip = this.trips.get(d)
    if (!trip) return false
    const { into, out, stop } = trip, j = into.to
    const { car } = d, road = car.road!
    const left = stop - car.s
    const control = this.lights.controls.get(j)
    const signal = this.lights.color(j, !!into.dx)
    const green = signal !== RED && signal !== AMBER && !control?.school?.waiting
    // Count only time with permission to go. Do not spend a red light
    // building up the urge to shove a car into a pedestrian crossing.
    if (car.v > 2) d.waited = 0
    else if (car.v < .5 && (left < 0 || green && !this.occupied(j, trip))) d.waited += h
    const clearing = d.waited > d.patience && (left < 0 || green)
    // A short-tempered follower cannot claim the junction from behind
    // a queue. Only reach past a blocker that can actually be moved.
    const pushing = clearing && car.gap < 1.7 && car.ahead && movable(car.ahead) && this.safeToPush(car)
    let speed = into.half === AVENUE ? pace : Math.min(pace, 8.8)
    // A green lamp can be lost while held behind a queue. Give up
    // the reservation if we can still stop short of the crossing.
    if (trip.allowed && left >= 0 && (car.v < .2 || left > car.v * car.v / 20 + .1)) trip.allowed = false
    if (!trip.allowed && left < Math.max(pushing ? 8 : 1.6, car.v * car.v / 14 + 1.2)) {
      const dark = control?.dark && !control.school
      const blocked = signal === RED || signal === AMBER && (car.v < .2 || left > car.v * car.v / 21) ||
        dark && Math.max(d.hold, d.waited) < .8 || this.occupied(j, trip)
      if (!blocked) trip.allowed = this.open(car, road.at(trip.leave), .39, clearing)
      if (!trip.allowed) speed = Math.min(speed, Math.sqrt(14 * Math.max(0, left - .05)))
    }
    if (car.s >= trip.leave) trip.clear = true
    if (left <= .24 && !car.v) d.hold += h
    // A driver already across the line must finish clearing the road.
    // A new push within a car length of it needs a free junction.
    const push = pushing && (left >= 8 || trip.allowed)
    car.drive(push ? Math.min(speed, 1.9) : speed, h, push ? 'nudge' : true)
    if (car.s >= road.length - OVERLAP) this.start(d, out, false)
    return true
  }
}
