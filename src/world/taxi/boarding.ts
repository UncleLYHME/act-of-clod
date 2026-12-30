import * as THREE from 'three'
import { Boarding } from '../../actor/boarding.ts'
import { clears, swingDoor } from '../../actor/car-doorway.ts'
import { passengerPose } from '../../actor/passenger.ts'
import { FEET, type Actor } from '../../life/actor.ts'
import type { Look } from '../../life/crowd.ts'
import { RAPIER } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Rank } from './ranks.ts'

const p = new THREE.Vector3()
const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ')
const upright = new THREE.Quaternion(), space = new RAPIER.Capsule(.4, .26)

/** A passenger uses the same hinge, catch, path and sound as the driver.
 * The pedestrian capsule steps aside while the body passes the sill. */
export class TaxiDoor {
  readonly path: Boarding
  readonly car: Thing
  readonly actor: Actor
  readonly rank: Rank
  readonly leaving: boolean
  readonly handle: THREE.Vector3
  readonly centre = new THREE.Vector3()
  readonly heading: number
  private readonly look: Look
  progress: number

  constructor(car: Thing, actor: Actor, rank: Rank, leaving: boolean, landing?: THREE.Vector3) {
    this.car = car
    this.actor = actor
    this.rank = rank
    this.leaving = leaving
    const cabin = car.spec.cabin!
    this.look = { ...actor.who.look }
    const door = car.spec.axles!.doors.find(d => d.side === 1)!
    const path = this.path = new Boarding(door, cabin.seats[1]!.at, 0, false, leaving)
    this.progress = leaving ? path.end : path.begin
    this.centre.copy(car.body.translation())
    this.heading = e.setFromQuaternion(q.copy(car.body.rotation())).y - Math.PI / 2
    this.handle = path.start.clone().applyQuaternion(q).add(this.centre)
    this.handle.y = FEET + (landing?.y ?? rank.ground(this.handle.z))
    path.start.y = this.handle.y - FEET - this.centre.y
  }

  /** Also test the walk to the latch. A bollard can miss the entire
   * sweep of the panel but still stand between the customer and car. */
  clear(s: Site, aside?: THREE.Vector3): boolean {
    const { actor, car, path, rank, handle } = this
    if (!clears(s.physics, car, path, actor.thing)) return false
    const end = aside ?? (this.leaving ? rank.exit : actor.at)
    const n = Math.ceil(end.distanceTo(handle) / .21)
    for (let i = 0; i <= n; i++) {
      p.lerpVectors(handle, end, i / Math.max(1, n))
      if (!aside) p.y = FEET + rank.ground(p.z)
      if (s.physics.world.intersectionWithShape(p, upright, space, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined, undefined, actor.thing.body)) return false
    }
    return true
  }

  begin(s: Site): void {
    if (this.leaving) s.cabins.passenger(this.car, null)
    this.actor.leave()
    const fig = this.actor.fig
    fig.shown = true
    fig.look = this.look
    fig.plant = 0
  }

  step(s: Site, h: number): boolean {
    this.progress = swingDoor(s.sound, this.car, this.path, this.progress, this.leaving, h)
    return this.progress === (this.leaving ? this.path.begin : this.path.end)
  }

  draw(): void {
    const { car, path, actor } = this
    passengerPose(car, path, actor.fig, actor.who, this.progress, this.handle.y - FEET)
  }

  finish(s: Site): void {
    this.path.door.pose(0)
    const a = this.actor
    a.fig.shown = false
    if (this.leaving) a.cast(a.who, this.handle, this.heading, a.thing.name)
    else s.cabins.passenger(this.car, a.who)
  }
}
