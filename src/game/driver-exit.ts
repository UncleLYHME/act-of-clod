import * as THREE from 'three'
import { Boarding } from '../actor/boarding.ts'
import { BOARD_SECONDS, OUTER_LATCH, swingDoor } from '../actor/car-doorway.ts'
import { passengerPose } from '../actor/passenger.ts'
import { FEET } from '../life/actor.ts'
import type { Figure } from '../life/crowd.ts'
import type { Character } from '../life/looks.ts'
import { plantFeet, strideLength } from '../life/stride.ts'
import type { Thing } from '../physics/thing.ts'
import type { FlingWorld } from './fling.ts'

const { smoothstep: ease, lerp } = THREE.MathUtils
const pause = .302, out = .315, outside = .93, clear = 1.58, resume = 1.94
const up = new THREE.Vector3(0, 1, 0), point = new THREE.Vector3()

/** One opening, two people. The player pulls the catch and steps
 * towards the rear wheel. The motorist swings both feet through the
 * gap, backs away and joins the street before the player sits down. */
export class DriverExit {
  private readonly w: FlingWorld
  private readonly car: Thing
  private readonly path: Boarding
  private readonly exit: Boarding
  private readonly at: THREE.Vector3
  private readonly end = new THREE.Vector3()
  private readonly yaw: number
  private readonly appearance: number
  private rider?: { who: Character; fig: Figure }
  private time = 0
  private taken = false

  private readonly alreadyOpen: boolean

  constructor(w: FlingWorld, car: Thing, path: Boarding, at: THREE.Vector3, yaw: number) {
    this.w = w
    this.car = car
    this.path = path
    this.at = at
    this.yaw = yaw
    this.appearance = car.appearance
    this.alreadyOpen = path.door.angle > 0
    this.exit = new Boarding(path.door, path.seat, 0, false, true)
  }

  get aside(): number {
    return ease(this.time, 0, .52) * (1 - ease(this.time, 1.34, resume))
  }

  /** Check both the player's shuffle along the sill and the driver's
   * separate patch of road. Neither can stand on a bin or through a wall. */
  room(): boolean {
    for (const [x, z] of [[-.24, -.69], [-.24, -1.14], [-.69, -.13], [-1.04, .2], [-1.23, .51]] as const) {
      point.set(x, 0, z).applyAxisAngle(up, this.yaw).add(this.at)
      const floor = this.w.walker.find(point, this.at.y + .21, true)
      if (!floor || Math.abs(floor.y - this.at.y) > .21 || Math.hypot(floor.x - point.x, floor.z - point.z) > .06) return false
      this.end.copy(floor).addScaledVector(up, FEET)
    }
    return true
  }

  hold(): boolean {
    const { traffic } = this.w.town.life
    if (this.car.appearance !== this.appearance || !this.taken && !traffic.wait(this.car, .12)) return false
    traffic.crossing(this.end)
    return true
  }

  /** Hold the door open for both people. Play the latch once. */
  step(before: number, h: number): number | null {
    const { w, car, path, exit } = this
    // Release the car to its tyres at the latch, before a swinging
    // kinematic door can push the boarding camera back against the sill.
    if (before < pause) {
      const t = Math.min(pause, swingDoor(w.sound, car, path, before, false, h, this.alreadyOpen))
      if (this.taken || t < OUTER_LATCH) return t
      if (!this.room()) return null
      const rider = w.town.life.traffic.take(car, w.town.parked)
      if (!rider) return null
      this.taken = true
      this.rider = rider
      exit.arc = path.arc
      exit.start.y = path.start.y
      return t
    }
    if (this.time < resume) {
      const was = this.time
      this.time += h
      path.swing(this.alreadyOpen ? .4 : Math.min(.4, pause + this.time / BOARD_SECONDS))
      for (const mark of [.67, .88, 1.17, 1.46]) {
        if (was < mark && this.time >= mark) w.sound.play('step', { at: mark < 1 ? this.at : this.end, k: .35 })
      }
      if (this.time >= clear) this.finish()
      return pause
    }
    return swingDoor(w.sound, car, path, before, false, h, true)
  }

  draw(): void {
    if (!this.rider) return
    const { fig, who } = this.rider, { exit, time, end } = this
    const t = lerp(exit.end, out, ease(time, 0, outside))
    passengerPose(this.car, exit, fig, who, t, this.at.y)
    const l = fig.limbs, rise = ease(time, .59, 1.04), back = ease(time, outside, clear)
    l.turn += rise * .43
    l.nod -= rise * .18
    l.armR = lerp(l.armR, .53, rise)
    l.elbowR = lerp(l.elbowR, 1.14, rise)
    l.outR = lerp(l.outR, .7, rise)
    l.armL = lerp(l.armL, .31, rise)
    l.elbowL = lerp(l.elbowL, 1.24, rise)
    l.outL = lerp(l.outL, .47, rise)
    fig.face.react('argue', time, .1)
    if (time < outside) return
    const stride = strideLength('walk', who.gait, fig.look)
    const distance = Math.hypot(end.x - fig.p.x, end.z - fig.p.z)
    const turn = .61 * ease(time, outside, 1.23)
    fig.q.setFromAxisAngle(up, this.yaw + Math.PI / 2 + turn)
    l.turn -= turn * .55
    fig.p.lerp(end, back)
    l.lean = lerp(l.lean, -.11, ease(back, 0, .22))
    const pace = ease(time, outside, 1.04) * (1 - ease(time, 1.46, clear))
    plantFeet(fig, 'walk', who.gait, -Math.PI * 2 * distance * back / stride, 0, pace)
  }

  private finish(): void {
    if (!this.rider) return
    const { who, fig } = this.rider, { town } = this.w
    fig.shown = false
    this.rider = undefined
    if (this.car.appearance !== this.appearance) return
    // A collision can move the car across the reserved landing. If the
    // driver already stepped down, use their current position to catch
    // the stumble instead of jumping to the end of the walk.
    if (this.time < clear) {
      const spot = point.copy(this.time >= outside ? fig.p : this.end).setY(this.at.y)
      const floor = this.w.walker.find(spot, this.at.y + .21, true) ?? this.w.walker.find(this.end, this.at.y + .21)
      if (floor && floor.distanceToSquared(this.at) > .75 ** 2) this.end.copy(floor).addScaledVector(up, FEET)
    }
    const actor = town.life.streets.motorist(who, this.end, this.yaw + Math.PI / 2 + .61)
    if (!town.pedestrians.includes(actor)) town.pedestrians.push(actor)
    Object.assign(actor.fig.limbs, fig.limbs)
  }

  stop(): void {
    if (!this.taken) return
    if (this.car.appearance === this.appearance) this.car.spec.axles?.input(null)
    this.finish()
  }
}
