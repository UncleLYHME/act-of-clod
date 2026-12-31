import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { refreshSave, sitter, storeSave, type Save } from '../core/save.ts'
import { fieldNumber } from '../world/plans.ts'
import { stopwatch, type Route } from '../rules/routes.ts'
import { collect } from '../rules/outings.ts'
import { Inspections, type Stamp } from './inspections.ts'
import { closed, courses, Trial, type Course } from './trial.ts'
import { boardroomAbove, FLIGHT, HALL_END, levelOf } from '../world/interiors.ts'
import { RUN, WELL } from '../world/belfry.ts'
import { attractions, type Landmark } from './places.ts'
import { Directions, type Trail } from './directions.ts'
import { trainRoute, reachedPlatform } from './rail-guide.ts'
import type { CityStop } from './city-stops.ts'
import { Survey, type WalkOut } from './survey.ts'
import { Recovery } from './recovery.ts'
import { onPad } from '../world/layout.ts'
import { pumpFor } from './fuel-stop.ts'
import type { Thing } from '../physics/thing.ts'
import type { Ascent } from '../world/tower.ts'
import type { Building } from '../world/building.ts'
import type { Suite } from '../world/shell.ts'
import type { Town } from '../world/town.ts'
import type { Fling } from './fling.ts'
import type { Walker } from './walker.ts'

export interface Address {
  building: Building
  name: string
  front: THREE.Vector3
  rear: THREE.Vector3
  visited: boolean
  floors: Storey[]
}
export type Destination = Address | Landmark | CityStop
export interface Storey { building: Building; level: number; y: number; rooms: Suite[] }
export type Inside = NonNullable<ReturnType<Building['locate']>> & { building: Building }
export const floorName = (n: number): string => n ? `Floor ${n}` : 'Ground'
export const roomName = (room: Suite): string => room.through ? room.front ? 'Street entrance' : 'Yard exit' : `Room ${room.number}`
export const floorOf = (room: Suite): number => Math.floor(room.number / 100)

/** The office has a boardroom between its lower and upper storeys. */
function floors(town: Town, name: string): Storey[] {
  const result: Storey[] = []
  for (const building of town.buildings) {
    if (building.spec.name !== name) continue
    const all = [...building.shell.rooms.values()].sort((a, b) => a.number - b.number)
    for (let f = 0; f < building.structure.grid.floors; f++) {
      const level = levelOf(building.spec, f)
      result.push({ building, level, y: building.shell.bay(f * building.structure.grid.cols * 2).y0, rooms: all.filter(r => floorOf(r) === level) })
    }
    if (boardroomAbove(building.spec)) result.push({ building, level: 2, y: building.spec.h, rooms: [] })
  }
  return result.sort((a, b) => a.level - b.level)
}

/** A short walk still pays something, even before the whole town has been inspected. */
export function inspectionPay(n: number, total: number): number {
  return n === total ? 5000 : n % 6 === 0 ? 1000 : 250
}

const dist = (a: THREE.Vector3, b: THREE.Vector3): number => Math.hypot(a.x - b.x, a.z - b.z)

/** Field notes for the person who got off the sling. Addresses come from the actual doors. */
export class Guide {
  readonly addresses: Address[] = []
  readonly inspections = new Inspections()
  readonly town: Town
  readonly at = new THREE.Vector3()
  heading = 0
  /** Route thresholds are in whole km/h. Keep the unrounded reading for the dash. */
  kph = 0
  get speed(): number { return Math.round(this.kph) }
  get mph(): boolean { return !!this.save.settings.mph }
  gear = ''
  vehicle: Thing | null = null
  mowing = false
  here: Address | null = null
  inside: Inside | null = null
  roof: Building | null = null
  flight: number | null = null
  tower: Ascent | null = null
  private readonly sights = attractions()
  readonly lookout = this.sights.clock
  readonly places = this.sights.places
  readonly garage = this.sights.garage
  readonly fuel = this.sights.fuel
  readonly customs = this.sights.customs
  readonly recovery = new Recovery()
  canTow = false
  pump?: number
  /** Leave a tow on the map, but don't advertise it at a usable pump. */
  get showTow(): boolean { return this.canTow && !this.pump }

