import * as THREE from 'three'
import type { Collider } from '@dimforge/rapier3d-compat'
import { atOnce } from '../core/breathe.ts'
import { makeRng, type Rng } from '../core/math.ts'
import type { Thing, ThingSpec } from '../physics/thing.ts'
import type { TimeId, WeatherId } from '../rules/conditions.ts'
import type { Building } from '../world/building.ts'
import type { Site } from '../world/context.ts'
import type { Doors } from '../world/doors.ts'
import type { Glassworks } from '../world/glassworks.ts'
import type { FireAlarm } from '../world/fire-alarm.ts'
import { Crowd } from './crowd.ts'
import type { Actor } from './actor.ts'
import { CarrySpace } from './carry-space.ts'
import { company, type Company } from './greeting.ts'
import { Appliances } from './appliances.ts'
import { Displays } from './displays.ts'
import { Bees } from './bees.ts'
import { Fish } from './fish.ts'
import { Glaziers } from './glaziers.ts'
import { Neighbourhood } from './neighbourhood.ts'
import { Notices } from './notices.ts'
import { Hoist } from './hoist.ts'
import { Regulars } from './regulars.ts'
import { LookingGlass } from './looking-glass.ts'
import { likely, rhythm } from './rhythm.ts'
import { Director } from './happenings/director.ts'
import { Stage } from './happenings/stage.ts'
import { Residents } from './residents.ts'
import { Streets } from './streets.ts'
import { Switchboard } from './switchboard.ts'
import type { Lights } from '../world/city/lights.ts'
import { Traffic } from './traffic.ts'

/** Everybody in town, and whatever they are up to. Dealt again on every reset, so it is never the same place twice. */
export class Life {
  residents!: Residents
  lights!: Switchboard
  streets!: Streets
  traffic!: Traffic
  east!: Neighbourhood
  director!: Director
  hoist!: Hoist
  glaziers!: Glaziers
  regulars!: Regulars
  glass!: LookingGlass
  notices!: Notices
  /** Off for tests that need the same town every time. */
  wild = true
  private readonly indoors: Crowd
  private appliances!: Appliances
  private displays!: Displays
  private alarms: FireAlarm[] = []
  private readonly visitors = new Map<Actor, { floor?: Collider; rest: number }>()
  private passenger?: Actor
  private bees!: Bees
  private fish!: Fish
  private readonly site: Site
  private time: TimeId = 'day'
  private weather: WeatherId = 'clear'

  private readonly signals: Lights

  constructor(site: Site, signals: Lights) {
    this.signals = signals
    this.site = site
    this.indoors = new Crowd(site.scene, 620, { shadow: false, far: 75, reflectClothes: true })
  }
  /** Nobody lives here until this is done. */
  *moveIn(buildings: readonly Building[], tram: Thing, vehicle: (spec: ThingSpec) => Thing, shop: Glassworks, doors: Doors): Generator<void> {
    const { site } = this, suites = buildings.flatMap((b) => [...b.shell.rooms.values()])
    this.streets = new Streets(site, 46, buildings, shop)
    this.traffic = new Traffic(site, tram, vehicle, this.signals)
    this.east = new Neighbourhood(site, a => this.visitors.delete(a))
    this.east.safe = at => this.traffic.regional.lights.permission(at) && !this.traffic.coming(at.x, at.z)
    this.east.fallen = a => { if (!this.visitors.has(a)) this.visitors.set(a, { rest: 2.6 }) }
    this.streets.coming = (x, z) => this.traffic.coming(x, z)
    yield
    this.lights = new Switchboard(site, suites)
    this.appliances = new Appliances(site, buildings)
    this.displays = new Displays(site, suites)
    this.alarms = buildings.flatMap(b => b.shell.alarms)
    this.glass = new LookingGlass(site, suites, this.indoors)
    this.bees = new Bees(site, suites)
    this.fish = new Fish(site, suites)
    this.residents = new Residents(site, this.indoors, suites, this.lights, 620)
    yield
    this.hoist = new Hoist(site, this.streets)
    this.glaziers = new Glaziers(site, this.streets, this.traffic.fleet, shop, doors)
    this.regulars = new Regulars(site)
    this.notices = new Notices(site)
    const homes = buildings.flatMap((building) => [...building.shell.rooms].map(([cell, suite]) => ({ suite, building, cell })))
    this.director = new Director(new Stage({ site, streets: this.streets, traffic: this.traffic, residents: this.residents, lights: this.lights, homes, size: 16 }))
  }

  private get rng(): Rng {
    return makeRng(this.wild ? Math.floor(Math.random() * 2 ** 31) : 5)
  }

  get wipers(): number {
    return this.lights.calm ? 0 : this.weather === 'storm' ? 1.38 : this.weather === 'rain' ? 0.9 : this.weather === 'snow' ? 0.61 : 0
  }

  /** What sort of evening it is decides who is in. */
  *setting(time: TimeId, weather: WeatherId): Generator<void> {
    if (time === this.time && weather === this.weather) return
    this.time = time
    this.weather = weather
    yield* this.deal()
  }

