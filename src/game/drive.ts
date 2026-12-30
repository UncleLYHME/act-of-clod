import * as THREE from 'three'
import { CaseSlot } from '../actor/boarding.ts'
import { BOARD_UP } from '../actor/car-doorway.ts'
import { HornPress } from '../actor/horn.ts'
import type { Handover } from '../actor/reach.ts'
import { driving, DRIVER_SIZE, SEAT_DROP } from '../actor/steering.ts'
import type { Controls } from '../core/input.ts'
import { clamp, damp } from '../core/math.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { shallows, TIDE } from '../world/harbour/chart.ts'
import { guide, onBelt } from '../world/wash/cycle.ts'
import { MOTORS, power, rpm, shift } from '../world/cars/motors.ts'
import { settleKerb } from '../world/cars/kerb.ts'
import { paved } from '../world/ground.ts'
import { carHandle } from './car-handle.ts'
import type { FlingWorld } from './fling.ts'
import { Transfer } from './transfer.ts'
import { VehicleUse } from './vehicle-use.ts'
import type { Encounters, Footfall } from './walker.ts'
import { clear } from './overlook.ts'
import { scrape } from './scrape.ts'

const p = new THREE.Vector3(), q = new THREE.Quaternion(), forward = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0)
const inverted = ({ x, z }: Pick<THREE.Quaternion, 'x' | 'z'>): boolean => 1 - 2 * (x * x + z * z) < .45

/** The parked cars keep their ordinary dynamic bodies, including during crashes. */
export class Drive {
  car: Thing | null = null
  transfer: Transfer | null = null
  private leaving = false
  readonly intent = new VehicleUse()
  get busy(): boolean { return this.leaving || !!this.transfer }
  private warning = 0
  trapped = false
  get blocked(): boolean { return this.warning > 0 }
  get wheel(): number | undefined {
    return (this.transfer ? this.transfer.atWheel : this.car) ? this.angle : undefined
  }
  get release(): number {
    return this.transfer || this.honk.gripping ? 0 : this.car?.spec.axles?.wear.flinch ?? 0
  }
  get scale(): number { return this.transfer?.path.scale ?? (this.car ? DRIVER_SIZE : 1) }
  private readonly slot = new CaseSlot()
  get stowed(): CaseSlot | undefined {
    if (this.transfer) return this.transfer.path.stowed
    const seat = this.car?.spec.cabin?.seats[0]?.at
    if (seat && this.world.doll.carrying) return this.slot.place(!!this.car?.spec.axles?.truck, seat, seat[0], seat[1] - SEAT_DROP, seat[2])
  }
  get ankles() {
    return this.transfer && !this.transfer.approaching ? this.transfer.path.feet : this.car ? undefined : this.world.walker.ankles
  }
  get entry(): 'Get in' | 'Steal' | null {
    return !this.nearby ? null : this.nearby.spec.axles?.parked ? 'Get in' : 'Steal'
  }
  get action(): 'Exit' | 'Get in' | 'Steal' | null {
    return this.busy ? null : this.car ? 'Exit' : this.entry
  }
  nearby: Thing | null = null
  private steer = 0
  private angle = 0
  private gas = 0
  private brake = false
  private grounded = false
  private slip = 0
  private skid = 0
  private spray = 0
  private grinding = 0
  private wash = 0
  private afloat = false
  private horn = 0
  readonly honk = new HornPress()
  private quiet = 0
  private last = 0
  private ratio = 0
  private delivered = 0
  get securing(): boolean { return this.delivered > 0 && !this.world.town.lift.busy }
  /** The lift and taxi stop hold the car themselves. A lost axle
   * still leaves the brakes available while the wreck rolls. */
  get pedals(): 'held' | 'brake' | 'ready' {
    const { town } = this.world, axle = this.car?.spec.axles
    if (!this.car || this.busy || this.delivered > 0 || town.lift.busy || axle?.meter && town.districts.taxi.busy) return 'held'
    return axle && (axle.wear.missing >= 2 || axle.tank?.empty) ? 'brake' : 'ready'
  }
  private hung = 0
  private resting = 0
  private kerb = 0
  revs = 0
  get engine(): number | undefined { return this.transfer || this.car?.spec.axles?.tank?.empty ? undefined : this.revs }
  private readonly ray = new RAPIER.Ray(p, down)
  private readonly world: FlingWorld
  private readonly pass: Handover

  constructor(world: FlingWorld, pass: Handover) {
    this.world = world
    this.pass = pass
  }