  /** The key, touch button and paused map all send the same truck. */
  requestTow(car = this.recovery.offer): boolean {
    if (!car || this.trial || this.recovery.active || car !== this.recovery.offer) return false
    const yard = this.town.garages.dispatch(car)
    if (!yard) return false
    this.recovery.call(car, yard)
    return true
  }
  private readonly walkingStops = [...this.places, this.fuel, this.customs]
  private readonly roadStops = [...this.walkingStops, this.garage]
  get showGarage(): boolean { return !!this.gear && !this.trial || this.target === this.garage }
  get stops(): readonly Landmark[] { return this.showGarage ? this.roadStops : this.walkingStops }
  target: Destination | null = null
  room: Suite | null = null
  courses: Course[] = []
  trial: Trial | null = null
  private result = ''
  private until = 0
  cue: 'found' | 'stamp' | 'denied' | null = null
  private entrance: THREE.Vector3 | null = null
  private seen?: ReadonlySet<string>
  private recorded = 0
  count = 0
  private readonly save: Save
  private directions?: Directions

  constructor(town: Town, save: Save) {
    this.town = town
    this.save = save
  }

  index(things: readonly Thing[], walkOut: WalkOut): void {
    for (const building of this.town.buildings) {
      if (building.spec.base) continue
      const gates = building.shell.doors.filter(d => d.outside)
      const front = gates[0]?.thing.home.p, rear = gates[1]?.thing.home.p
      if (!front || !rear) continue
      this.addresses.push({ building, name: building.spec.shop?.name ?? building.spec.name, front, rear, visited: false, floors: floors(this.town, building.spec.name) })
    }
    this.addresses.sort((a, b) => fieldNumber(a.building.spec) - fieldNumber(b.building.spec))
    this.directions = new Directions(new Survey(things, walkOut), this.addresses.map((a, i) => {
      const rooms = a.floors[0]!.rooms.filter(r => r.through)
      return { name: a.name, number: i + 1, front: a.front, rear: a.rear,
        open: () => !!a.building.structure.standing && rooms.length === 2 && rooms.every(r => !r.lost) }
    }))
    this.inspections.indexTown(this.addresses)
    this.courses = courses(this.addresses)
    this.refresh()
  }

  pin(address: Destination | null, room: Suite | null = null): void {
    this.directions?.reset()
    this.trial = null
    this.result = ''
    this.target = address
    this.room = room
    this.entrance = null
  }

  start(course: Course): void {
    const first = course.stops[0]
    if (!first || course.stops.some(closed)) return
    this.pin(first.address, first.room)
    this.trial = new Trial(course)
  }

  /** Restore the pin after the town is rebuilt. A race needs a fresh start
   * at its first checkpoint, even if the old course was nearly finished. */
  restart(begin: () => void): { next: string; again: () => void } {
    const { target, room, trial } = this
    return { next: 'Restart free roam', again: () => {
      begin()
      if (trial) this.start(trial.course)
      else this.pin(target, room)
    } }
  }
  best(route: Route): number | undefined { return this.save.times?.[route.id] }
  get progress(): string { return this.trial?.progress ?? this.result }

  private arrive(fling: Fling): void {
    const trial = this.trial
    if (!trial) { this.pin(null); this.cue = 'stamp'; return }
    const next = trial.arrive(fling.time)
    if (next) {
      this.directions?.reset()
      this.target = next.address
      this.room = next.room
      this.entrance = null
      this.cue = 'stamp'
      return
    }
    this.pin(null)
    const { route } = trial.course
    this.refresh()
    const best = this.best(route), improved = !best || trial.elapsed < best
    if (improved) {
      const times = this.save.times ??= {}
      times[route.id] = trial.elapsed
      if (!best) this.pay(fling, route.name, route.fee)
      storeSave(this.save)
    }
    this.result = `${improved ? 'New best' : 'Finished'} · ${stopwatch(trial.elapsed)}`
    this.until = fling.time + 6
    this.cue = 'found'
  }
  private pay(fling: Fling, label: string, amount: number): void {
    const paid = fling.find(label, amount)
    sitter(this.save).cash += paid
    this.save.lifetime += paid
  }

