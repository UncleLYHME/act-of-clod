import * as THREE from 'three'
import { atOnce, breathe, gradually } from '../core/breathe.ts'
import type { Report } from '../core/report.ts'
import { handbrake, vehicle } from './cars/vehicle.ts'
import type { Thing, ThingSpec } from '../physics/thing.ts'
import { cracks, LOOK } from '../gfx/surface.ts'
import { scenery } from '../gfx/scenery.ts'
import type { Tier } from '../gfx/tier.ts'
import { Doors } from './doors.ts'
import { Panels } from './panels.ts'
import { Railway } from './rail/train.ts'
import { Carts } from './franks.ts'
import { milkFloat } from './dairy/float.ts'
import { Wash, courtesyCar } from './wash/wash.ts'
import { speedShop } from './garage/speed-shop.ts'
import { Garages } from './garage/network.ts'
import { stuntCar, Stunts } from './stunts.ts'
import { Footprints } from './footprints.ts'
import { Tracks } from './tracks.ts'
import { Blinds } from './blinds.ts'
import { Building } from './building.ts'
import type { Site } from './context.ts'
import { PLANS } from './plans.ts'
import { deal } from './rooms/deal.ts'
import { inLight } from './harbour/spiral.ts'
import { grounds } from './fair/avenue.ts'
import { Tins } from './fair/tins.ts'
import { Strongman } from './fair/strongman.ts'
import { Skywheel } from './fair/skywheel.ts'
import { Harbour } from './harbour/harbour.ts'
import { Spout } from './spout.ts'
import { BASIN_Z } from './basin.ts'
import { barrel, crate, Fuses, gasMain, where } from './bangs.ts'
import { Grudges } from './grudges.ts'
import { gnomes, loo, phones } from './hidden.ts'
import { EastBank } from './city/development.ts'
import { motorPool } from './city/motorpool.ts'
import { eastBank } from './city/bridges.ts'
import { backdrop, flies, studio, tunnels } from './edge.ts'
import { ground, KERB } from './ground.ts'
import { Park } from './park/park.ts'
import { SCHOOL_FIELD } from './football.ts'
import { Pitch } from './pitch.ts'
import type { Gardens } from './gardens.ts'
import { depots } from './fuel/locations.ts'
import { Station } from './fuel/station.ts'
import { Glassworks } from './glassworks.ts'
import { Herd } from './dairy/herd.ts'
import { outskirts } from './outskirts.ts'
import { clockTower, type Tower } from './tower.ts'
import { Meadow } from './meadow.ts'
import { plaza } from './plaza.ts'
import { Districts } from './streets/districts.ts'
import { parkway } from './parkway.ts'
import { banner, condemned, crane, doughnutShop, fountain, office } from './landmarks.ts'
import type { Actor } from '../life/actor.ts'
import { Lights } from './city/lights.ts'
import { Life } from '../life/life.ts'
import { Movers } from './movers.ts'
import { bench, bin, cone, postbox, sodaMachine, tree } from './props.ts'
import { lamp, Streetlight } from './streetlight.ts'
import { CAR_COLORS, carSpec, vanSpec } from './vehicles.ts'

const E = Math.PI / 2, W = -Math.PI / 2

/** Lower Premium: one avenue, one crossing, one plaza, no end of paperwork. */
export class Town {
  readonly fuses: Fuses
  readonly grudges: Grudges
  readonly doors: Doors
  readonly tracks: Tracks
  readonly footprints: Footprints
  private panels!: Panels
  readonly parked: Thing[] = []
  readonly vehicles: Thing[] = []
  readonly pedestrians: Actor[] = []
  readonly furniture: Thing[] = []
  readonly buildings: Building[] = []
  /** Traffic. There is none until the roads are in. */
  movers!: Movers
  harbour!: Harbour
  wheel!: Skywheel
  bunting!: ReturnType<typeof grounds>
  striker!: Strongman
  tins!: Tins
  readonly east = new EastBank()
  readonly herd = new Herd()
  gardens!: Gardens
  station!: Station
  stations!: Station[]
  glassworks!: Glassworks
  pitch!: Pitch
  schoolPitch!: Pitch
  districts!: Districts
  playground!: Park
  stunts!: Stunts
  railway!: Railway
  meadow!: Meadow
  readonly carts = new Carts()
  wash!: Wash
  garages!: Garages
  get lift() { return this.garages.active }
  shopView!: ReturnType<typeof speedShop>
  spout!: Spout
  tower!: Tower
  /** Everybody who lives here. */
  life!: Life
  private blinds!: Blinds
  skittles: readonly Thing[] = []
  get fixtures() { return this.site.fixtures }
  private readonly site: Site
  private sky: () => void = () => {}
  /** Side of the building that somebody indoors is being watched from. Null while they are not. */
  private watched: THREE.Vector3 | null = null

