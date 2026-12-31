import * as THREE from 'three'
import { CaseSlot } from '../actor/boarding.ts'
import { onPad } from '../world/layout.ts'
import { BOARD_UP } from '../actor/car-doorway.ts'
import type { Handover } from '../actor/reach.ts'
import { driving, riding, DRIVER_SIZE, SEAT_DROP } from '../actor/steering.ts'
import type { Controls } from '../core/input.ts'
import { clamp, damp } from '../core/math.ts'
import type { Thing } from '../physics/thing.ts'
import type { CarDoor } from '../world/car-door.ts'
import { guide, onBelt } from '../world/wash/cycle.ts'
import { paved } from '../world/ground.ts'
import { carHandle } from './car-handle.ts'
import type { FlingWorld } from './fling.ts'
import { RoadMotion } from './road-motion.ts'
import { SeatChange, nextSeat, seatName, taken } from './seat-change.ts'
import { Transfer } from './transfer.ts'
import { VehicleUse } from './vehicle-use.ts'
import type { Encounters, Footfall } from './walker.ts'
import { clear } from './overlook.ts'

const p = new THREE.Vector3(), q = new THREE.Quaternion(), down = new THREE.Vector3(0, -1, 0)

/** The parked cars keep their ordinary dynamic bodies, including during crashes. */
export class Drive extends RoadMotion {
  transfer: Transfer | null = null
  private leaving = false
  nearSeat = 0
  seatIndex = 0
  changing?: SeatChange
  get passenger(): boolean { return !!this.car && (this.seatIndex !== 0 || !!this.changing) }
  get place(): string { return seatName(this.car ? this.seatIndex : this.nearSeat) }

  private canMove(): boolean {
    const { car, world: { town } } = this
    if (!car || !car.spec.cabin || car.state !== 'home' || this.busy || this.overturned || this.delivered > 0 ||
        town.lift.busy || this.honk.reach || car.spec.axles?.wear.recovering || car.spec.burning?.() ||
        onBelt(car.body.translation()) || car.spec.axles?.meter && town.districts.taxi.busy) return false
    const v = car.body.linvel(), w = car.body.angvel()
    return Math.hypot(v.x, v.y, v.z) < .38 && Math.hypot(w.x, w.y, w.z) < .32
  }

  /** The same stopped and upright requirement as crossing the cabin. */
  get canTune(): boolean {
    const { car } = this
    return !!car && !this.passenger && !this.intent.pending && onPad(car.body.translation()) &&
      this.grounded && this.pedals === 'ready' && !car.spec.axles?.wear.damaged && this.canMove()
  }