  /** Follow the landing to a room, or back down to the street for the next address. */
  get goalFloor(): number {
    return this.here === this.target && this.room ? floorOf(this.room) : 0
  }

  /** A standing visitor's centre crosses the next floor before their feet do.
   * Match the tread underfoot to the two floors connected by this flight. */
  private staircase(): number | null {
    if (!this.here || this.inside?.area !== 'Stairs') return null
    const { building } = this.inside, w = building.shell.well
    if (!w) return null
    const p = building.local(this.at), along = clamp((-p.z - HALL_END) / w.run) / 2
    const progress = p.x < w.x ? along : 1 - along
    let lower = 0, distance = Infinity
    for (const f of this.here.floors) {
      const above = this.here.floors[f.level + 1]?.y ?? (building.spec.roof === 'bare' ? building.spec.h - .05 : undefined)
      if (above === undefined) continue
      const error = Math.abs(p.y - 1.03 - f.y - (above - f.y) * progress)
      if (error < distance) { lower = f.level; distance = error }
    }
    return lower
  }

  get downTower(): boolean {
    return this.town.tower.bell.knocked || (!!this.target && this.target !== this.lookout)
  }

  get instruction(): string {
    if (!this.target || !this.inside) return ''
    const go = this.goalFloor, delta = this.flight === null ? go - this.inside.level : go > this.flight ? 1 : -1
    const exit = this.streetExit
    const end = this.here === this.target && this.room ? roomName(this.room) :
      exit === undefined ? 'Exit' : exit ? 'Street exit' : 'Yard exit'
    return delta ? `${delta > 0 ? 'Up' : 'Down'} to ${floorName(go)} · ${end}` : end
  }

  get streetExit(): boolean | undefined {
    const via = this.directions?.via
    if (via && this.here && via.shop.front === this.here.front) return via.exit === this.here.front
  }

  refresh(): void {
    refreshSave(this.save)
    this.inspections.recall(this.save)
    this.count = 0
    for (const a of this.addresses) {
      a.visited = this.save.visits.includes(a.building.spec.name)
      if (a.visited) this.count++
    }
  }

  private byCar(a: Destination | null): boolean {
    return !!a && !a.building && (a.symbol === 'wash' || a.symbol === 'ramp' || a.symbol === 'repairs' || a.symbol === 'fuel' || a === this.customs ||
      a === this.sights.post && this.vehicle === this.town.districts.post.van ||
      a === this.sights.ices && this.vehicle === this.town.districts.ices.van ||
      a === this.sights.taxi && this.town.districts.taxi.serves(this.vehicle))
  }

  get driveUp(): boolean { return this.byCar(this.target) }

  /** Directions affect the map and compass only. Arrivals, stamps and
   * the room directory still use the actual distance to the entrance. */
  get trail(): Trail | null {
    return this.target && this.routeTo(this.target)
  }

