import * as THREE from 'three'
import { damp, type Rng } from '../../core/math.ts'
import { prototype } from '../../gfx/batch.ts'
import { keepWithParent } from '../../gfx/pool.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { ThingSpec } from '../../physics/thing.ts'
import { combustible } from '../../world/bangs.ts'
import { carSpec, vanSpec } from '../../world/vehicles.ts'
import { Car } from '../car.ts'
import type { Order } from '../looks.ts'
import { beside, type RoadId, ROADS } from '../roads.ts'
import { POLICE, ROBBERS, type Happening, type Player, type Stage } from './stage.ts'

const V = new THREE.Vector3(), SPEED = 16.5
/** A place on the road, `side` metres off the middle of the lane. */
const TAUNTS = ['You will never take us alive!', 'Drive! DRIVE!', 'Which one is the clutch?!', 'I said left!', 'We are out of petrol!'] as const
const ORDERS = ['Stop! Or I will say stop again!', 'Pull over! Please!', 'This is the police! Obviously!'] as const

/** Both front seats taken, and nobody in the back. */
const crew = (spec: ThingSpec, order: Order): Pick<ThingSpec, 'cabin'> => (spec.cabin ? { cabin: { ...spec.cabin, crew: { odds: [1, 1, 0, 0], order } } } : {})

/** Two robbers, one van, and the only police car in Lower Premium. Sometimes they get away. */
export class Chase implements Happening {
  readonly id = 'chase'
  readonly news = ['Police chase. Mind the road', 'High-speed chase, by local standards', 'Police in pursuit of a van full of other people\'s money', 'Getaway in progress'] as const
  private readonly stage: Stage
  private readonly van: Car
  private readonly police: Car
  private readonly lamps: readonly THREE.Object3D[]
  private mode: { kind: 'drive'; late: number; crash: number } | { kind: 'foot'; t: number; caught: boolean } = { kind: 'drive', late: 0, crash: 0 }
  private robbers: Player[] = []
  private officers: Player[] = []
  private t = 0
  private siren = 0
  /** Seconds the van has not moved. */
  private jam = 0
  /** The same for the police, who are not supposed to be patient. */
  private wait = 0

  constructor(stage: Stage) {
    this.stage = stage
    const { site } = stage, van = vanSpec([0, 0, 0], 0, { name: 'Getaway van', color: 0x2f313c, band: 0xcf3a2f, value: 2400 }), car = carSpec([0, 0, 0], 0, 0xf4f4f0)
    const lamp = (e: number): THREE.Object3D => keepWithParent(prototype(`siren${e}`, (b) => b.box(0.46, 0.2, 0.3, e * 0.3, 1.2, -0.3, e < 0 ? 0x2f6fff : 0xff3322, LOOK.lamp, 0.05)))
    this.lamps = [lamp(-1), lamp(1)]
    const body = new THREE.Group()
    const livery = prototype('police', (b) => {
      // Let the reflective squares follow the folds in the doors.
      const patch = new THREE.BoxGeometry(.02, .2, .42, 1, 4, 7)
      for (const e of [-1, 1]) for (let i = 0; i < 8; i++) {
        b.put(patch, i % 2 ? 0xf2d23a : 0x2f5fbf, LOOK.paint, e * .893, .04, -1.47 + i * .42)
      }
      b.box(1.3, 0.05, 0.4, 0, 1.09, -0.3, 0x2b2c38, LOOK.paint, 0.02)
    })
    body.add(livery, ...this.lamps)
    if (car.axles) car.axles.stripes = livery
    car.axles?.chassis.add(body)
    this.van = new Car(site, stage.traffic.fleet, site.add(combustible(site, { ...van, ...crew(van, ROBBERS), nature: 'moved', offstage: true, at: [0, van.at[1], -31], onKnock: (t) => { site.sound.play('horn', { at: t.body.translation() }); this.arrest() } }, () => {})), true)
    this.police = new Car(site, stage.traffic.fleet, site.add(combustible(site, { ...car, ...crew(car, POLICE), name: 'The police car', value: 3000, nature: 'moved', offstage: true, at: [0, car.at[1], -32], onKnock: () => site.events.reward('Obstructing the police', 800) }, () => {})), false)
  }

  begin(r: Rng): boolean {
    if (this.van.thing.state !== 'gone' || this.police.thing.state !== 'gone') return false
    // a reset takes cars off the road without telling them
    this.van.leave()
    this.police.leave()
    const id = r.pick(['avenueFromWest', 'avenueFromEast', 'avenueFromEast', 'northFromEast', 'northFromWest'] as const satisfies readonly RoadId[]), road = ROADS[id]
    if (!this.van.fits(road, 0.5)) return false
    this.van.enter(road, 0.5, 16)
    this.mode = { kind: 'drive', late: r.range(0.7, 1.3), crash: r.chance(0.7) ? road.length * r.range(0.3, 0.75) : Infinity }
    this.t = this.siren = this.jam = this.wait = 0
    // Yield on the approach, then for the first few blocks downtown.
    this.stage.traffic.clear(Math.abs(road.at(0).x) / SPEED + 4.5)
    this.stage.say(r.pick(TAUNTS), this.van.at, 2)
    return true
  }

