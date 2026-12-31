import * as THREE from 'three'
import { HornPress } from '../actor/horn.ts'
import { clamp, damp } from '../core/math.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { shallows, TIDE } from '../world/harbour/chart.ts'
import { onBelt } from '../world/wash/cycle.ts'
import { burst } from '../rules/nitrous.ts'
import { MOTORS, power, rpm, shift } from '../world/cars/motors.ts'
import { settleKerb } from '../world/cars/kerb.ts'
import type { FlingWorld } from './fling.ts'
import { scrape } from './scrape.ts'

const p = new THREE.Vector3(), q = new THREE.Quaternion(), forward = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0)
const inverted = ({ x, z }: Pick<THREE.Quaternion, 'x' | 'z'>): boolean => 1 - 2 * (x * x + z * z) < .45

/** Tyre forces and the engine, road and impact feedback they produce.
 * Only the person in the driver's seat can apply these to the chassis. */
export class RoadMotion {
  car: Thing | null = null
  protected angle = 0
  protected gas = 0
  protected brake = false
  protected boost = false
  boosting = false
  protected grounded = false
  protected slip = 0
  protected skid = 0
  protected spray = 0
  protected grinding = 0
  protected wash = 0
  protected afloat = false
  readonly honk = new HornPress()
  protected quiet = 0
  protected last = 0
  protected ratio = 0
  protected hung = 0
  protected kerb = 0
  revs = 0
  protected readonly ray = new RAPIER.Ray(p, down)
  protected readonly world: FlingWorld

  constructor(world: FlingWorld) { this.world = world }

  get inverted(): boolean { return !!this.car && inverted(this.car.body.rotation()) }

  /** The controls and every physics step use the same interlocks. A
   * bump can take a wheel off or carry the car into water between frames. */
  protected supply(car: Thing, speed: number, at: { x: number; y: number; z: number }) {
    const a = car.spec.axles
    if (!a?.nitrous?.charge || !this.grounded || this.gas < 0 || speed < -.05 || a.tank?.empty ||
        a.wear.engine >= .35 || a.wear.missing || a.wear.recoil || car.spec.burning?.() ||
        onBelt(at) || at.y < TIDE + .63 && shallows(at.x, at.z)) return
    return a.nitrous
  }

  protected advance(car: Thing, h: number, leaving: boolean): void {
    this.boosting = false
    const body = car.body
    q.copy(body.rotation() as THREE.Quaternion)
    if (this.world.town.garages.guide(car, h, this.brake, leaving)) {
      this.grounded = false
      car.spec.axles?.load(0, 0)
      return
    }
    // A ray through an inverted axle can touch the road through the
    // roof. Let the car tumble freely until it can land on its tyres.
    if (inverted(q)) {
      this.grounded = false
      this.gas = this.slip = this.kerb = this.hung = 0
      this.honk.reset()
      car.spec.axles?.load(0, 0)
      return
    }
    this.grounded = this.wheelsDown(car)
    this.hung = this.grounded ? 0 : this.hung + h
    this.kerb = this.grounded ? settleKerb(this.world.physics, car, h, this.kerb) : 0
    if (!this.grounded) return
    const motor = car.spec.motor ?? MOTORS.family
    const base = car.spec.axles?.base ?? 2.2
    forward.set(0, 0, 1).applyQuaternion(q).setY(0).normalize()
    const v = body.linvel(), speed = v.x * forward.x + v.z * forward.z
    const pos = body.translation(), fording = pos.y < TIDE + .63 && shallows(pos.x, pos.z)
    const belt = onBelt(pos)
    const grip = Math.sqrt(this.world.walker.grip), stop = this.brake || speed * this.gas < 0
    const pedal = this.brake ? 1 : Math.abs(this.gas)
    const { wear, tank } = car.spec.axles!
    const bottle = this.boost && !leaving && !this.brake ? this.supply(car, speed, pos) : undefined
    const bite = (1 - .41 * wear.drag) * (1 - .89 * clamp(wear.recoil * 4))
    const demand = wear.missing >= 2 || this.brake ? 0 : this.gas * wear.power
    if (tank && !tank.empty) {
      const low = tank.low
      tank.burn(h, speed, bottle ? wear.power : demand)
      if (tank.empty || !low && tank.low) this.world.sound.play('ding', { at: pos })
    }
    // The bottle can run out partway through a physics step. Give the
    // last drop its share of torque and coast back to the normal governor.
    const seconds = bottle && !tank?.empty ? this.world.nitrous.feed(bottle, h) : 0
    this.boosting = seconds > 0
    const pushed = seconds ? power(burst(motor), seconds, Math.max(0, speed), wear.power, false, grip * bite, false, false) : speed
    const next = seconds === h ? pushed : power(motor, h - seconds, pushed, demand, this.brake, grip * bite, belt, fording, tank?.empty)
    const yaw = next * Math.tan(this.angle + wear.pull) / base
    // Turn about the rear axle at parking speeds. The tyres can only pull the
    // velocity into line so quickly, especially on ice.
    const lateral = v.x * forward.z - v.z * forward.x
    const slide = damp(lateral, yaw * base * 0.5, (2.5 + 15.5 * this.world.walker.grip) * bite, h)
    car.spec.axles?.load((next - speed) / h, (slide - lateral) / h)
    this.slip = Math.max(Math.abs(lateral - yaw * base * 0.5), stop ? Math.abs(speed) * 0.32 * pedal : 0)
    body.setLinvel({ x: forward.x * next + forward.z * slide, y: v.y, z: forward.z * next - forward.x * slide }, true)
    const spin = body.angvel()
    body.setAngvel({ x: spin.x, y: damp(spin.y, yaw, (18 + grip * 10) * bite, h), z: spin.z }, true)
  }

