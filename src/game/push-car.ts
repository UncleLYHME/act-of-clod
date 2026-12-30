import * as THREE from 'three'
import { CaseSlot } from '../actor/boarding.ts'
import { Reach } from '../actor/reach.ts'
import type { Controls } from '../core/input.ts'
import { clamp, damp, wrap } from '../core/math.ts'
import type { Thing } from '../physics/thing.ts'
import { settleKerb } from '../world/cars/kerb.ts'
import { handbrake } from '../world/cars/vehicle.ts'
import type { FlingWorld } from './fling.ts'
import { petrolCar, stopped, withinReach } from './fuel-stop.ts'
import { JOG } from './stride.ts'
import type { Wish } from './walker.ts'

const centre = new THREE.Vector3(), forward = new THREE.Vector3(), local = new THREE.Vector3()
const q = new THREE.Quaternion(), back = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
const smooth = THREE.MathUtils.smoothstep

function rollable(t: Thing): boolean {
  const a = t.spec.axles
  return !!a?.tank?.empty && !a.wear.missing && petrolCar(t) && t.body.isDynamic()
}

/** Keep the doors available from either side. Only the strip directly
 * behind an empty, upright car offers the tailgate. */
function behind(w: FlingWorld): Thing | undefined {
  const { walker, town } = w
  if (!walker.grounded) return
  for (const car of town.parked) {
    if (!rollable(car)) continue
    centre.copy(car.body.translation())
    if (centre.distanceToSquared(walker.pos) > 3.6 ** 2 || !stopped(car)) continue
    q.copy(car.body.rotation())
    local.subVectors(walker.pos, centre).applyQuaternion(q.invert())
    if (Math.abs(local.x) > .95 || Math.abs(local.y) > .56 || local.z > -1.91 || local.z < -3.33) continue
    if (withinReach(w, walker.pos, centre, car)) return car
  }
}

/** The wheels carry the weight. The walker's feet follow the rear edge,
 * with limited acceleration so parking stops, grades and impacts win. */
export class PushCar {
  private readonly w: FlingWorld
  private readonly left = new Reach()
  private readonly right = new Reach()
  private readonly caseSlot = new CaseSlot()
  private nearby?: Thing
  private car?: Thing
  private trip = 0
  private releasing = false
  private caseLeft = false
  private time = 0
  private weight = 0
  private speed = 0
  private effort = 0
  private steer = 0
  private brake = false
  private kerb = 0
  heading?: number

  constructor(w: FlingWorld) {
    this.w = w
    this.left.brace = true
    this.left.other = this.right
    this.right.side = 'R'
  }

  get busy(): boolean { return !!this.car }
  get action(): 'Push' | 'Let go' | undefined {
    if (!this.releasing) return this.car ? 'Let go' : this.nearby ? 'Push' : undefined
  }

  control(c: Controls, free: boolean): boolean {
    this.nearby = free && !this.car && !c.flop && !c.tantrum && !c.tow ? behind(this.w) : undefined
    if (!this.car) {
      if (!this.nearby || !c.use) return false
      this.car = this.nearby
      this.trip = this.car.appearance
      this.caseLeft = this.w.doll.carryingLeft
      this.nearby = undefined
    } else if (c.tantrum || c.tow) {
      this.stop()
      return true
    } else if (c.use) this.releasing = true
    this.steer = c.x
    this.effort = c.y
    this.brake = c.jumpHeld || c.flop
    return true
  }

  stop(): undefined {
    const car = this.car
    if (car && this.trip === car.appearance && car.spec.axles?.parked && !car.spec.axles.occupied) handbrake(car, true)
    this.nearby = this.car = this.heading = undefined
    this.weight = this.kerb = this.time = this.speed = 0
    this.releasing = false
  }

