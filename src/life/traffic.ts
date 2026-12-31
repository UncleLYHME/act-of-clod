import * as THREE from 'three'
import { damp, type Rng } from '../core/math.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Thing, ThingSpec } from '../physics/thing.ts'
import type { Figure } from './crowd.ts'
import type { Character } from './looks.ts'
import { MOTORS } from '../world/cars/motors.ts'
import type { Site } from '../world/context.ts'
import { CAR_COLORS, carSpec, vanSpec } from '../world/vehicles.ts'
import { Car } from './car.ts'
import { Fleet } from './fleet.ts'
import type { Lights } from '../world/city/lights.ts'
import { Regional } from './regional.ts'
import { beacons } from '../world/streets/beacons.ts'
import { approach, waitingAt } from '../world/streets/plan.ts'
import { Crossing } from '../world/crossings.ts'
import { CROSS, LOOP, ZEBRA } from '../world/layout.ts'
import { ROAD_IDS, ROADS, type Pose, type Road } from './roads.ts'

/** One trip over the crossing: where along the road it starts and stops, and where it goes in between. */
interface Visit { from: number; to: number; path: Pose[]; tramLine: number | null }
export interface Driver {
  car: Car
  east: boolean
  /** Metres a second they think is reasonable. */
  pace: number
  /** Seconds of waiting before they lean on the horn, and then before they stop caring. */
  patience: number
  waited: number
  /** Seconds before they turn up. */
  due: number
  /** Seconds of backing up left. */
  back: number
  /** Let a pedestrian finish walking round the bonnet, once per stop. */
  pause: number
  /** Seconds spent at the stop line. */
  hold: number
  /** Could go, if it were their turn. */
  ready: Visit | null
}
const NAMES = ['Family hatchback', 'Company car', 'Getaway car, retired', 'Learner driver', 'Hire car, no excess', 'Second car', 'Somebody\'s pride and joy'] as const
const HORN = ['Move!', 'Some of us have jobs!', 'It is a ROAD!', 'Beep, he said.'] as const
/** Most people are only passing through. */
const ROUTES = [...ROAD_IDS, 'east', 'west', 'east', 'west'] as const
const AT = new THREE.Vector3()

/** Cars that go somewhere, stop for things, and get cross about it. */
export class Traffic {
  readonly drivers: Driver[] = []
  readonly fleet = new Fleet()
  readonly regional: Regional
  private readonly west: number
  /** Whoever has the crossing. */
  private readonly on = new Map<Driver, Visit>()
  private readonly site: Site
  private readonly flash: () => void
  private readonly crossings: Crossing[]
  private readonly tram: Thing
  private rng: Rng