  constructor(s: Site) {
    this.site = s
    this.tracks = new Tracks(s.scene)
    this.footprints = new Footprints(s)
    this.doors = new Doors(s)
    this.grudges = new Grudges(s, this.doors)
    this.fuses = new Fuses(s)
  }

  /** Put the town up, one job at a time, saying what is being done before doing it. The shares are how long it takes on a phone. */
  async build(report: Report): Promise<void> {
    const s = this.site, rooms = deal(PLANS)
    await report(0, 'Laying the pavement you will land on')
    const road = ground(s)
    await breathe()
    for (const [i, plan] of PLANS.entries()) {
      await report(0.01 + (i / PLANS.length) * 0.53, `Putting up ${plan.name}`)
      const b = new Building(s, plan, rooms[i] ?? [])
      await gradually(b.raise())
      this.buildings.push(b)
      s.physics.meet()
      await breathe()
    }
    const doors = this.buildings.flatMap(b => b.shell.doors)
    this.panels = new Panels(s.scene, s.goods, doors)
    await report(0.54, 'Balancing the condemned ones')
    for (const put of [condemned, office, doughnutShop]) {
      put(s)
      await breathe()
    }
    this.tower = clockTower(s)
    await breathe()
    fountain(s, () => this.spout.squirt())
    await breathe()
    this.spout = new Spout(s)
    banner(s)
    await report(0.545, 'Hanging a piano over the pavement')
    crane(s)
    await report(0.55, 'Parking the cars badly')
    await gradually(this.street())
    this.skittles = await gradually(plaza(s, this.carts, t => this.park(t)))
    this.movers = new Movers(s)
    await report(0.565, 'Storing the gas next to the fireworks')
    this.explosives()
    await breathe()
    const { gardens, station } = outskirts(s, this.herd)
    this.gardens = gardens
    this.station = station
    this.pitch = new Pitch(s)
    await breathe()
    this.harbour = new Harbour(s)
    await breathe()
    this.bunting = grounds(s, this.carts)
    this.wheel = new Skywheel(s)
    this.striker = new Strongman(s)
    this.tins = new Tins(s)
    await report(0.57, 'Painting the sky')
    this.sky = studio(s, face => this.harbour.water.reflection.add(face))
    await breathe()
    backdrop(s, (x, z, pad) => this.buildings.some((b) => b.near(x, z, pad)))
    await breathe()
    tunnels(s)
    flies(s)
    parkway(s)
    eastBank(s)
    this.districts = new Districts(s, spec => this.park(spec), this.harbour.water)
    this.garages = new Garages(s, this.districts.yards)
    this.shopView = speedShop(s, this.districts.yards)
    await breathe()
    this.meadow = new Meadow(s.scene, s.trees.roots(), this.districts.yards)
    this.gardens.onLawn()
    await breathe()
    this.park(stuntCar())
    this.stunts = new Stunts(s, road)
    const courtesy = this.park(courtesyCar())
    this.wash = new Wash(s, courtesy, this.districts.yards)
    this.park(milkFloat(s))
    await breathe()
    this.railway = new Railway(s, this.vehicles)
    this.playground = new Park(s)
    this.glassworks = new Glassworks(s)
    await report(.58, 'Opening up the east bank')
    await gradually(this.east.build(s, this.harbour.water))
    motorPool(s, t => this.park(t))
    this.stations = [station, ...depots.map(d => new Station(s, d, station.pocket))]
    this.schoolPitch = new Pitch(s, SCHOOL_FIELD)
    const signals = new Lights(s)
    const gates = this.playground.gates.map(g => g.leaf)
    const glazed = [...this.gardens.glazed, ...this.glassworks.bays.map(bay => bay.door), ...this.east.glazed]
    this.doors.fit(doors, [this.tower.door, this.harbour.light.door, ...this.gardens.sheds, ...gates, ...this.east.timber], glazed)
    await report(0.585, 'Gluing it all together')
    s.scene.add(scenery(s.scenery))
    await s.masonry.finish(s.scene, (done) => report(0.585 + done * 0.36, 'Gluing it all together'))
    await s.goods.finish(s.scene)
    // the lamps colour all of this later, and things with colours have a shader of their own
    s.goods.tint(0, 1, 1, 1)
    await report(0.95, 'Hiding the gnomes')
    gnomes(s)
    await breathe()
    // so that everybody can see where the walls are
    s.physics.world.step()
    await report(0.968, 'Moving everybody in')
    this.blinds = new Blinds(s.goods, this.buildings.flatMap((b) => [...b.shell.rooms.values()]))
    this.life = new Life(s, signals)
    await gradually(this.life.moveIn(this.buildings, this.movers.tram, spec => this.vehicle(spec), this.glassworks, this.doors))
    this.pitch.supporters()
    this.stunts.stand.fill(s)
    this.harbour.market.staff()
    this.wheel.queue.fill(s)
    this.districts.fill(this.parked)
    this.garages.staff(this.districts.rounds)
    this.pedestrians.push(...this.life.streets.people.map(p => p.actor), ...this.life.east.people.map(p => p.actor), ...s.extras)
    for (const t of s.physics.things) if (t.spec.axles) this.vehicles.push(t)
    for (const t of this.vehicles) s.parts.reserve(t.spec.axles!)
    for (const t of s.physics.things) {
      if (t.spec.footprint) this.furniture.push(t)
    }
    this.movers.ahead = (x, way) => this.life.traffic.inTheWay(x, way)
    for (const depot of this.stations) depot.trail.onFlare = at => {
      this.life.streets.scare(at, 3.5)
      this.life.east.scare(at, 3.5)
    }
    await report(0.976, 'Winding everybody up')
    await gradually(this.restore())
    await s.physics.settle((done) => report(0.985 + done * 0.015, 'Putting the furniture down'))
  }