  get gear(): string {
    const { vel, yaw } = this.world.walker
    const v = vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw)
    if (this.brake || v * this.gas < -0.6) return 'Brake'
    if (Math.abs(v) < 0.25 && !this.gas) return 'N'
    if (this.car?.spec.axles?.tank?.empty) return 'N'
    return v < -0.25 || this.gas < 0 ? 'R' : 'D'
  }

  get overturned(): boolean {
    if (!this.car) return false
    const { x, z } = this.car.body.rotation()
    return 1 - 2 * (x * x + z * z) < BOARD_UP
  }

  /** The tyres and horn cut out in a roll, before the car settles for a tow. */
  get inverted(): boolean { return !!this.car && inverted(this.car.body.rotation()) }

  /** Call from the driver's seat or from beside the last car driven. */
  get stranded(): Thing | undefined {
    const car = this.car ?? this.world.town.lastDriven
    const { lift } = this.world.town
    if (!car || car.state !== 'home' || this.busy || this.delivered > 0 || lift.busy ||
      this.car && lift.aligned || car.spec.burning?.()) return
    const { body } = car, wear = car.spec.axles!.wear
    if (!this.car && this.world.walker.pos.distanceToSquared(body.translation() as THREE.Vector3) > 5 ** 2) return
    const v = body.linvel(), spin = body.angvel()
    if (Math.hypot(v.x, v.y, v.z) >= .45 || Math.hypot(spin.x, spin.y, spin.z) >= .36) return
    const upright = body.rotation()
    if (1 - 2 * (upright.x ** 2 + upright.z ** 2) < BOARD_UP)
      return !this.car || this.resting > .1 || body.isSleeping() ? car : undefined
    if (wear.missing || car.spec.axles?.tank?.empty) return car
    // The driving step stops testing the axles once the driver steps out.
    // An intact but beached car can still need help, until it is dislodged.
    if (this.car ? this.hung >= .66 : !this.wheelsDown(car)) return car
  }

  /** A reachable pump only replaces the tow prompt on a roadworthy car. */
  strandedForFuelOnly(car: Thing): boolean {
    const a = car.spec.axles
    return !!a?.tank?.empty && !a.wear.missing &&
      (this.car ? this.grounded && !this.trapped : this.wheelsDown(car))
  }

  private seat(car: Thing): void {
    this.trapped = false
    this.intent.clear()
    this.honk.reset()
    this.kerb = this.hung = this.horn = this.resting = 0
    this.car = car
    this.steer = clamp(this.angle / (.57 * (car.spec.motor?.lock ?? 1)), -1, 1)
    this.revs = this.last = this.ratio = this.skid = this.wash = this.spray = this.slip = this.gas = this.grinding = 0
    this.brake = this.grounded = this.afloat = false
    this.world.town.takeWheel(car)
    car.spec.axles?.input(this.angle)
    this.world.blame.on(car, true)
  }

  /** The flatbed has lowered the car onto the alignment marks. Hand
   * service over to the same lift that a driver can use from the street. */
  unload(car: Thing, at: THREE.Vector3): void {
    const { walker, rig } = this.world
    if (car.spec.axles?.meter) this.world.town.districts.taxi.abandon(car)
    car.body.setTranslation(at, true)
    car.body.setRotation(q.identity(), true)
    car.body.setLinvel(p.set(0, 0, 0), true)
    car.body.setAngvel(p, true)
    car.before.set(0, 0, 0)
    car.sync()
    walker.board()
    this.pass.resume(false)
    this.warning = this.angle = 0
    this.nearby = null
    this.seat(car)
    this.delivered = .62
    this.draw(0)
    rig.cutToDriver = true
  }

  control(c: Controls, dt: number, heading: number, best: number): boolean {
    const { walker, town, sound } = this.world
    this.warning -= dt
    if (this.transfer) {
      if (this.transfer.approaching && (c.use || c.flop || c.tantrum)) {
        this.stop()
        return false
      }
      return true
    }
    if (!this.car) {
      this.nearby = carHandle(this.world, heading, best)
      if (!this.intent.accept(this.nearby, false, c) || !this.nearby) {
        if (this.intent.pending && this.entry === 'Steal') town.life.traffic.wait(this.intent.pending.car, .18)
        return false
      }
      this.angle = this.nearby.spec.axles?.steer ?? 0
      this.transfer = Transfer.choose(this.world, this.nearby, false, this.angle)
      if (!this.transfer) {
        sound.play('denied')
        this.warning = 1.6
        return false
      }
      this.warning = 0
      this.nearby = null
      return true
    }
    if (!this.leaving && this.intent.accept(this.car, true, c)) {
      this.warning = this.delivered = 0
      this.leaving = true
    }
    if (this.leaving) this.honk.release()
    const wear = this.car.spec.axles?.wear, recovering = wear?.recovering
    const taxi = this.car.spec.axles?.meter ? town.districts.taxi : undefined
    const { body } = this.car, spin = body.angvel(), v = body.linvel()
    const tipped = this.overturned
    // Speed alone can look like a stop at the top of a bounce.
    const still = Math.hypot(v.x, v.y, v.z) < .48 && Math.hypot(spin.x, spin.y, spin.z) < .36
    if (!still) this.trapped = false
    this.resting = tipped && still ? this.resting + dt : 0
    const stopped = still && (!tipped || this.resting > .1 || body.isSleeping())
    if (this.leaving && !taxi?.busy && !town.lift.busy && !this.honk.reach && !recovering && stopped) {
      this.leaving = false
      this.transfer = Transfer.choose(this.world, this.car, true, this.angle)
      if (this.transfer?.path.door.side === 1 && taxi?.hired === this.car) {
        // Only the passenger side is clear. The fare gets out first,
        // then recheck the path before sliding across the empty seat.
        this.leaving = taxi.giveWay(this.transfer.at, walker)
        this.transfer = null
        if (this.leaving) return true
      }
      if (this.transfer) {
        body.setLinvel({ x: 0, y: v.y, z: 0 }, true)
        body.setAngvel({ x: spin.x, y: 0, z: spin.z }, true)
        town.handbrake(true)
        this.car.spec.axles?.input(this.angle, true)
        return true
      }
      if (!tipped && (this.car.spec.axles?.wear.missing || !this.wheelsDown(this.car)) && this.exit()) return true
      sound.play('denied')
      this.trapped = true
      this.warning = 1.6
    }
    if (c.headlights && !this.leaving && this.car.spec.axles) {
      this.car.spec.axles.switchLights()
      sound.play('tick', { at: walker.pos, k: this.car.spec.axles.headlights ? .69 : .51 })
    }
    this.horn -= dt
    const tap = !this.leaving && c.tantrum && this.horn <= 0
    if (tap) this.horn = .55
    if (this.honk.step(dt, tap, recovering, !!wear?.cushion) && !town.districts.ices.horn(this.car)) {
      sound.play('horn', { at: walker.pos })
      town.districts.post.horn(this.car)
      if (!town.lift.busy) taxi?.horn(this.car)
      town.life.streets.scare(walker.pos, 8)
    }
    // A sideways drag rarely follows a perfectly horizontal line.
    const held = this.pedals === 'held'
    const speed = walker.vel.length()
    const yaw = walker.yaw, forwardSpeed = walker.vel.x * Math.sin(yaw) + walker.vel.z * Math.cos(yaw)
    const pedal = held || Math.abs(c.y) <= .08 ? 0 : c.y
    const empty = this.car.spec.axles?.tank?.empty
    this.gas = empty && pedal * forwardSpeed >= 0 ? 0 : pedal
    this.brake = held || c.pull || c.flop
    const turn = town.lift.busy ? 0 : this.brake ? -c.x : guide(walker.pos, yaw, forwardSpeed, -c.x)
    this.steer = damp(this.steer, turn, c.x ? 11 : 15, dt)
    // Wash rollers turn the wheels directly, bypassing the steering rack.
    const lock = turn === -c.x ? this.car.spec.motor?.lock ?? 1 : 1
    this.angle = clamp(this.steer * lock * .57 / Math.sqrt(1 + (speed / 6.85) ** 2), -.57, .57)
    this.car.spec.axles?.input(this.angle, this.brake || this.gas * forwardSpeed < -0.6,
      !empty && !this.brake && this.gas < 0 && forwardSpeed < 0.6, held || turn !== -c.x || forwardSpeed < -.6 ? 0 : turn)
    this.world.doll.head.mood = wear?.startled ? 'hurt' : this.brake && walker.vel.lengthSq() > 64 ? 'scream' : wear?.damaged ? 'calm' : 'smug'
    return true
  }

  stop(): void {
    this.intent.clear()
    if (this.car?.spec.axles?.meter) this.world.town.districts.taxi.abandon(this.car)
    this.honk.reset()
    this.transfer?.stop()
    this.transfer = null
    this.leaving = false
  }

  /** Last resort for a destroyed car or an upright wreck high off the road. */
  private exit(): boolean {
    const { walker, physics, sound } = this.world, car = this.car
    if (!car) return false
    const centre = new THREE.Vector3().copy(car.body.translation() as THREE.Vector3)
    // Prefer the pavement. Stay horizontal even when the car has rolled.
    const doors = ([[1.65, 0], [-1.65, 0], [0, -2.7], [0, 2.7]] as const)
      .map(([x, z]) => new THREE.Vector3(x, 0, z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, walker.yaw).add(centre))
    doors.sort((a, b) => Number(paved(b.x, b.z)) - Number(paved(a.x, a.z)))
    for (const door of doors) {
      if (clear(physics, centre, door) < 1) continue
      // Step down beside the car, never onto its roof or a bin by the door.
      const at = walker.find(door, centre.y)
      if (!at || at.distanceTo(door) > 1.5 || clear(physics, centre, p.copy(at).setY(at.y + 0.9)) < 1) continue
      walker.start(at, walker.yaw, false)
      sound.play('carShut', { at })
      this.world.town.takeWheel(null)
      this.honk.reset()
      this.car = this.nearby = null
      this.leaving = false
      return true
    }
    return false
  }

  step(h: number, meet: Encounters): void {
    const change = this.transfer
    if (change) {
      if (change.approaching) this.pass.step(h, false, false)
      const result = change.step(h, meet, this.pass.moving)
      if (!result) return
      this.transfer = null
      const { town } = this.world
      if (result === 'driving') {
        this.seat(change.car)
      } else if (result === 'walking') {
        this.trapped = false
        this.pass.resume(change.path.left)
        town.takeWheel(null)
        this.car = this.nearby = null
      } else {
        change.stop()
        if (result === 'blocked') this.trapped = true
        if (result === 'blocked' || result === 'abort' && this.world.walker.on) {
          this.world.sound.play('denied')
          this.warning = 1.6
        }
        // Keep the driver seated if a collision or blocked landing interrupts an exit.
        if (this.car && (result === 'wreck' || result === 'blocked')) town.handbrake(false)
      }
      return
    }
    const { car } = this
    if (!car) return
    this.delivered = Math.max(0, this.delivered - h)
    const body = car.body
    q.copy(body.rotation() as THREE.Quaternion)
    if (car.state !== 'home') {
      this.exit()
      return
    }
    if (this.world.town.lift.guide(car, h, this.brake, this.leaving)) {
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
    const bite = (1 - .41 * wear.drag) * (1 - .89 * clamp(wear.recoil * 4))
    const demand = wear.missing >= 2 || this.brake ? 0 : this.gas * wear.power
    if (tank && !tank.empty) {
      const low = tank.low
      tank.burn(h, speed, demand)
      if (tank.empty || !low && tank.low) this.world.sound.play('ding', { at: pos })
    }
    const next = power(motor, h, speed, demand, this.brake, grip * bite, belt, fording, tank?.empty)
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
  private wheelsDown(car: Thing): boolean {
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
  private feedback(dt: number, speed: number): void {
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
    this.revs = this.car?.spec.axles?.tank?.empty ? 0 : damp(this.revs, rpm(motor, road, this.ratio, this.brake ? 0 : Math.abs(this.gas)), 13, dt)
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

  draw(dt: number, foot?: Footfall): void {
    if (this.transfer) {
      if (this.transfer.approaching) this.world.walker.draw(dt, foot, undefined, this.transfer.tuck, this.pass)
      else this.transfer.draw()
      return
    }
    const { car } = this, { walker, ragdoll } = this.world
    if (!car) return
    q.copy(car.body.rotation() as THREE.Quaternion)
    walker.pos.copy(car.body.translation() as THREE.Vector3)
    // On the very first throttle step the body can wake after the list
    // of moving things was sampled. Seat and wheel need this same pose.
    car.carried(walker.pos, q)
    walker.vel.copy(car.body.linvel() as THREE.Vector3)
    walker.yaw = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x ** 2 + q.y ** 2))
    if (dt > 0) this.feedback(dt, Math.hypot(walker.vel.x, walker.vel.z))
    const seat = car.spec.cabin?.seats[0]
    if (car.spec.axles) {
      car.spec.axles.kph = 3.6 * Math.hypot(walker.vel.x, walker.vel.z)
      car.spec.axles.revs = this.revs
      car.spec.axles.horn = this.honk.down
      q.multiply(car.spec.axles.chassis.quaternion)
    }
    if (seat) {
      const pose = driving(this.angle, seat.at, !!car.spec.axles?.truck, this.honk, car.spec.axles?.wear, this.release)
      ragdoll.place(p.set(...seat.at).addScaledVector(down, SEAT_DROP).applyQuaternion(q).add(walker.pos), q, pose)
    }
  }
}