  /** Before each physics step. */
  step(h: number, entrance?: Thing): void {
    if (this.visitors.size) this.visit(h)
    for (const alarm of this.alarms) alarm.step(h, this.residents)
    if (!this.passenger?.held) this.passenger = undefined
    this.streets.step(h, entrance, this.glaziers.exiting, this.passenger?.at)
    this.traffic.step(h)
    this.east.step(h)
    this.director.step(h)
    this.hoist.step(h)
    this.glaziers.step(h)
    this.regulars.step(h)
    this.notices.step(h, this.wild)
  }

  scare(at: THREE.Vector3, radius: number): void {
    this.residents.scare(at, radius)
    this.streets.scare(at, radius)
    this.east.scare(at, radius)
    this.hoist.scare(at, radius)
    this.regulars.scare(at, radius)
    this.site.trees.scare(at, radius * 0.5)
  }

  company(pos: THREE.Vector3, yaw: number): Company {
    return company(this.site.physics, pos, yaw, this.streets.people, this.residents.people, this.site.extras, this.east.people)
  }

  lift(actor: Actor): void {
    this.passenger = actor
    actor.lift()
  }

  dropped(actor: Actor): void {
    this.streets.putDown(actor)
    this.visitors.set(actor, { rest: 2.6 })
  }

  private visit(h: number): void {
    for (const [a, stay] of this.visitors) {
      if (a.held) continue
      if (!a.shown) { this.visitors.delete(a); continue }
      const { floor } = stay
      if (a.up) {
        if (floor?.isValid() && floor.isEnabled() && floor.parent()?.isEnabled()) continue
        a.thing.loosen()
      }
      if ((stay.rest -= h) > 0) continue
      stay.rest = .35
      const v = a.thing.body.linvel()
      if (Math.hypot(v.x, v.y, v.z) > .6) continue
      const at = new THREE.Vector3()
      const ground = new CarrySpace(this.site.physics, a).floor(null, at)
      if (!ground) continue
      a.standAt(at)
      this.putDown(a, ground)
    }
  }

  putDown(actor: Actor, floor: Collider): void {
    // Off their route, they depend on the new floor even if the
    // apartment they came from collapses across town.
    const visiting = this.streets.putDown(actor) ?? this.east.putDown(actor) ?? this.residents.putDown(actor)
    if (visiting) this.visitors.set(actor, { floor, rest: 2.6 })
    else this.visitors.delete(actor)
  }

  /** Metres from which people indoors are worth drawing. */
  see(far: number): void {
    this.indoors.far = Math.min(75, far)
  }
  /** And from which they can do without their noses. */
  set fine(metres: number) {
    this.indoors.fine = metres
  }

  get foreground(): boolean { return this.indoors.inFront || this.site.crowd.inFront }

  /** Once a frame, in game time. */
  draw(dt: number, camera: THREE.PerspectiveCamera, action?: THREE.Vector3, swing = false): void {
    this.indoors.frame(action, dt, swing)
    this.site.crowd.frame(action, dt, swing)
    this.lights.update(dt, camera.position)
    this.appliances.draw(dt, camera.position, this.lights, this.time, this.weather)
    this.bees.draw(dt, camera.position, this.lights)
    this.fish.draw(dt, camera.position, this.lights)
    this.displays.draw(dt, camera.position, this.lights.calm)
    this.glass.aim(camera, this.lights)
    this.residents.update(dt, camera)
    this.indoors.draw(camera)
    this.streets.eye.copy(camera.position)
    this.streets.animate(dt)
    this.site.trees.draw(dt)
    this.director.stage.eye.copy(camera.position)
    for (const a of this.site.extras) if (a.shown) a.animate(dt)
    for (const { actor } of this.east.people) if (actor.shown) actor.animate(dt)
    this.regulars.draw()
    this.hoist.pose()
    this.glaziers.hands()
    this.site.crowd.draw(camera)
    this.hoist.draw()
  }

  reset(): void {
    atOnce(this.deal())
  }
  *deal(): Generator<void> {
    this.passenger = undefined
    this.visitors.clear()
    this.director.stop()
    this.lights.reset()
    this.displays.reset()
    const r = this.rng, day = rhythm(this.time, this.weather)
    this.east.reset(this.time, this.weather, this.wild)
    this.residents.cast(r, this.time, day)
    yield
    this.streets.cast(r, { rain: this.weather === 'rain' || this.weather === 'storm', cold: this.weather === 'snow' }, day)
    yield
    this.traffic.cast(r, day.cars, this.weather !== 'clear', this.wild)
    this.hoist.cast(this.wild)
    this.glaziers.cast(r, this.wild)
    this.regulars.cast(r, day)
    this.site.trees.cast(r, this.weather, this.wild)
    this.notices.cast(r, this.time, this.weather, this.wild)
    this.director.odds = (id) => likely(id, this.time, this.weather)
    this.director.on = this.wild
    this.director.reset(r)
  }
}