  constructor(site: Site, tram: Thing, vehicle: (spec: ThingSpec) => Thing, signals: Lights) {
    this.site = site
    this.tram = tram
    this.flash = beacons(site)
    this.crossings = [new Crossing(site, -LOOP.x), new Crossing(site, LOOP.x)]
    this.fleet.join({ thing: tram, wide: 1.2, long: 5.4 })
    this.rng = site.rng
    const specs = [
      ...[...CAR_COLORS, ...CAR_COLORS].map(c => carSpec([0, 0, 0], 0, c)),
      carSpec([0, 0, 0], 0, 0xe8b23c, true), carSpec([0, 0, 0], 0, 0xe8b23c, true), carSpec([0, 0, 0], 0, 0xf0ead8),
      vanSpec([0, 0, 0], 0, { name: 'Bakery van', color: 0xf0d9b5, band: 0xb8713a, value: 1600 }), vanSpec([0, 0, 0], 0, { name: 'Ice cream van', color: 0xf7e3ea, band: 0x5fc0d0, value: 1900 }), vanSpec([0, 0, 0], 0, { name: 'Removals, careful', color: 0x5f7f3f, band: 0xf0e2c0, value: 1700 }),
    ]
    this.west = specs.length
    // One fleet, with a fixed number of spaces for the east bank.
    // Keep the original driver order, traffic density and tram duties.
    for (const color of [...CAR_COLORS, ...CAR_COLORS, ...CAR_COLORS]) specs.push(carSpec([0, 0, 0], 0, color))
    specs.push(
      vanSpec([0, 0, 0], 0, { name: 'Florist', color: 0x386651, band: 0xffc45a, value: 1650 }),
      vanSpec([0, 0, 0], 0, { name: 'Book delivery', color: 0xe9dfcf, band: 0xa73825, value: 1510 }),
      vanSpec([0, 0, 0], 0, { name: 'Port Excess Electric', color: 0xf8d059, band: 0x384559, value: 1690 }),
    )
    for (const spec of specs) {
      const thing = vehicle({ ...spec, nature: 'moved', offstage: true, at: [0, spec.at[1], -30], onKnock: (t) => site.sound.play('horn', { at: t.body.translation() }) })
      if (!spec.axles?.truck && spec.motor !== MOTORS.taxi) thing.name = NAMES[this.drivers.length % NAMES.length] ?? NAMES[0]
      this.drivers.push({ east: this.drivers.length >= this.west, car: new Car(site, this.fleet, thing, (spec.mass ?? 0) > 400), pace: 8, patience: 5, waited: 0, due: 0, back: 0, pause: 0, hold: 0, ready: null })
    }
    this.regional = new Regional(site, this.drivers.slice(this.west), this.fleet, signals)
  }

  private leaving?: Figure
  private doorway?: THREE.Vector3
  private until = 0

  /** Two people and an open door can be on the tracks even when the
   * car itself is safely in its lane. Renew only during the exchange. */
  crossing(at: THREE.Vector3): void {
    this.doorway = at
    this.until = this.site.time + .18
  }

  passenger(t: Thing, index = 1): boolean { return !!this.site.cabins.occupant(t, index) }

  /** Reverse uses a separate velocity. Check the actual chassis too,
   * including the last step of braking or a turn at a junction. */
  stopped({ car, back }: Driver): boolean {
    const t = car.thing
    if (!car.driving || car.over || car.v !== 0 || back > 0 || t.before.lengthSq() > .001 ||
      !t.body.isKinematic() || t.spec.burning?.() || !this.site.cabins.occupant(t, 0)) return false
    const v = t.body.linvel(), w = t.body.angvel()
    return Math.hypot(v.x, v.y, v.z) < .03 && Math.hypot(w.x, w.y, w.z) < .08
  }

  /** A short, renewable pause. Cancelling, falling over or walking away
   * releases the driver without a second owner for the traffic controls. */
  wait(t: Thing, seconds: number): boolean {
    const d = this.drivers.find(d => d.car.thing === t)
    if (!d || !this.stopped(d)) return false
    d.pause = Math.max(d.pause, seconds)
    return true
  }

