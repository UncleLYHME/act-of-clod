import { Quaternion, Vector3 } from 'three'
import { RAPIER } from '../../physics/physics.ts'
import type { Thing, Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Fixture } from '../fixtures.ts'
import { Aisle } from '../harbour/aisle.ts'
import { TIDE } from '../harbour/chart.ts'
import { Crossing, type Bank } from '../harbour/crossing.ts'
import type { Water } from '../harbour/water.ts'
import { skin } from './contents.ts'
import { landings, PIER, SHORE, DECK } from './landings.ts'
import { waterTaxi } from './launch.ts'
import { RIVER } from './avenues.ts'

const line = PIER - 2.94
const ends = { low: RIVER.x - SHORE, high: RIVER.x + SHORE, seconds: 11.7 }
const up = new Quaternion(), lane = new RAPIER.Cuboid(.92, 1.68, 1.58)
const destination = (e: Bank) => e > 0 ? 'East Market' : 'West Bank'

/** Keep the body in world axes. An Aisle carries a standing passenger
 * between benches using the same boxes that stop flying objects. */
function ferry(s: Site) {
  const at = [ends.high, DECK, line] as const
  const draw = (draft: boolean) => (b: typeof s.scenery) => b.at(0, -.39, 0, Math.PI / 2, () => waterTaxi(b, draft))
  const id = s.goods.of('east river launch', draw(false), at, 0, draw(true))
  const shapes: Shape[] = []
  const solid = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    shapes.push({ kind: 'box', half: [w, h, d], at: [x, y, z] })
  solid(0, -.398, 0, 2.73, .398, 1.31)
  solid(0, -.398, 0, 1.16, .398, 1.517)
  solid(0, -.398, 0, 3.87, .398, .844)
  solid(.4, 2.01, 0, 2.25, .055, 1.23)
  solid(-3.05, .246, 0, .21, .246, .71)
  for (const e of [-1, 1]) {
    solid(e * 3.43, .21, 0, .06, .21, .84)
    for (const side of [-1, 1]) {
      solid(1.95 * e, .246, .86 * side, .81, .246, .2)
      solid(e * 2.16, .19, 1.265 * side, 1.25, .19, .073)
      solid(e > 0 ? 2.15 : -1.45, .958, 1.16 * side, .061, .958, .061)
    }
  }
  return s.add({ name: 'Water taxi', nature: 'moved', cover: 'street', value: 2930, at, shapes, skin: skin(s, id),
    // The deck still supports its benches after a survivable impact.
    onKnock: t => { if (t.state === 'home') t.knocked = false },
    mass: 1410, grip: 2940, bounce: .025, friction: .79, debris: { color: [0x176a70, 0xfff1cf, 0xf2ad28], bit: 'crumb', n: 19 } })
}

export class Shuttle {
  readonly boat: Thing
  readonly aisle: Aisle
  readonly route = new Crossing(ends)
  readonly seats: { f: Fixture; offset: number }[] = []
  private readonly s: Site
  private readonly water: Water
  private readonly at = new Vector3(ends.high, DECK, line)
  private readonly probe = new Vector3()
  private wash = 0

  constructor(s: Site, water: Water) {
    this.s = s
    this.water = water
    this.boat = ferry(s)
    this.aisle = new Aisle(this.boat, 3.21, 1.38)
    const seat = (dx: number, dz: number, yaw: number) => {
      const f = s.fixtures.add(this.boat, 'seat', dx, .498, dz)
      f.yaw = yaw
      this.seats.push({ f, offset: dx })
    }
    for (const e of [-1, 1]) for (const side of [-1, 1]) seat(1.95 * e, .86 * side, side > 0 ? Math.PI : 0)
    seat(-3.05, 0, Math.PI / 2)
    landings(s, this.boat, this.route)
    this.boat.spec.onReset = () => {
      this.route.reset()
      this.at.set(ends.high, DECK, line)
      this.boat.before.setScalar(0)
      this.wash = 0
      this.moveSeats()
    }
  }

  private moveSeats() {
    for (const { f, offset } of this.seats) this.s.fixtures.slide(f, this.at.x + offset, f.at.z)
  }

  aboard(p: Vector3) {
    return this.boat.state === 'home' && Math.abs(p.x - this.at.x) < 3.38 && Math.abs(p.z - line) < 1.47 &&
      p.y > DECK + .4 && p.y < DECK + 1.98
  }

  hint(p: Vector3) {
    if (Math.abs(p.z - PIER) > 6 || Math.abs(p.x - RIVER.x) > 36) return
    const r = this.route
    if (this.boat.state !== 'home') return 'Water taxi out of service'
    if (this.aboard(p)) {
      if (r.stopped) return 'Waiting for the channel to clear'
      if (r.moving || r.departing) return 'Water taxi to ' + destination(r.to)
      return destination(r.bank) + ' · Walk ashore or stay aboard'
    }
    const bank = p.x > RIVER.x ? 1 : -1
    if (Math.abs(p.x - RIVER.x) < SHORE - 1.6 || p.y < .6) return
    if (!r.moving && r.bank === bank) return 'Walk aboard for ' + destination(r.to)
    if (r.moving && r.to === bank) return 'Water taxi arriving'
    return 'Call the water taxi by the ramp'
  }

  private blocked(p?: Vector3) {
    const { route, s: { physics } } = this
    if (!route.moving && !route.departing) return false
    const bow = this.at.x + route.to * 4.23
    if (p && p.y < DECK + .71 && Math.abs(p.z - line) < 1.83) {
      const ahead = (p.x - this.at.x) * route.to
      if (ahead > 0 && ahead < 6.08) return true
    }
    this.probe.set(bow + route.to * .73, TIDE + 1.09, line)
    return !!physics.world.intersectionWithShape(this.probe, up, lane, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined, undefined, this.boat.body, c => {
        const o = physics.ownerOf(c)
        return o?.kind === 'thing' && !!o.thing.spec.axles
      })
  }

  step(h: number) {
    const { boat, route, s, at } = this
    if (boat.state !== 'home') {
      if (!route.stopped || route.moving) route.halt()
      return
    }
    const walker = s.events.pedestrian()
    const on = walker?.underfoot === boat && walker.grounded && this.aboard(walker.pos) && Math.abs(walker.pos.z - line) < 1.02
    // A passenger sitting forward is as low as someone wading.
    const signal = route.step(h, !!on, this.blocked(walker?.underfoot === boat ? undefined : walker?.pos))
    if (signal) s.sound.play(signal === 'moored' ? 'toll' : 'hoot', { at, k: .59 })
    if (at.x === route.position) {
      boat.before.setScalar(0)
      return
    }
    at.x = route.position
    boat.before.copy(at).sub(boat.body.translation()).multiplyScalar(1 / h)
    boat.body.setNextKinematicTranslation(at)
    this.moveSeats()
    if ((this.wash -= h) <= 0 && Math.abs(route.speed) > 1.42) {
      this.wash = .21
      for (const e of [-1, 1]) this.water.splash(at.x - route.to * 2.05, line + e * 1.32, .52)
      s.sound.play('wash', { at, k: Math.abs(route.speed) * .06 })
    }
  }
}
