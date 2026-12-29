import type * as THREE from 'three'
import type { Thing, ThingSpec } from '../../physics/thing.ts'
import { Picnic } from '../ices/picnic.ts'
import { Ices } from '../ices/service.ts'
import { stands } from '../ices/stands.ts'
import { IcesVan } from '../ices/van.ts'
import { postalVan } from '../post/van.ts'
import { Boatyard } from '../harbour/boatyard.ts'
import type { Water } from '../harbour/water.ts'
import type { Wash } from '../wash/wash.ts'
import { Roadworks } from '../waterworks/roadworks.ts'
import { AirMail } from '../post/round.ts'
import { depot, staff, underDepot } from '../post/depot.ts'
import type { Site } from '../context.ts'
import type { Press } from '../market/press.ts'
import { marketDay, underCanvas, windfall } from '../market/windfall.ts'
import { MILL, smock } from '../mill/smock.ts'
import { Taxi } from '../taxi/service.ts'
import { ranks } from '../taxi/ranks.ts'
import { Rounds } from './rounds.ts'
import { avenues, millHands } from './errands.ts'
import { Yards } from './yards.ts'
import { Grist } from '../mill/grist.ts'
import { GRAIN, millYard } from '../mill/yard.ts'
import { Sails } from '../mill/sails.ts'

export class Districts {
  readonly boatyard: Boatyard
  readonly works: Roadworks
  readonly taxi: Taxi
  readonly post: AirMail
  readonly ices: Ices
  readonly picnic: Picnic
  readonly press: Press
  readonly rounds = new Rounds()
  readonly yards: Yards
  readonly grist: Grist
  readonly sails: Sails
  private readonly s: Site
  constructor(s: Site, park: (spec: ThingSpec) => Thing, water: Water) {
    this.s = s
    const van = park(postalVan())
    const y = this.yards = new Yards(s.scenery)
    y.terraces()
    millYard(s, y)
    smock(s)
    this.sails = new Sails(s)
    this.grist = new Grist(s)
    this.press = windfall(s, y)
    this.post = new AirMail(s, van)
    depot(s, y)
    this.works = new Roadworks(s, y)
    this.boatyard = new Boatyard(s, water, y)
    const shop = new IcesVan(() => this.ices.ring())
    this.ices = new Ices(s, shop, park(shop.spec))
    stands(s, y)
    ranks(s, y)
    this.taxi = new Taxi(s)
    this.picnic = new Picnic(s, y, this.ices)
  }
  fill(cars: readonly Thing[]): void {
    this.taxi.fill(cars)
    millHands(this.s, this.rounds, this.grist)
    avenues(this.s, this.rounds)
    marketDay(this.s, this.rounds, this.press)
    staff(this.s, this.rounds, this.post)
    this.works.staff(this.rounds)
    this.boatyard.staff(this.rounds)
    this.ices.staff(this.rounds)
    this.picnic.fill()
  }

  inside(p: THREE.Vector3): boolean {
    const x = Math.abs(p.x - MILL.x), z = Math.abs(p.z - MILL.z)
    return p.y < 4.3 && Math.max(x, z) < 4.52 && x + z < 6.21
  }
  underRoof(p: THREE.Vector3): boolean {
    return this.inside(p) || this.picnic.underRoof(p) || underCanvas(p) || underDepot(p.x, p.z, p.y) ||
      p.y < 3.5 && Math.abs(p.x - GRAIN.x) < GRAIN.span / 2 + .39 && Math.abs(p.z - GRAIN.z) < GRAIN.depth / 2 + .67
  }
  hint(p: THREE.Vector3): string | undefined {
    if (this.inside(p)) return this.grist.hint(p)
    return this.press.hint(p) ?? this.works.hint(p) ?? this.boatyard.hint(p) ?? this.picnic.hint(p)
  }
  watch(p: THREE.Vector3, yaw: number) {
    return this.press.watch(p, yaw)
  }
  incline(p: THREE.Vector3, yaw: number): number | null {
    return this.grist.control.incline(p, yaw) ?? this.press.control.incline(p, yaw)
  }
  step(h: number, cars: readonly Thing[], wash: Wash, driven: Thing | null): void {
    this.rounds.step(this.s, h)
    this.press.step(h)
    this.post.step(h)
    this.ices.step(h)
    this.taxi.step(h, driven)
    this.picnic.step(h, cars)
    this.works.step(h, cars, wash)
    this.boatyard.step(h)
    this.grist.step(h, this.sails.speed)
    this.sails.step(h, this.s.time, this.grist.load)
  }
  reset(): void {
    this.rounds.reset(this.s)
    this.sails.reset()
    this.press.reset()
    this.post.reset()
    this.ices.reset()
    this.taxi.reset()
    this.picnic.reset()
    this.works.reset()
    this.boatyard.reset()
    this.grist.reset()
  }
}