  /** Keep the same registered chassis, broken parts, lamps and riders.
   * Only the old driver's route ends. The car can be parked and used again. */
  take(t: Thing, parked: Thing[]): { who: Character; fig: Figure } | null {
    const d = this.drivers.find(d => d.car.thing === t)
    const a = t.spec.axles
    if (!d || !a || !this.stopped(d)) return null
    this.on.delete(d)
    this.regional.forget(d)
    d.ready = d.car.road = null
    d.pause = d.hold = d.waited = d.back = 0
    t.spec.nature = 'loose'
    t.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true)
    t.before.set(0, 0, 0)
    t.body.setLinvel(t.before, true)
    t.body.setAngvel(t.before, true)
    this.site.physics.free(t)
    a.parked = true
    a.signals.approach(0)
    a.input(a.steer, true)
    parked.push(t)
    const who = this.site.cabins.out(t)!
    const fig = this.leaving ??= this.site.crowd.add(who.look)
    fig.look = { ...who.look }
    fig.shown = true
    fig.face.react('drive', 0, 2)
    return { who, fig }
  }

  /** Only rebuilding town returns borrowed cars to the traffic pool. */
  restore(parked: Thing[]): void {
    this.doorway = undefined
    if (this.leaving) this.leaving.shown = false
    for (const { car: { thing: t } } of this.drivers) {
      const a = t.spec.axles!
      if (!a.parked) continue
      a.parked = false
      t.spec.nature = 'moved'
      t.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, false)
      const i = parked.indexOf(t)
      if (i >= 0) parked.splice(i, 1)
    }
  }

  /** `share` of the drivers in town have somewhere to be. */
  cast(r: Rng, share: number, wet: boolean, wild = false): void {
    this.rng = r
    this.most = Math.max(2, Math.round(this.west * share))
    this.on.clear()
    for (const signal of this.crossings) signal.reset()
    for (const c of [...this.drivers.map((d) => d.car), ...this.guests]) if (!c.thing.spec.axles?.parked) c.leave()
    this.guests.length = this.pulled = 0
    this.regional.reset(share, wet, wild)
    for (const d of this.drivers) {
      if (d.east || d.car.thing.spec.axles?.parked) continue
      Object.assign(d, { pace: r.range(6.5, 11.5) * (wet ? 0.8 : 1), patience: r.range(3, 8), waited: 0, back: 0, hold: 0, pause: 0, ready: null, due: r.range(1, 14) } satisfies Partial<Driver>)
      if (this.driving >= this.most || r.chance(0.35)) continue
      const road = r.pick(ROUTES), s = r.range(8, ROADS[road].length - 12), at = ROADS[road].at(s)
      // nobody starts the day on top of somebody else, or on the crossing
      if (!d.car.fits(ROADS[road], s, 2) || this.inside(at)) continue
      d.car.enter(ROADS[road], s, d.pace * 0.7)
      d.due = 0
    }
  }

  /** Get out of the way of somebody with a siren. */
  private pulled = 0
  clear(seconds: number): void {
    this.pulled = seconds
  }

  /** Cars with nowhere left to be, seen off the premises. */
  private readonly guests: Car[] = []
  adopt(c: Car): void {
    if (c.driving) this.guests.push(c)
  }
  /** Whether it would be a bad idea to step out here. */
  coming(x: number, z: number): boolean {
    const t = this.tram.body.translation(), way = this.tram.before.x
    if (this.tram.state === 'home' && Math.abs(way) > 1 && Math.abs(z + 8) < 3 && (x - t.x) * way > 0 && Math.abs(x - t.x) < 18) return true
    return [...this.drivers.map((d) => d.car), ...this.guests].some((c) => {
      if (!c.driving || c.v < 1.2) return false
      const { at } = c, b = c.thing.before, dx = x - at.x, dz = z - at.z
      return Math.hypot(dx, dz) < 5 + c.v * 1.1 && dx * b.x + dz * b.z > 0
    })
  }

  step(h: number): void {
    this.pulled -= h
    this.flash()
    this.regional.step(h, this.most > 0)
    const walker = this.site.events.pedestrian()
    const mark = walker && waitingAt(walker.pos, walker.vel)
    for (let i = this.guests.length - 1; i >= 0; i--) {
      const c = this.guests[i]
      if (!c) continue
      if (c.driving) c.drive(9, h)
      if (c.over) c.leave()
      if (!c.driving) this.guests.splice(i, 1)
    }
    for (const d of this.on.keys()) if (!d.car.driving) this.on.delete(d)
    for (const d of this.drivers) {
      const { car } = d
      if (car.thing.spec.axles?.parked) continue
      if (!car.driving) {
        if (!d.east && car.thing.state === 'gone' && (d.due -= h) < 0) this.arrive(d)
        continue
      }
      if (car.over) {
        car.leave()
        d.due = this.rng.range(0.5, 9)
        continue
      }
      if (car.v > 0 || d.back > 0) d.pause = 0
      // A pedestrian on the stripes already has priority. Reserving a
      // whole boarding window as they pass the bonnet traps the far lane.
      else if (!d.pause && !mark && walker && Math.hypot(walker.pos.x - car.spot.x, walker.pos.z - car.spot.z) < 5.2 &&
        Math.abs(walker.pos.y - car.at.y) < 1 && this.stopped(d)) d.pause = 2.7
      if (d.pause > 0) {
        d.pause = d.pause > h ? d.pause - h : -1
        car.thing.spec.axles?.signals.approach(car.road!.signal(car.s))
        car.thing.spec.axles?.load(0, 0)
        continue
      }
      let want = this.pulled > 0 ? 2.5 : d.pace
      if (d.east && this.regional.drive(d, h, want)) continue
      const limit = mark ? approach(mark, car.spot, car.long) : Infinity
      if (this.held(d, h)) want = 0
      else want = Math.min(want, limit)
      // Waiting for a pedestrian isn't a traffic jam. Never use the
      // impatient overtake or the reversing escape on a crossing.
      if (isFinite(limit)) d.waited = d.back = 0
      const side = this.pulled > 0 ? (Math.abs(car.at.x) < 5 ? 0.28 : 0.6) : 0
      car.swerve = damp(car.swerve, side, 3 * Math.min(1, car.v / 2), h)
      if ((d.back -= h) > 0) {
        car.reverse(h)
        continue
      }
      // pushing past only works on things that can be pushed
      const cross = want > 0 && d.waited > d.patience && (car.ahead === null || car.ahead.body.isDynamic())
      if (d.waited > d.patience + 5 && car.ahead?.cover === 'motor') {
        d.back = this.rng.range(0.8, 1.8)
        d.waited = this.rng.range(-3, 0)
        continue
      }
      car.drive(cross ? 2.4 : want, h, !cross)
      if (cross) {
        d.waited += h
        if (d.waited > d.patience + 2.5) d.waited = 0
      } else if (car.v < 0.5 && want > 0) {
        const was = d.waited
        d.waited += h
        if (was < 1.2 && d.waited >= 1.2 && this.rng.chance(0.75)) this.honk(d)
        if (was < d.patience && d.waited >= d.patience) this.honk(d)
      } else if (car.v > 2) d.waited = 0
    }
    for (const signal of this.crossings) {
      const occupied = signal.waiting && [...this.on.values()].some(v => v.tramLine === signal.x)
      signal.step(h, occupied)
    }
  }
  private honk({ car }: Driver): void {
    AT.set(car.at.x, 1, car.at.z)
    this.site.sound.play('horn', { at: AT })
    if (this.rng.chance(0.3)) this.site.events.shout(this.rng.pick(HORN), AT.clone().setY(2.3))
  }

  /** For the tram, which would rather not stop. `way` is 1 going east. */
  inTheWay(x: number, way: number): boolean {
    if (this.doorway && this.until > this.site.time) {
      const at = this.doorway, ahead = (at.x - x) * way
      if (Math.abs(at.z + 8) < 2 && ahead > 0 && ahead < 10.4) return true
    }
    const me = { thing: this.tram, wide: 1.2, long: 5.4 }
    return [0.2, 1, 3, 5].some((d) => this.fleet.clashes(me, x + way * d, -8, Math.PI / 2))
  }

  /** Zebras included: stopping on one of those is how you get talked about. */
  private inside({ x, z }: { x: number; z: number }): boolean {
    if (Math.abs(x) < 10.4) return z > -16.4 && z < 1.2
    // Road distances measure the centre. Leave a van's nose, plus a
    // little space for a pedestrian stepping off the kerb.
    return Math.abs(Math.abs(x) - LOOP.x) < 10.4 && Math.abs(z - CROSS) < ZEBRA + 2.5
  }
  /** Waits its turn at the crossing. Anybody whose way does not meet anybody else's can go at the same time. */
  private held(d: Driver, h: number): boolean {
    const { car } = d, { road } = car
    if (!road) return false
    if (this.inside(car.spot)) {
      const here = this.visits(road).find((v) => v.to > car.s - 0.3)
      if (here) this.on.set(d, here)
      d.hold = 0
      d.ready = null
      return false
    }
    const granted = this.on.get(d)
    this.on.delete(d)
    // The visit begins .4 m before the first inside sample. Keep the
    // reservation for that entire lead-in, even at a crawl.
    const next = this.visits(road).find((v) => v.from > car.s - .41)
    if (!next || next.from - car.s > (car.v * car.v) / 22 + 0.6) {
      d.hold = 0
      d.ready = null
      return false
    }
    d.hold += h
    const p = road.at(next.to + 1.5)
    // no use to anybody else while there is a tram in the way, or no room on the far side
    const tram = next.tramLine !== null && this.tram.state === 'home' && Math.abs(this.tram.body.translation().x - next.tramLine) < 16
    // Let a driver already authorised into the junction finish the
    // turn. The walk signal waits for the last such vehicle to leave.
    const crossing = next !== granted && this.crossings.some(c => c.x === next.tramLine && c.waiting)
    d.ready = tram || crossing || this.fleet.clash(car, p.x, p.z, p.yaw, 0.3) ? null : next
    if (!d.ready) return true
    if ([...this.on.values()].some((v) => this.meet(v, next))) return true
    // whoever has waited longest
    if (this.drivers.some((o) => o !== d && o.car.driving && o.ready && o.hold > d.hold && this.meet(o.ready, next))) return true
    this.on.set(d, next)
    return false
  }
  private readonly met = new Map<Visit, Map<Visit, boolean>>()
  /** Whether two ways over the crossing get in each other's way. Following somebody in does not count. */
  private meet(a: Visit, b: Visit): boolean {
    const had = this.met.get(a)?.get(b)
    if (had !== undefined) return had
    const p = a.path[0], q = b.path[0]
    const yes = a !== b && !!p && !!q && Math.hypot(p.x - q.x, p.z - q.z) > 1.5 && a.path.some((u) => b.path.some((v) => Math.hypot(u.x - v.x, u.z - v.z) < 2.7))
    for (const [x, y] of [[a, b], [b, a]] as const) this.met.set(x, (this.met.get(x) ?? new Map<Visit, boolean>()).set(y, yes))
    return yes
  }
  private readonly known = new Map<Road, Visit[]>()
  /** A long road can meet the crossing more than once. */
  private visits(road: Road): Visit[] {
    const had = this.known.get(road)
    if (had) return had
    const out: Visit[] = []
    let path: Visit['path'] = [], from: number | null = null
    for (let s = 0; s < road.length; s += 0.3) {
      const at = road.at(s), now = this.inside(at)
      if (now && from === null) [from, path] = [s - 0.4, []]
      if (now) path.push(at)
      if (!now && from !== null) {
        const turn = path.find(p => Math.abs(Math.cos(p.yaw)) > .3)
        const tramLine = !turn ? null : Math.abs(turn.x) < 11 ? 0 : Math.sign(turn.x) * LOOP.x
        out.push({ from, to: s, path, tramLine })
        from = null
      }
    }
    this.known.set(road, out)
    return out
  }

  /** How many may be out at once. */
  private most = 99
  private get driving(): number {
    return this.drivers.filter((d) => !d.east && d.car.driving).length
  }
  private arrive(d: Driver): void {
    if (this.driving >= this.most) {
      d.due = this.rng.range(3, 9)
      return
    }
    const id = this.rng.pick(ROUTES), road = ROADS[id]
    if (!d.car.fits(road, 0, 4)) {
      d.due = 1.5
      return
    }
    d.waited = d.hold = d.pause = 0
    d.car.enter(road, 0, d.pace)
  }
}