  private *street(): Generator<void> {
    const s = this.site
    for (const z of [43, 32.5, 15, 0]) lamp(s, [-5.6, z])
    for (const z of [44, 27.5, 7.35, 0]) lamp(s, [5.6, z])
    for (const [x, z] of [[-5.9, 37], [-5.8, 10], [5.55, 33.4], [5.8, 4]] as const) bin(s, [x, z])
    postbox(s, [5.8, 14, W])
    postbox(s, [-5.8, 26, E])
    // Keep the direct path between the bakery door and the kerb clear.
    bench(s, [-6, 22.8, E])
    bench(s, [6, 18, W])
    sodaMachine(s, [-8.2, 13.9, E])
    // Between the tailor's windows, beyond the ducks' landing on the pavement.
    sodaMachine(s, [8.2, 34.5, W])
    // Leave the camera a clear arc behind the taxi as its door closes.
    this.carts.add(s, [7.23, 12.55, W])
    yield
    // Leave room for each kerbside door and both ends of the bakery crossing.
    const parked: readonly (readonly [number, number, number, number, boolean?])[] = [
      [-4, 36, 0, 1], [-4, 18.75, 0.05, 3], [-4, 13.5, -0.04, 2], [-3.9, 8, 0, 2],
      [4, 38, Math.PI, 4], [4, 15.8, Math.PI + 0.06, 0], [4, 9, Math.PI, 0, true],
    ]
    for (const [x, z, ry, c, taxi] of parked) this.park(carSpec([x, 0, z], ry, taxi ? 0xe8b23c : (CAR_COLORS[c] ?? CAR_COLORS[0]), taxi))
    this.park(vanSpec([4.05, 0, -30.15], Math.PI, { name: 'Plumber\'s van', color: 0x4f8f9f, band: 0xf0e2c0, value: 1500 }))
    for (const [x, z] of [[4.6, 23.6], [4.6, 21.9], [3.3, 23.4], [3.4, 21.7], [-4.5, 3.6], [-3.4, 3.9], [-4.4, 1.9]] as const) cone(s, [x, z])
    for (const [x, z] of [[-12, -13.1], [-20, -13.1], [13, -13.1], [22, -13.1], [-30, -13.4], [31, -13.4]] as const) lamp(s, [x, z])
    yield
    // Beyond the side walls, clear of both the tram and the first-floor windows.
    for (const [x, z] of [[-44.3, -15.6], [44.3, -15.6], [-46.5, 0], [46.5, 0]] as const) tree(s, [x, z], 1.1)
    // between the office and the doughnuts
    for (const [x, z] of [[-6.4, -20], [6.4, -20], [-6.4, -33], [6.4, -33]] as const) tree(s, [x, z], 0.85)
    for (const z of [-17, -26.5, -36]) lamp(s, [-5.6, z])
    bench(s, [-7.4, -26.4, E])
    this.park(carSpec([-3.8, 0, -21.65], 0, CAR_COLORS[3]))
    this.park(carSpec([-3.8, 0, -28.3], 0.03, CAR_COLORS[1]))
    this.park(carSpec([3.8, 0, -24], Math.PI, CAR_COLORS[4]))
    s.scenery.box(10.4, 0.1, 29, 0, -0.028, -26, 0x8a8086, LOOK.asphalt, 0)
    sodaMachine(s, [8.3, -37, W])
  }