  step(h: number): Wish | undefined {
    const car = this.car
    if (!car) return
    const { walker: me, physics } = this.w
    const { body } = car, wheels = car.spec.axles!
    if (this.trip !== car.appearance || !rollable(car) || !me.grounded || me.recovering) return this.stop()
    centre.copy(body.translation())
    q.copy(body.rotation())
    forward.set(0, 0, 1).applyQuaternion(q).setY(0).normalize()
    const { x, z } = forward, facing = Math.atan2(x, z), gap = wheels.truck ? 2.44 : 2.235
    const dx = centre.x - gap * x - me.pos.x, dz = centre.z - gap * z - me.pos.z
    const miss = Math.hypot(dx, dz), v = body.linvel(), spin = body.angvel()
    this.time += h
    if (Math.abs(me.pos.y - centre.y) > .56 || Math.hypot(v.x, v.z) > 3.15 || Math.abs(v.y) > 2.4 ||
      Math.abs(spin.y) > 1.6 || miss > (this.weight ? .34 : 1.52) || !this.weight && this.time > 1.3) return this.stop()
    this.heading = Math.atan2(x, -z)
    if (this.releasing) {
      this.weight = Math.max(0, this.weight - 3.5 * h)
      if (!this.weight) return this.stop()
    } else if (this.weight || miss < .058 && Math.abs(wrap(facing - me.yaw)) < .16) {
      if (!this.weight) {
        if (!withinReach(this.w, me.pos, centre, car)) return this.stop()
        handbrake(car, false)
        body.wakeUp()
        physics.free(car)
      }
      this.weight = Math.min(1, this.weight + 2.87 * h)
    }
    let turn = 0, lateral = 0
    if (this.weight) {
      const push = this.brake || this.weight < 1 ? 0 : this.effort
      const speed = v.x * x + v.z * z
      const top = push < 0 ? 1.26 : wheels.truck ? 1.79 : 2.31
      const force = this.brake || this.releasing ? 11 : !push || speed * push < 0 ? 6.5 : wheels.truck ? 2.6 : 3.63
      // Get a stationary tyre rolling even while the solver still has
      // its parking friction. Don't keep accelerating on a steep grade.
      const start = push ? 8 * (1 - smooth(Math.abs(speed), .17, .61)) : 0
      const limit = (force * Math.sqrt(me.grip) + start) * h
      this.speed = speed + clamp(top * push - speed, -limit, limit)
      // When the heels pause at a kerb, the arms cannot push air.
      // Take up the slack before resuming, or let go at a hard stop.
      const lag = dx * x + dz * z
      if (lag * this.speed > 0) this.speed *= 1 - smooth(Math.abs(lag), .081, .27)
      turn = damp(spin.y, -this.speed * Math.tan(this.steer * .61) / wheels.base, 9, h)
      lateral = damp(v.x * z - v.z * x, turn * wheels.base * .5, 15, h)
      if (push) this.w.blame.push(car)
      body.setAngvel({ x: spin.x, y: turn, z: spin.z }, true)
      body.setLinvel({ x: x * this.speed + z * lateral, y: v.y, z: z * this.speed - x * lateral }, true)
      this.kerb = settleKerb(physics, car, h, this.kerb)
    }
    // Add the tangential velocity at the tailgate so the player steps
    // round the corner without lagging a whole arm's length behind.
    const follow = this.weight ? 14 : Math.min(12, Math.sqrt(44 * Math.sqrt(me.grip) / Math.max(.01, miss)))
    const across = lateral - gap * turn
    const jog = JOG * (1 - Math.max(...me.limp) * .25)
    return { x: (follow * dx + this.speed * x + across * z) / jog, z: (follow * dz + this.speed * z - across * x) / jog,
      facing, jump: false, run: 0, pose: null, squat: wheels.truck ? 0 : this.weight * .33 }
  }

  get slot(): CaseSlot | undefined {
    if (this.weight && this.w.doll.carrying) {
      this.caseSlot.back(this.weight, this.caseLeft)
      return this.caseSlot
    }
  }

  get reach(): Reach | undefined {
    if (!this.car || !this.weight) return
    const { body, spec: { axles } } = this.car
    centre.copy(body.translation())
    q.copy(body.rotation())
    this.left.lean = (axles!.truck ? .23 : .37) + .14 * Math.max(0, this.speed) / 2.31
    for (const hand of [this.left, this.right]) {
      hand.weight = smooth(this.weight, 0, .92)
      hand.align = hand.weight
      hand.curl = this.speed < -.01 ? .5 : 0
      hand.at.set(hand === this.left ? .327 : -.327, axles!.truck ? .42 : .238, axles!.truck ? -1.973 : -1.78)
        .applyQuaternion(q).add(centre)
      hand.frame.copy(q).multiply(back)
    }
    return this.left
  }
}