  /** A map preview uses the same doors and turn-in distances as a pin.
   * Never move the player's route cursor while browsing another stop. */
  routeTo(a: Destination): Trail | null {
    if (!this.directions || !this.gear && (this.inside || this.tower)) return null
    const mode = !this.gear ? 'walk' : this.byCar(a) ? 'drive' : 'park'
    // A driver already in service range needn't drive out to the road
    // grid and back. Keep the pin until the last order is complete.
    if (mode === 'drive') {
      const { post, ices, taxi } = this.town.districts
      const aim = a === this.sights.post && post.atStop ? this.door(a)
        : a === this.sights.ices ? ices.serviceBay?.aim : a === this.sights.taxi ? taxi.serviceBay?.aim : undefined
      if (aim) return { legs: [], aim, metres: 0, park: false }
    }
    const nav = a === this.target ? this.directions : this.directions.preview()
    if (mode === 'walk') {
      const trip = 'platform' in a && a.platform && trainRoute(this, a, nav)
      if (trip) return trip
      // Keep other pins without searching the street below a moving train.
      if (this.town.east.transit.trains.some(t => t.aboard(this.at))) return null
    }
    // Leave enough road to turn a car through a right angle and be
    // facing straight ahead by the time the bonnet reaches the posts.
    const radius = this.vehicle?.spec.axles?.truck ? 4.24 : 3.51
    const turnIn = !a.building && (a.symbol === 'repairs' || a.symbol === 'fuel' || a === this.customs) ? clamp(radius + .073 * this.speed, 4, 6.6) : undefined
    const bay = mode !== 'drive' ? undefined : a === this.sights.ices ? this.town.districts.ices.current
      : a === this.sights.taxi ? this.town.districts.taxi.current : undefined
    return nav.follow(this.at, this.door(a), mode, this.town.harbour.ferry.boat.state === 'home', turnIn, bay)
  }

  get completed(): number { return this.save.outings?.length ?? 0 }
  stamped(a: Landmark): boolean { return a.symbol !== 'repairs' && a.symbol !== 'fuel' && a.symbol !== 'customs' && !!this.save.outings?.includes(a.symbol) }

  /** A shot at goal can land after the shooter has taken a tumble.
   * Check the whole walk, including frames without a standing walker. */
  private outings(fling: Fling): Stamp | null {
    const { marks } = fling
    if (!marks.size || this.seen === marks && this.recorded === marks.size) return null
    this.seen = marks
    this.recorded = marks.size
    refreshSave(this.save)
    const earned = collect(this.save.outings ?? [], marks)
    if (!earned) return null
    this.save.outings = earned.stamps
    const n = this.completed, total = this.places.length
    if (earned.fee) {
      this.pay(fling, n === total ? 'Every place in town' : `Town tour · ${n} places`, earned.fee)
      this.cue = 'found'
    }
    storeSave(this.save)
    return { mark: n === total ? 'All places' : `${n}/${total} places`, fee: earned.fee }
  }

  available(a: Destination): boolean {
    if (a.building) return !!a.building.structure.standing
    if (a === this.lookout) return this.town.tower.standing
    if (a.symbol === 'fuel') return 'pumpIndex' in a && a.pumpIndex !== undefined
      ? !!this.town.stations[a.pumpIndex]?.open : this.town.station.open
    if (a === this.sights.post) return this.town.districts.post.van.state === 'home'
    if (a === this.sights.ices) return this.town.districts.ices.van.state === 'home'
    if (a === this.sights.taxi) return this.town.districts.taxi.available
    if (a.symbol === 'launch') return this.town.districts.boatyard.boat.body.state === 'home'
    if (a.symbol === 'ferry') return this.town.harbour.ferry.boat.state === 'home'
    if (a.symbol === 'wheel') return this.town.wheel.inService
    if (a.symbol === 'duck') return this.town.playground.beam.state === 'home'
    if (a.symbol === 'spin') return this.town.playground.whirl.disc.state === 'home'
    if (a.symbol === 'train') return this.town.railway.run.phase !== 'halted'
    if (a.symbol === 'mower') return !!this.town.gardens.lawn(this.at)
    return true
  }

  door(a: Destination): THREE.Vector3 {
    if (a === this.sights.post) return this.town.districts.post.destinationFor(this.vehicle)
    if (a === this.sights.ices) return this.town.districts.ices.destinationFor(this.vehicle)
    if (a === this.sights.taxi) return this.town.districts.taxi.destinationFor(this.vehicle, this.at) ?? a.front
    if (!a.building && a.symbol === 'mower') return this.town.gardens.lawn(this.at) ?? a.front
    if (!a.building) return a.other && dist(this.at, a.other) < dist(this.at, a.front) ? a.other : a.front
    if (a === this.target && this.room?.through) return this.room.front ? a.front : a.rear
    const difference = dist(this.at, a.front) - dist(this.at, a.rear)
    // Keep a pin on the same door while passing the middle of a shop.
    if (a === this.target && Math.abs(difference) < 1.8 && (this.entrance === a.front || this.entrance === a.rear)) return this.entrance
    return difference <= 0 ? a.front : a.rear
  }
  metres(a: Destination): number {
    return Math.round(dist(this.at, this.door(a)))
  }

