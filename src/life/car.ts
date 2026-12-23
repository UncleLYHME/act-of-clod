import * as THREE from 'three'
import { RAPIER } from '../physics/physics.ts'
import type { Collider } from '@dimforge/rapier3d-compat'
import type { Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import type { Fleet, Vehicle } from './fleet.ts'
import type { Road } from './roads.ts'

const Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), FROM = new THREE.Vector3(), DIR = new THREE.Vector3()
const OPEN = 99

/** One vehicle that somebody is driving. */
export class Car implements Vehicle {
  readonly thing: Thing
  readonly wide: number
  readonly long: number
  private readonly fleet: Fleet
  road: Road | null = null
  s = 0
  v = 0
  /** Metres to whatever is in the way, as far as the driver can tell. */
  gap = OPEN
  /** What it was, last time they looked. */
  ahead: Thing | null = null
  private readonly site: Site
  private readonly nose: number
  private look = Math.random() * 0.1
  private pitch = 0
  private roll = 0
  private yaw = 0
  readonly spot = { x: 0, z: 0, yaw: 0 }
  /** Sideways, for people who are not looking where they are going. */
  swerve = 0

  constructor(site: Site, fleet: Fleet, thing: Thing, van: boolean) {
    this.site = site
    this.thing = thing
    this.fleet = fleet
    this.wide = van ? 1 : 0.92
    this.long = van ? 2.05 : 1.83
    this.nose = this.long
    fleet.join(this)
  }

  get driving(): boolean {
    return this.road !== null && this.thing.state === 'home'
  }
  get at(): { x: number; y: number; z: number } {
    return this.thing.body.translation()
  }

  /** Whether there is room to turn up `s` metres along a road. */
  fits(road: Road, s: number, pad = 2.5): boolean {
    const p = road.at(s)
    return this.fleet.clash(this, p.x, p.z, p.yaw, pad) === null
  }
  /** Turn up `s` metres along a road. */
  enter(road: Road, s: number, v: number): void {
    this.road = road
    this.s = s
    this.v = v
    this.gap = OPEN
    this.swerve = this.pitch = this.roll = 0
    const p = road.at(s)
    this.yaw = p.yaw
    this.spot.x = p.x
    this.spot.z = p.z
    this.spot.yaw = p.yaw
    if (this.thing.state === 'loose') this.thing.reset()
    this.thing.appear(P.set(p.x, this.thing.home.p.y, p.z))
    this.thing.body.setRotation(Q.setFromAxisAngle(DIR.set(0, 1, 0), p.yaw), true)
    this.thing.sync()
    this.site.cabins.board(this.thing)
  }
  leave(): void {
    this.road = null
    if (this.thing.state !== 'gone') this.thing.remove()
  }

  private readonly sees = (c: Collider): boolean => { const o = this.site.physics.ownerOf(c); return o?.kind !== 'thing' || !o.thing.spec.unseen }
  /** Two eyes on the road, one per headlight. */
  private peer(reach: number): void {
    const { road } = this, at = this.at
    if (!road) return
    this.gap = OPEN
    this.ahead = null
    const to = road.at(this.s + this.nose + Math.min(5, reach * 0.6)), way = Math.atan2(to.x - at.x, to.z - at.z)
    DIR.set(Math.sin(way), 0, Math.cos(way))
    for (const e of [-0.8, 0, 0.8]) {
      FROM.set(at.x + DIR.x * (this.nose - 0.2) + DIR.z * e, 0.75, at.z + DIR.z * (this.nose - 0.2) - DIR.x * e)
      const hit = this.site.physics.world.castRay(new RAPIER.Ray(FROM, DIR), reach, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_FIXED, undefined, undefined, this.thing.body, this.sees)
      if (!hit || hit.timeOfImpact >= this.gap) continue
      this.gap = hit.timeOfImpact
      const o = this.site.physics.ownerOf(hit.collider)
      this.ahead = o?.kind === 'thing' ? o.thing : null
    }
  }