  private driven: Thing | null = null
  /** Survives a tumble and getting back up beside a rolled car. */
  lastDriven?: Thing
  /** Apply parking friction as soon as the driver reaches for the latch.
   * Keep the car dynamic so an impact can still interrupt the manoeuvre. */
  handbrake(on: boolean): void {
    if (this.driven) handbrake(this.driven, on)
  }

  takeWheel(car: Thing | null): void {
    this.tracks.leave()
    this.stunts.cancel()
    // The four rounded contacts roll freely while the driver supplies the tyre forces.
    // Handbrake back on before abandoning a car, even when a reset interrupts a drive.
    if (this.driven) this.wash.leave(this.driven)
    this.garages.reset()
    // The driver keeps the same light switch setting after a tow.
    if (car !== this.driven) this.driven?.spec.axles?.input(null)
    this.handbrake(true)
    this.driven = car
    if (!car) return
    this.lastDriven = car
    this.handbrake(false)
    this.site.cabins.out(car)
  }

  private park(spec: ThingSpec): Thing {
    if (spec.axles) spec.axles.parked = true
    const parked = this.vehicle(spec)
    this.parked.push(parked)
    return parked
  }

  private vehicle(spec: ThingSpec): Thing {
    return vehicle(this.site, spec, this.grudges, (car, ground, speed) => car === this.driven && this.stunts.landing(ground, speed))
  }

  /** Everything here is within reach of something else that explodes. That is the idea. */
  private explosives(): void {
    const s = this.site, { fuses } = this
    const found = (light: () => void, at: readonly [number, number]) => () => {
      light()
      s.events.secret('fuse', new THREE.Vector3(at[0], 1, at[1]), new THREE.Vector3())
    }
    const north: readonly [number, number] = [-33.6, -12.7], east: readonly [number, number] = [31.5, -12.7], hall: readonly [number, number] = [-4.6, -92.6]
    const flats = crate(s, [north[0], KERB + 0.45, north[1]], 1), hotel = crate(s, [east[0], KERB + 0.45, east[1]], 1), tower = crate(s, [hall[0], KERB + 0.45, hall[1]], 0.9)
    const set = (t: Thing) => () => { if (t.state !== 'gone') t.spec.onKnock?.(t, 9) }
    crate(s, [-7.6, KERB + 0.45, 12.2], 0.6, found(fuses.lay([[-7.2, 11.6], [-7.6, 2], [-8.4, -3], [-11, -12.8], [-24, -12.6], [-29.4, -12.51], north], 'Flatpack Court', set(flats)), [-7.6, 12.2]))
    crate(s, [7.4, KERB + 0.45, 5.4], 0.6, found(fuses.lay([[7.2, 4.8], [7.6, 0], [8.6, -3], [11, -12.5], [22, -12.6], [29.5, -12.32], east], 'the hotel', set(hotel)), [7.4, 5.4]))
    crate(s, [6.4, KERB + 0.45, -50.4], 0.6, found(fuses.lay([[6, -51], [12.6, -62], [6, -74.5], [-2.4, -83], hall], 'the clock tower', set(tower)), [6.4, -50.4]))
    // the doughnut shop keeps its oil outside, next to the taxis
    for (const [x, z] of [[8.2, -40.9], [8.9, -41.5], [-9.4, -40.6], [-20, -44.5], [-19.2, -44.1], [17, -57], [-31.8, -69.5], [31.4, -70.5], [23.6, -92.4], [29.5, -12.9], [-29.4, -13.1], [5.9, 27.6], [-6.1, 29]] as const) barrel(s, [x, z])
    gasMain(s, [-6.7, 33.4], [[0.6, 36], [-1.6, 28], [1, 17], [-1.4, 11], [0.4, 2.6], [0, -15.4], [0, -30]])
    phones(s, [[7.5, 29.4, W], [-20.4, -65, E], [28.6, -84, W], [-28, -37.5, E]])
    loo(s, 18.6, -53.6)
  }