  /** The player has intervened. */
  private arrest(): void {
    if (this.mode.kind !== 'drive') return
    this.stage.site.events.reward('Citizen\'s arrest', 2500)
    this.stage.site.events.mark('arrest')
    this.spill()
  }

  /** It was always going to end like this. */
  private crash(): void {
    const { site, rng } = this.stage, { thing } = this.van
    site.sound.play('skid', { at: thing.body.translation() })
    const v = thing.before
    thing.loosen()
    const side = rng.chance(0.5) ? 1 : -1
    thing.body.setLinvel({ x: v.x * 0.8 + v.z * 0.35 * side, y: 3.2, z: v.z * 0.8 - v.x * 0.35 * side }, true)
    thing.body.setAngvel({ x: v.z * 0.08, y: side * 4.5, z: -v.x * 0.12 }, true)
    this.spill()
  }
  private spill(): void {
    const { site, rng } = this.stage, at = V.copy(this.van.thing.body.translation() as THREE.Vector3)
    this.mode = { kind: 'foot', t: 0, caught: false }
    site.particles.burst('cash', at, { n: 60, speed: 9, size: 0.14, life: 5, color: [0x7fb069, 0x9fc98a, 0x6fa05a], spread: 1, push: { x: 0, y: 5, z: 0 } })
    site.sound.play('cash', { at })
    this.stage.streets.gather(() => new THREE.Vector3(at.x, 1, at.z), 26, 7, ['film', 'gawp', 'point', 'film'])
    site.events.news(rng.pick(['The van has crashed. The money is everywhere', 'Crash! Suspects now on foot', 'It is raining banknotes']))
  }

  private onFoot(m: { t: number; caught: boolean }, h: number): boolean {
    const { stage } = this, { site, rng } = stage, was = m.t
    m.t += h
    // out of the wreck, once it has stopped bouncing
    if (was < 1.1 && m.t >= 1.1) {
      site.cabins.empty(this.van.thing)
      const p = this.van.thing.body.translation(), side = p.x > 0 ? 1 : -1
      for (const e of [-1, 1]) {
        const r = stage.hire(p.x + side * 1.9, p.z + e * 0.9, 0, 'Bank robber', { ...ROBBERS, prop: 'sack' })
        if (!r) continue
        r.toward(p.x + side * 14 + e * 9, p.z + rng.range(-32, 32))
        r.actor.onHit = () => { site.events.reward('Citizen\'s arrest, on foot', 1500); site.events.mark('arrest') }
        this.robbers.push(r)
      }
      const first = this.robbers[0]
      if (first) stage.say('LEG IT!', first.actor.at)
    }
    if (this.police.driving) {
      const p = this.police.at, q = this.van.thing.body.translation(), far = Math.hypot(p.x - q.x, p.z - q.z)
      this.police.drive(far < 9 ? 0 : 13, h, false)
      if (!this.officers.length && this.police.v < 0.6 && m.t > 1.6) for (const e of [-1, 1]) {
        site.cabins.empty(this.police.thing)
        const o = stage.hire(p.x + e * 1.7, p.z, 0, 'Police officer', { ...POLICE, prop: 'baton' })
        if (!o) continue
        o.actor.onHit = () => site.events.reward('Assaulting an officer', 900)
        this.officers.push(o)
        site.sound.play('whistle', { at: o.actor.at })
      }
    }
    this.robbers.forEach((r, i) => {
      if (!r.actor.up) return
      const o = this.officers[i], d = o?.actor.up ? Math.hypot(o.actor.at.x - r.actor.at.x, o.actor.at.z - r.actor.at.z) : 99
      if (d < 1.2 || r.actor.act === 'cower') {
        r.feet.wait('cower', h)
        o?.feet.wait('point', h)
        if (!m.caught) {
          m.caught = true
          site.events.news('Suspects in custody. Money still at large')
        }
      } else {
        if (!r.run(4.4, 'rob', h)) r.toward(rng.range(-24, 24), rng.range(-70, 34))
        if (rng() < h * 3) site.particles.burst('cash', r.actor.at, { n: 1, speed: 2, size: 0.13, life: 3, color: 0x7fb069 })
        if (o?.actor.up) {
          const q = r.actor.at
          o.after(q, 4.1 + m.t * 0.09, 'chase', h)
        }
      }
    })
    return m.t < 22
  }