  /** Which way this half of the staircase slopes, along the line of sight. */
  slope(yaw: number): number {
    if (this.tower) {
      const { side, depth, deck } = this.tower
      if (deck || Math.abs(side) < WELL || (this.tower.stage === 0 && side > 0)) return 0
      return -Math.sign(side) * Math.cos(yaw) * clamp((RUN + 0.53 - Math.abs(depth)) / 0.64)
    }
    const b = this.inside?.building, w = b?.shell.well
    if (!b || !w) return 0
    const p = b.local(this.at)
    const across = p.x - w.x, depth = -p.z - HALL_END
    if (Math.abs(across) > FLIGHT || depth < -0.9 || depth > w.run + 0.75) return 0
    // The bottom and top landings only have one open flight.
    if (depth < 0 && this.inside && (across > 0 ? !this.inside.level :
      b.spec.roof !== 'bare' && this.inside.level + 1 >= (this.here?.floors.length ?? 0))) return 0
    const lift = Math.min(1, (depth + 0.9) / 0.85, (w.run + 0.75 - depth) / 0.75)
    return -Math.sign(across) * Math.cos(yaw + b.spec.ry) * lift
  }

  /** A stamp is paid and saved on entry, like finding a gnome. Filing later cannot pay it twice. */
  update(fling: Fling, walker: Walker): Stamp | null {
    this.cue = null
    this.recovery.offer = undefined
    const visit = fling.foot ? this.walk(fling, walker) : null
    this.canTow = !!this.town.garages.dispatch(this.recovery.offer)
    const drive = fling.foot?.drive
    const car = drive?.car ?? this.recovery.offer ?? (drive?.nearby?.spec.axles?.parked ? drive.nearby : null)
    this.pump = car && !drive?.busy && !fling.foot?.servicing ? pumpFor(fling.w, car) : undefined
    if (this.pump && this.recovery.offer && !drive?.strandedForFuelOnly(this.recovery.offer)) this.pump = undefined
    return !fling.done && fling.strolling ? this.outings(fling) ?? visit : visit
  }