  step(h: number): void {
    this.doors.step(h)
    for (const bay of this.glassworks.bays) bay.step(h)
    this.movers.step(h)
    this.gardens.step(h, this.meadow)
    for (const depot of this.stations) depot.step(h)
    this.herd.step(h, this.site.events.pedestrian()?.pos ?? this.site.events.claimant())
    this.site.tick(h)
    this.east.step(h)
    this.site.rubble.step(h)
    this.fuses.step(h)
    this.grudges.step(h)
    for (const b of this.buildings) b.step(h)
    this.life.step(h, this.doors.pavement)
    for (const car of this.vehicles) {
      const a = car.spec.axles
      if (!a) continue
      if (!a.boarding && car.before.lengthSq() > 1.44) a.shut(h)
      const lit = a.signals.lit
      a.settle(h, this.life.lights.calm)
      if (a.occupied && lit !== a.signals.lit) this.site.sound.play('tick', { at: where(car), k: lit ? .32 : .42 })
    }
    this.tower.step(this.site, h)
    if (this.tower.board.step(this.tower.blocks[2], h)) {
      const pond = new THREE.Vector3(0, 3, BASIN_Z)
      this.spout.salute()
      this.life.streets.gather(() => pond, 24, 7, ['film', 'hooray', 'gawp'])
      this.site.sound.play('snap', { at: this.tower.bell.home.p })
      this.site.sound.play('quack', { at: pond })
      for (const e of [-1, 1]) this.site.particles.burst('paper', pond.clone().setX(3.4 * e), {
        n: 50, speed: 6, size: 0.14, life: 4, color: [0xffc638, 0xe34530, 0x66dacf, 0xffeee0],
        push: { x: e * 1.5, y: 5, z: 0 },
      })
    }
    this.pitch.step(h)
    this.schoolPitch.step(h)
    if (this.driven) this.stunts.step(this.driven, h)
    this.harbour.step(this.site.time, h, !!this.driven)
    this.bunting.step()
    this.wheel.step(h)
    this.striker.step(h)
    this.carts.step()
    this.railway.step(h)
    this.playground.step(h)
    this.wash.step(h, this.driven)
    this.districts.step(h, this.parked, this.wash, this.driven)
    this.tins.step(h)
    this.spout.step(h)
  }
  /** A building that is making up its mind, or coming down. */
  get falling(): Building | undefined {
    return this.buildings.find((b) => b.busy)
  }
  /** Worth waiting for, even if the player has stopped moving. */
  get busy(): boolean {
    return this.site.pending || this.fuses.burning || this.stations.some(d => d.trail.fuel.burning) || this.grudges.coming || this.falling !== undefined
  }
  /** Something is still coming down that the claimant had nothing to do with. */
  get havoc(): boolean {
    return this.buildings.some((b) => b.theirs)
  }
  /** How hard the walls are for whoever is about to arrive. */
  brace(breach: number): void {
    this.site.breach = breach
  }
  later(seconds: number, act: () => void): void {
    this.site.later(seconds, act)
  }
  counterSlope(p: THREE.Vector3, yaw: number): number | null {
    return this.east.shuttle.aboard(p) || this.east.inside(p) || this.districts.inside(p) || this.tins.atCounter(p) ? 0 : this.harbour.market.incline(p, yaw)
  }

  sheltered(p: THREE.Vector3): boolean {
    return this.stations.some(d => d.underCover(p)) || this.east.covered(p) || this.districts.underRoof(p) || this.wheel.inside(p) || this.tins.underRoof(p) || this.stunts.stand.underRoof(p) ||
      this.harbour.market.underRoof(p) || this.gardens.inside(p) || this.glassworks.inside(p) || inLight(p)
  }

  indoors(p: THREE.Vector3): boolean {
    return this.sheltered(p) || !!this.tower?.locate(p) || this.buildings.some((b) => b.locate(p) !== null)
  }
  /** Where to watch somebody indoors from. For the camera only: it remembers the answer, so that the next one is not the other side for no good reason. */
  outlook(p: THREE.Vector3): ReturnType<Building['outlook']> {
    let view: ReturnType<Building['outlook']> = null
    for (const b of this.buildings) if ((view = b.outlook(p, this.watched))) break
    this.watched = view?.out ?? null
    return view
  }
  /** Whose room is this? Only answers the first time. */
  visit(at: THREE.Vector3): ReturnType<Building['visit']> {
    for (const b of this.buildings) {
      const room = b.visit(at)
      if (room) return room
    }
    return null
  }
  blast(at: THREE.Vector3, radius: number, power: number): void {
    for (const depot of this.stations) depot.trail.flash(at, power)
    for (const b of this.buildings) b.blast(at, radius, power)
    this.life.scare(at, radius * 1.7)
  }
  get foreground(): boolean { return this.life.foreground }
  get crowd() { return this.site.crowd }