  step(h: number): boolean {
    this.t += h
    const { site } = this.stage, m = this.mode
    if ((this.siren -= h) < 0 && this.police.thing.state === 'home') {
      this.siren = 1.05
      site.sound.play('siren', { at: this.police.at })
    }
    this.lamps.forEach((l, i) => { l.visible = Math.floor(this.t * 7) % 2 === i })
    if (m.kind === 'foot') return this.onFoot(m, h)
    if (!this.police.road && (m.late -= h) < 0 && this.van.road && this.police.fits(this.van.road, 0.5)) {
      this.police.enter(this.van.road, 0.5, 15)
      this.stage.say(this.stage.rng.pick(ORDERS), this.police.at, 2)
    }
    for (const c of [this.van, this.police]) if (c.driving) {
      this.weave(c, h)
      c.drive(SPEED, h, false)
      this.mow(c)
    }
    this.jam = this.van.driving && this.van.v < 0.6 ? this.jam + h : 0
    if (this.jam > 2.2) {
      site.events.news('Getaway van stuck in traffic. Suspects continuing on foot')
      this.van.thing.loosen()
      this.spill()
      return true
    }
    this.wait = this.police.driving && this.police.v < 0.6 ? this.wait + h : 0
    if (this.wait > 2) this.shunt()
    // crashing is wasted on an empty street
    if (this.van.s > m.crash && site.events.claimant()) this.crash()
    if (this.van.thing.state === 'loose' && this.mode.kind === 'drive') this.spill()
    // nobody has got away yet, police or no police
    if (this.mode.kind === 'foot') return true
    if (this.van.over) this.van.leave()
    if (this.police.over) this.police.leave()
    if (this.van.driving || this.police.driving) return true
    site.events.news(this.stage.rng.pick(['They got away. Police are "disappointed"', 'Suspects lost. Police have gone for lunch']))
    return false
  }

  /** Round the outside of whoever is in front, on whichever side of the road that leaves. */
  private weave(c: Car, h: number): void {
    const { road } = c
    if (!road) return
    const lane = Math.abs(c.at.x) < 5 ? -3.35 : -2.75, clear = (side: number): boolean => {
      for (let d = 2; d < 5 + c.v * 0.8; d += 2.5) if (this.stage.traffic.fleet.clash(c, ...beside(road, c.s + d, side), 0.2)) return false
      return true
    }
    const wobble = Math.sin(this.t * 1.7 + (c === this.van ? 0 : 1)) * 0.3, side = clear(0) ? wobble : clear(lane) ? lane : wobble
    c.swerve = damp(c.swerve, side, 4.5, h)
  }

  /** Whoever stopped to let them past has stopped in the way. */
  private shunt(): void {
    const { site, rng, traffic } = this.stage, p = this.police.at
    this.wait = 0
    for (const { car } of traffic.drivers) {
      const q = car.at, dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1
      if (!car.driving || l > 5) continue
      car.thing.loosen()
      car.thing.body.setLinvel({ x: (dx / l) * 6, y: 4.5, z: (dz / l) * 6 }, true)
      car.thing.body.setAngvel({ x: 0.6, y: rng.range(-3, 3), z: 1 }, true)
      site.sound.play('crunch', { at: q })
      site.events.news(rng.pick(['Police clear traffic, using police car', 'Motorist gave way to police. Police did not notice']))
    }
  }

  /** Neither of them is looking where they are going. */
  private mow(c: Car): void {
    const p = c.at, b = c.thing.before, fx = p.x + Math.sign(b.x) * Math.min(1.6, Math.abs(b.x)), fz = p.z + Math.sign(b.z) * Math.min(1.6, Math.abs(b.z))
    for (const a of this.stage.near(fx, fz, 1.35)) this.stage.bowl(a, b, 5.5)
    if (!this.stage.site.events.claimant()) return
    for (const d of this.stage.traffic.drivers) {
      const q = d.car.at
      if (!d.car.driving || Math.hypot(q.x - fx, q.z - fz) > 1.9) continue
      d.car.thing.loosen()
      d.car.thing.body.setLinvel({ x: b.x * 0.55 + (q.x - p.x), y: 3.5, z: b.z * 0.55 + (q.z - p.z) }, true)
      d.car.thing.body.setAngvel({ x: 0.5, y: this.stage.rng.range(-4, 4), z: 1.2 }, true)
      this.stage.site.sound.play('crunch', { at: q })
      c.v *= 0.7
    }
  }

  end(): void {
    // somebody still has to take the police car home
    for (const c of [this.van, this.police]) this.stage.traffic.adopt(c)
    for (const p of [...this.robbers, ...this.officers]) this.stage.dismiss(p)
    this.robbers = []
    this.officers = []
  }
}