  /** Test below both axles. A single ray through the centre lets a car
   * steer while balanced on a bollard or in mid-air halfway over a kerb. */
  protected wheelsDown(car: Thing): boolean {
    const { body, spec: { axles } } = car
    const centre = body.translation() as THREE.Vector3
    q.copy(body.rotation() as THREE.Quaternion)
    if (axles?.wear.missing && axles.wear.missing < 4) {
      for (const tyre of axles.tyres) {
        if (!tyre.visible) continue
        p.copy(tyre.position).applyQuaternion(q).add(centre)
        const floor = this.world.physics.world.castRayAndGetNormal(this.ray, axles.radius + .109, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, body)
        if (floor && floor.normal.y > .4) return true
      }
      return false
    }
    for (let i = 0; i < 2; i++) {
      p.set(0, 0, (i - .5) * (axles?.base ?? 2.2)).applyQuaternion(q).add(centre)
      const floor = this.world.physics.world.castRayAndGetNormal(this.ray, axles?.truck ? .94 : .8, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, body)
      if (floor && floor.normal.y > .4) return true
    }
    return false
  }

  /** Read the tyres once per frame, after contacts and before the camera moves. */
  protected feedback(dt: number, speed: number, q: THREE.Quaternion): void {
    const { walker, sound, rig, particles } = this.world
    this.quiet -= dt
    this.skid -= dt
    this.spray -= dt
    const lost = this.last - speed - 22 * dt
    this.last = speed
    if (lost > 2.4 && this.quiet <= 0) {
      this.quiet = 0.26
      if (!this.car?.spec.axles?.wear.recoil) sound.play('crunch', { at: walker.pos, k: clamp(lost / 12, 0.3, 1) })
      rig.kick(clamp(lost / 20, 0.12, 0.72))
    }
    const motor = this.car?.spec.motor ?? MOTORS.family
    const road = walker.vel.x * Math.sin(walker.yaw) + walker.vel.z * Math.cos(walker.yaw)
    this.ratio = shift(motor, road, this.ratio)
    const throttle = this.boosting ? 1 : this.brake ? 0 : Math.abs(this.gas)
    this.revs = this.car?.spec.axles?.tank?.empty ? 0 : damp(this.revs, rpm(motor, road, this.ratio, throttle), 13, dt)
    const axles = this.car?.spec.axles, { tracks } = this.world.town
    const wetTyres = walker.pos.y < TIDE + .63 && shallows(walker.pos.x, walker.pos.z)
    if (!wetTyres) this.afloat = false
    this.wash -= dt
    if (this.grounded && !wetTyres && axles) tracks.roll(axles, walker.pos, q, speed, this.slip, walker.grip)
    else tracks.leave()
    if (!this.grounded || speed < 2.4) return
    if (wetTyres) {
      if (!this.afloat) {
        this.afloat = true
        this.wash = .21
        sound.play('splash', { at: walker.pos, k: clamp(speed / 13, .41, 1) })
      } else if (this.wash <= 0) {
        this.wash = .441
        sound.play('wash', { at: walker.pos, k: clamp(speed / 15, .31, .71) })
      }
      if (this.spray > 0) return
      this.spray = .116
      for (const side of [-1, 1]) {
        p.set(1.01 * side, -.38, 1.26 * Math.sign(this.gas || 1)).applyQuaternion(q).add(walker.pos)
        this.world.town.harbour.water.wade(p.setY(TIDE), clamp(.52 + speed * .115, .69, 1.88))
      }
      return
    }
    if (this.car && axles?.wear.missing && (this.grinding -= dt) <= 0)
      this.grinding = scrape(this.world, this.car, q, speed) ? .291 : .05
    const snow = walker.grip < 0.2, wet = !snow && (walker.grip < 0.8 || !!axles?.wet), sliding = this.slip > 2.6
    if (sliding && this.skid <= 0) {
      this.skid = 1.05
      sound.play('skid', { at: walker.pos, k: clamp(this.slip / 6, 0.36, 1) })
    }
    if (this.spray > 0 || !(sliding || ((wet || snow) && speed > 5))) return
    this.spray = 0.046
    const van = this.car?.spec.axles?.truck
    for (let side = -1; side <= 1; side += 2) {
      if (axles?.tyres[side < 0 ? 0 : 2]?.visible === false) continue
      p.set(side * (van ? 0.9 : 0.81), van ? -0.72 : -0.6, van ? -1.33 : -1.17).applyQuaternion(q).add(walker.pos)
      particles.burst('puff', p, { n: sliding ? 2 : 1, speed: 0.82, life: wet ? 0.24 : 0.4, size: 0.082 + clamp(speed / 20) * 0.08,
        color: wet ? 0xb4cbe2 : snow ? 0xf1f7ff : 0x817f83, push: { x: walker.vel.x * 0.17, y: wet ? 1.36 : 0.8, z: walker.vel.z * 0.17 } })
    }
  }
}