  /** Once a frame. `dt` is game time. */
  draw(dt: number, camera: THREE.PerspectiveCamera, action?: THREE.Vector3, swing = false): void {
    const cut = this.site.eye.distanceToSquared(camera.position) > 9
    this.site.eye.copy(camera.position)
    this.tracks.age(dt)
    this.footprints.age(dt)
    this.pitch.lights()
    this.gardens.draw(this.life.wipers)
    for (const depot of this.stations) depot.draw(dt)
    this.harbour.draw(dt, camera.position)
    this.wheel.draw(dt)
    this.striker.draw()
    this.wash.draw()
    this.lift.draw()
    this.railway.draw(dt)
    for (const train of this.east.transit.trains) train.draw(dt)
    this.meadow.draw(this.site, this.driven, this.life.wipers, this.life.lights.calm, this.herd.graze(this.meadow, dt))
    this.stunts.stand.draw(this.site, this.driven)
    for (const { spec: { object } } of this.site.lamps) if (object instanceof Streetlight) object.view(camera.position)
    this.doors.draw(camera.position)
    this.panels.draw(camera)
    this.tower.draw(this.site, camera.position)
    this.site.mats.draw(this.site.time, camera.position)
    this.site.cabins.draw(dt, camera.position, this.life.wipers, this.life.lights.calm)
    this.districts.taxi.draw()
    this.blinds.update(camera.position, cut)
    this.life.draw(dt, camera, action, swing)
    this.site.masonry.view(camera.position)
    this.site.goods.view(camera.position)
    this.site.distance.update(camera.position, cut)
  }
  /** How closely to look at everything. */
  see(t: Tier): void {
    this.meadow.range = t.fine <= 26 ? 28 : t.fussy ? 60 : 46
    this.panels.nosy = this.blinds.nosy = t.nosy
    this.site.distance.sharp = t.sharp
    this.panels.shadows = this.site.goods.shadows = this.site.crowd.fussy = t.fussy
    this.site.goods.care = t
    this.site.masonry.care = { sharp: t.nosy, fussy: t.fussy }
    this.life.see(t.nosy)
    this.site.mess = t.mess
    this.life.fine = this.site.crowd.fine = t.fine * 0.65
  }

  /** Put every bin, bus and bystander back. */
  reset(): void {
    atOnce(this.restore())
  }
  /** The same, for whoever has other things to do. */
  *restore(): Generator<void> {
    this.takeWheel(null)
    this.lastDriven = undefined
    this.tracks.reset()
    this.footprints.reset()
    this.site.forget()
    this.spout.reset()
    this.doors.reset()
    this.fuses.reset()
    for (const depot of this.stations) depot.trail.reset()
    this.grudges.reset()
    for (const t of this.site.physics.things) t.reset()
    this.life.traffic.restore(this.parked)
    yield
    // after the walls, so that pieces which fell go home as well
    for (const b of this.buildings) b.reset()
    this.sky()
    this.movers.cast(this.life.wild)
    this.pitch.reset()
    this.schoolPitch.reset()
    this.stunts.reset()
    this.harbour.reset()
    this.bunting.reset()
    this.wheel.reset()
    this.striker.reset()
    this.tins.reset()
    this.wash.reset()
    this.garages.reset()
    this.railway.reset()
    this.meadow.reset()
    this.playground.reset()
    this.districts.reset()
    yield
    yield* this.site.physics.hush()
    yield* this.life.deal()
    this.site.cabins.cast()
    cracks.clear()
  }

  /** A skittle is down once its head is no longer above its feet. */
  skittlesDown(): number {
    return this.skittles.filter((t) => {
      if (t.state === 'gone') return true
      const q = t.body.rotation(), p = t.body.translation()
      return 1 - 2 * (q.x * q.x + q.z * q.z) < 0.7 || Math.hypot(p.x - t.home.p.x, p.z - t.home.p.z) > 1
    }).length
  }
}