  get canBoost(): boolean {
    const { car, world: { walker: { vel, yaw } } } = this
    if (!car?.spec.axles?.nitrous || this.pedals !== 'ready' || this.overturned) return false
    const speed = vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw)
    return !!this.supply(car, speed, car.body.translation())
  }

  get next(): number | undefined {
    if (!this.canMove()) return
    const car = this.car!
    return nextSeat(car.spec.cabin!.seats.length, this.seatIndex, i => taken(this.world, car, i))
  }

  private moveSeat(to?: number): void {
    const { car, world: { town, sound } } = this
    this.intent.clear()
    if (to === undefined || !car?.spec.cabin?.seats[to] || !this.canMove() || taken(this.world, car, to)) {
      sound.play('denied')
      return
    }
    if (to === this.seatIndex) return
    this.changing = new SeatChange(car.spec.cabin, this.seatIndex, to)
    if (!this.seatIndex) town.takeWheel(null)
    car.spec.axles!.riding = true
    this.honk.reset()
    sound.play('swish', { at: this.world.walker.pos, k: .44 })
  }
  readonly intent = new VehicleUse()
  get busy(): boolean { return this.leaving || !!this.transfer || !!this.changing }
  private warning = 0
  trapped = false
  get blocked(): boolean { return this.warning > 0 }
  get wheel(): number | undefined {
    if (this.passenger || this.transfer && !this.transfer.leaving && this.transfer.path.door.seat !== 0) return
    return (this.transfer ? this.transfer.atWheel : this.car) ? this.angle : undefined
  }
  get release(): number {
    return this.passenger || this.transfer || this.honk.gripping ? 0 : this.car?.spec.axles?.wear.flinch ?? 0
  }
  get scale(): number { return this.transfer?.path.scale ?? (this.car ? DRIVER_SIZE : 1) }
  private readonly slot = new CaseSlot()
  get stowed(): CaseSlot | undefined {
    if (this.transfer) return this.transfer.path.stowed
    const seat = this.car?.spec.cabin?.seats[this.seatIndex]?.at, at = this.changing?.at
    if (seat && this.world.doll.carrying) return this.slot.place(!!this.car?.spec.axles?.truck, seat,
      at?.x ?? seat[0], at?.y ?? seat[1] - SEAT_DROP, at?.z ?? seat[2])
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
  private horn = 0
  private delivered = 0
  get securing(): boolean { return this.delivered > 0 && !this.world.town.lift.busy }
  /** The lift and taxi stop hold the car themselves. A lost axle
   * still leaves the brakes available while the wreck rolls. */
  get pedals(): 'held' | 'brake' | 'ready' {
    const { town } = this.world, axle = this.car?.spec.axles
    if (!this.car || this.passenger || this.busy || this.delivered > 0 || town.lift.busy || axle?.meter && town.districts.taxi.busy) return 'held'
    return axle && (axle.wear.missing >= 2 || axle.tank?.empty) ? 'brake' : 'ready'
  }
  private resting = 0
  get engine(): number | undefined { return this.passenger || this.transfer || this.car?.spec.axles?.tank?.empty ? undefined : this.revs }
  private readonly pass: Handover

  constructor(world: FlingWorld, pass: Handover) {
    super(world)
    this.pass = pass
  }

  get gear(): string {
    const { vel, yaw } = this.world.walker
    const v = vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw)
    if (this.brake || v * this.gas < -0.6) return 'Brake'
    if (Math.abs(v) < 0.25 && !this.gas && !this.boosting) return 'N'
    if (this.car?.spec.axles?.tank?.empty) return 'N'
    return v < -0.25 || this.gas < 0 ? 'R' : 'D'
  }

  get overturned(): boolean {
    if (!this.car) return false
    const { x, z } = this.car.body.rotation()
    return 1 - 2 * (x * x + z * z) < BOARD_UP
  }

  /** Call from the driver's seat or from beside the last car driven. */
  get stranded(): Thing | undefined {
    const car = this.car ?? this.world.town.lastDriven
    const { lift } = this.world.town
    if (!car || this.passenger && !this.overturned || car.state !== 'home' || this.busy || this.delivered > 0 || lift.busy ||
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

  private seat(car: Thing, index = 0): void {
    this.seatIndex = index
    this.changing = undefined
    car.spec.axles!.riding = index !== 0
    this.trapped = false
    this.intent.clear()
    this.honk.reset()
    this.kerb = this.hung = this.horn = this.resting = 0
    this.car = car
    this.steer = clamp(this.angle / (.57 * (car.spec.motor?.lock ?? 1)), -1, 1)
    this.revs = this.last = this.ratio = this.skid = this.wash = this.spray = this.slip = this.gas = this.grinding = 0
    this.boost = this.boosting = this.brake = this.grounded = this.afloat = false
    if (this.passenger) return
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

  control(c: Controls, dt: number, heading: number, best: number, preferred?: CarDoor): boolean {
    const { walker, town, sound } = this.world
    this.warning -= dt
    if (this.changing) return true
    if (this.transfer) {
      if (this.transfer.approaching && (c.use || c.flop || c.tantrum)) {
        this.stop()
        return false
      }
      return true
    }
    if (!this.car) {
      const offer = carHandle(this.world, heading, best, preferred)
      this.nearby = offer?.car ?? null
      this.nearSeat = offer?.seat ?? 0
      if (!this.intent.accept(this.nearby, false, c, this.nearSeat) || !this.nearby) {
        if (this.intent.pending && this.entry === 'Steal') town.life.traffic.wait(this.intent.pending.car, .18)
        return false
      }
      this.angle = this.nearby.spec.axles?.steer ?? 0
      this.transfer = Transfer.choose(this.world, this.nearby, false, this.angle, this.nearSeat)
      if (!this.transfer) {
        sound.play('denied')
        this.warning = 1.6
        return false
      }
      this.warning = 0
      this.nearby = null
      return true
    }
    if (!this.leaving && !c.use && (c.panel || (c.seat ?? -1) >= 0)) {
      this.moveSeat(c.panel ? this.next : c.seat)
      if (this.changing) return true
    }
    if (!this.leaving && this.intent.accept(this.car, true, c, this.seatIndex)) {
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
      this.transfer = Transfer.choose(this.world, this.car, true, this.angle, this.seatIndex)
      if (this.transfer?.path.door.seat === 1 && taxi?.hired === this.car) {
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
        if (!this.passenger) this.car.spec.axles?.input(this.angle, true)
        return true
      }
      if (!tipped && (this.car.spec.axles?.wear.missing || !this.wheelsDown(this.car)) && this.exit()) return true
      sound.play('denied')
      this.trapped = true
      this.warning = 1.6
    }
    if (this.passenger) return true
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
    this.boost = !!c.boost && this.pedals === 'ready' && !tipped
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
    this.boost = this.boosting = false
    this.changing = undefined
    if (this.car?.spec.axles) this.car.spec.axles.riding = false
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
      if (car.spec.axles) car.spec.axles.riding = false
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
        this.seat(change.car, change.path.door.seat)
      } else if (result === 'walking') {
        this.trapped = false
        this.pass.resume(change.path.left)
        change.car.spec.axles!.riding = false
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
    if (car.state !== 'home') {
      this.changing = undefined
      this.exit()
      return
    }
    if (this.changing) {
      this.changing.step(h)
      if (this.changing.done) this.seat(car, this.changing.to)
    } else if (!this.passenger) this.advance(car, h, this.leaving)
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
    if (!this.passenger && dt > 0) this.feedback(dt, Math.hypot(walker.vel.x, walker.vel.z), q)
    const seat = car.spec.cabin?.seats[this.seatIndex]
    if (car.spec.axles) {
      car.spec.axles.kph = 3.6 * Math.hypot(walker.vel.x, walker.vel.z)
      car.spec.axles.revs = this.passenger ? 0 : this.revs
      car.spec.axles.horn = this.honk.down
      q.multiply(car.spec.axles.chassis.quaternion)
    }
    if (seat) {
      const pose = (i: number) => i ? riding(i > 1) :
        driving(this.angle, car.spec.cabin!.seats[0]!.at, !!car.spec.axles?.truck, this.honk, car.spec.axles?.wear, this.release)
      const slide = this.changing
      if (slide) p.copy(slide.at)
      else p.set(...seat.at).addScaledVector(down, SEAT_DROP)
      ragdoll.place(p.applyQuaternion(q).add(walker.pos), q, slide ? slide.pose(pose(slide.from), pose(slide.to)) : pose(this.seatIndex))
    }
  }
}