  private walk(fling: Fling, walker: Walker): Stamp | null {
    this.trial?.tick(fling.time)
    if (this.result && fling.time > this.until) this.result = ''
    // Reaching over the threshold to pull a door shut isn't a return
    // visit. Keep the route, floor plan and stamp book on the same side.
    if (fling.foot?.doorway.drawingShut) return null
    this.at.copy(walker.pos)
    const drive = fling.foot?.drive
    this.kph = Math.hypot(walker.vel.x, walker.vel.z) * 3.6
    const previous = this.vehicle
    this.vehicle = drive?.passenger ? null : drive?.car ?? null
    this.gear = drive?.car && !drive.passenger ? drive.gear : ''
    // Board once to start the round. Honour a different pin, a timed
    // route or a driver who clears the pin to explore independently.
    const { post, ices, taxi } = this.town.districts
    if (this.vehicle && this.vehicle !== previous && !this.target && !this.trial) {
      if (post.current && this.vehicle === post.van) this.pin(this.sights.post)
      if (ices.current && this.vehicle === ices.van) this.pin(this.sights.ices)
      // The passenger in a different cab leaves on the next town step.
      // Don't miss the boarding frame while that fare is being cancelled.
      if (taxi.current && this.vehicle.spec.axles?.meter) this.pin(this.sights.taxi)
    }
    if (!this.trial && !fling.done && fling.foot && !fling.foot.hook.active && !fling.foot.carry && !fling.foot.mowing.busy && !fling.foot.servicing && !fling.foot.doorway.busy &&
        (drive?.car || walker.grounded && !walker.recovering)) this.recovery.offer = drive?.stranded
    this.mowing = !!fling.foot?.mowing.busy
    const wasInside = this.inside
    this.inside = this.roof = null
    for (const building of this.town.buildings) {
      const at = building.locate(this.at)
      if (at) { this.inside = { ...at, building }; break }
      if (!this.vehicle && building.spec.roof === 'bare' && this.at.y > building.spec.h && building.near(this.at.x, this.at.z, 0)) {
        this.roof = building
        break
      }
    }
    if (wasInside && !this.inside) this.directions?.reset()
    this.entrance = this.target ? this.door(this.target) : null
    this.here = this.inside ? this.addresses.find(a => a.building.spec.name === this.inside?.building.spec.name) ?? null : null
    this.flight = this.staircase()
    this.tower = this.inside ? null : this.town.tower.locate(this.at)
    const race = this.trial
    if (this.target && (!this.available(this.target) || this.room?.lost ||
        race?.course.stops.some((s, i) => i >= race.index && closed(s)))) {
      const closedRide = !this.target.building && this.target !== this.lookout
      this.pin(null)
      this.result = race ? 'Route closed · Stop demolished' : closedRide ? 'Out of service' : 'Destination demolished'
      this.until = fling.time + 5
      this.cue = 'denied'
    }
    if (this.target === this.lookout && this.tower?.deck && this.town.tower.bell.knocked) this.arrive(fling)
    if (!fling.foot || fling.done) return null
    if (this.target === this.sights.post && this.vehicle === post.van) {
      if (!post.current) this.arrive(fling)
      return null
    }
    if (this.target === this.sights.ices && this.vehicle === ices.van) {
      if (!ices.current) this.arrive(fling)
      return null
    }
    if (this.target === this.sights.taxi && taxi.serves(this.vehicle)) {
      if (!taxi.current) this.arrive(fling)
      return null
    }
    if (drive?.car) {
      if (drive.passenger) return null
      // Allow a lane beside the parked car, which may still be at its mark.
      if (this.target === this.customs) {
        if (onPad(drive.car.body.translation())) this.arrive(fling)
      } else if (this.target && !this.target.building && this.target.symbol === 'repairs') {
        const p = this.target.front
        if (Math.abs(this.at.x - p.x) < 1.26 && Math.abs(this.at.z - p.z) < 2.4 && this.at.y < 2) this.arrive(fling)
      } else if (this.driveUp && this.target && this.at.distanceTo(this.door(this.target)) < 4.25) this.arrive(fling)
      return null
    }
    if (this.target && !this.target.building && this.target !== this.lookout && walker.grounded &&
      !this.inside && !this.tower && (this.at.distanceTo(this.door(this.target)) < 3.2 ||
        'platform' in this.target && reachedPlatform(this.at, this.target))) this.arrive(fling)
    const a = this.here
    if (!a) return null
    const room = this.inside?.suite
    if (room && !room.lost) this.town.life.lights.startle(room)
    if (a === this.target && (this.room ? room === this.room : this.inside?.level === 0)) this.arrive(fling)
    const ground = this.inside?.level === 0
    if ((!ground || a.visited) && (!room || room.lost || this.inspections.has(room))) return null
    this.refresh()
    let stamp: Stamp | null = null
    if (ground && !a.visited) {
      this.save.visits.push(a.building.spec.name)
      a.visited = true
      const fee = inspectionPay(++this.count, this.addresses.length)
      this.pay(fling, `Inspection, ${a.name}`, fee)
      stamp = { mark: `${this.count}/${this.addresses.length} addresses`, fee }
    }
    if (room && !room.lost && !this.inspections.has(room)) {
      const award = this.inspections.enter(room, this.save)
      if (award) {
        this.pay(fling, award.name, award.fee)
        stamp = award
        this.cue = 'found'
      }
    }
    storeSave(this.save)
    return stamp
  }
}