  /** `want` is how fast they would like to go. `careful` drivers stop for things. */
  drive(want: number, h: number, careful = true): void {
    const { road, thing } = this
    if (!road || !this.driving) return
    if (careful && (this.look -= h) < 0) {
      this.look = 0.09
      this.peer(4 + this.v * this.v / 12 + this.v * 0.4)
    }
    // slow enough to stop in what is left
    const room = careful ? Math.sqrt(Math.max(0, 2 * 9 * (this.gap - 1.4))) : 99, bend = Math.abs(turnOf(road, this.s + 1, this.s + 4)), aim = Math.min(want, room, careful ? 12 / (1 + bend * 2.6) : want / (1 + bend * 0.5))
    const was = this.v
    this.v += Math.max(-13 * h, Math.min(5.5 * h, aim - this.v))
    if (this.gap < 1.4 && careful) this.v = Math.min(this.v, 0.4)
    const next = this.s + this.v * h, p = road.at(next), side = this.swerve, x = p.x + Math.cos(p.yaw) * side, z = p.z - Math.sin(p.yaw) * side
    const turn = Math.atan2(Math.sin(p.yaw - this.yaw), Math.cos(p.yaw - this.yaw)), yaw = this.yaw + turn * (1 - Math.exp(-12 * h))
    // two cars never share a place, whoever is driving
    if (this.stuck(x, z, yaw)) return this.halt()
    this.gap -= Math.abs(this.v) * h
    this.s = next
    this.yaw = yaw
    this.move(x, z)
    // on its toes under the brakes, and leaning out of corners
    const push = (this.v - was) / h
    this.pitch += (Math.max(-0.1, Math.min(0.07, -push * 0.012)) - this.pitch) * (1 - Math.exp(-9 * h))
    this.roll += (Math.max(-0.13, Math.min(0.13, turn * this.v * 0.09)) - this.roll) * (1 - Math.exp(-7 * h))
    thing.before.set(Math.sin(this.yaw) * this.v, 0, Math.cos(this.yaw) * this.v)
    P.set(x, thing.home.p.y + Math.sin(this.s * 1.9) * 0.012 * Math.min(1, this.v), z)
    thing.body.setNextKinematicTranslation(P)
    thing.body.setNextKinematicRotation(Q.setFromEuler(E.set(-this.pitch, this.yaw, this.roll)))
  }
  /** Back up a little. */
  reverse(h: number): void {
    const { road } = this
    if (!road || !this.driving) return
    const s = Math.max(0, this.s - 1.7 * h), p = road.at(s), x = p.x + Math.cos(p.yaw) * this.swerve, z = p.z - Math.sin(p.yaw) * this.swerve
    this.v = 0
    if (this.stuck(x, z, p.yaw)) return
    this.s = s
    this.yaw = p.yaw
    this.move(x, z)
    this.thing.before.set(-Math.sin(p.yaw) * 1.7, 0, -Math.cos(p.yaw) * 1.7)
    this.thing.body.setNextKinematicTranslation(P.set(x, this.thing.home.p.y, z))
    this.thing.body.setNextKinematicRotation(Q.setFromAxisAngle(DIR.set(0, 1, 0), p.yaw))
  }
  /** Whether somebody is already there. Anybody who is caught up with them already may still move apart. */
  private stuck(x: number, z: number, yaw: number): boolean {
    const there = this.fleet.clash(this, x, z, yaw)
    if (!there) return false
    this.ahead = there.thing
    const at = this.spot, o = there.spot ?? there.thing.body.translation()
    if (Math.hypot(o.x - x, o.z - z) <= Math.hypot(o.x - at.x, o.z - at.z)) return true
    return this.fleet.clash(this, x, z, yaw, 0.03) !== null && this.fleet.clash(this, at.x, at.z, this.yaw, 0) === null
  }
  private move(x: number, z: number): void {
    this.spot.x = x
    this.spot.z = z
    this.spot.yaw = this.yaw
  }
  private halt(): void {
    this.v = this.gap = 0
    this.thing.before.set(0, 0, 0)
  }
  get over(): boolean {
    return this.road !== null && this.s >= this.road.length - 0.5
  }
}
const turnOf = (road: Road, a: number, b: number): number => {
  const d = road.at(b).yaw - road.at(a).yaw
  return Math.atan2(Math.sin(d), Math.cos(d))
}
