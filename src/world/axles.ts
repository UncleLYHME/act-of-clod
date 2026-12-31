import * as THREE from 'three'
import { reversing, Signals } from './cars/signals.ts'
import { CarDoor } from './car-door.ts'
import { Bumper, hub } from './cars/parts.ts'
import { Cover, cargoDoor, liftgate, serviceFlap } from './cars/covers.ts'
import { bonnet } from './cars/bonnet.ts'
import { Headlamp } from './cars/lenses.ts'
import type { Supply } from '../rules/nitrous.ts'
import type { RoofRack } from './cars/luggage.ts'
import type { Taximeter } from './taxi/meter.ts'
import { Wear } from './cars/wear.ts'
import type { Tank } from './cars/tank.ts'
import { damp, clamp } from '../core/math.ts'
import { carPart } from './cars/views.ts'
import { roadWheel } from './cars/wheel.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape, ThingSpec } from '../physics/thing.ts'

export { roadWheel }

/** Positive local Z is forwards. The wheels on the inside of a corner travel less far. */
export class Axles {
  readonly root = new THREE.Group()
  /** Include roof racks and taxi signs in the clearance under a roller. */
  roof: number
  rack?: RoofRack
  meter?: Taximeter
  tank?: Tank
  nitrous?: Supply
  trackDial = false
  paint = 0
  factoryWing?: THREE.Mesh
  spoiler?: THREE.Mesh
  readonly chassis: THREE.Object3D
  readonly contacts: Shape[] = []
  readonly doors: CarDoor[] = []
  lid?: THREE.Mesh
  readonly covers: Cover[] = []
  /** A car with its own tyre physics, available to the player between drives. */
  parked = false
  /** Reserve the lane during entry without starting a parked engine. */
  boarding = false
  /** A seated player without the ignition still occupies the traffic lane. */
  riding = false
  fit(paint: number, cap = paint, taxi = false, tag = 'L8', round = false, cargo = false): this {
    this.paint = paint
    for (const s of [-1, 1]) this.doors.push(new CarDoor(this.chassis, this.root, s, this.truck, paint, cap, taxi))
    if (!this.truck) {
      for (const s of [1, -1]) this.doors.push(new CarDoor(this.chassis, this.root, s, false, paint, cap, taxi, true))
      this.lid = bonnet(paint, taxi)
      this.covers.push(new Cover(this.root, this.lid, 'hood'), new Cover(this.root, liftgate(paint, tag), 'boot'))
    } else if (!round) {
      this.covers.push(new Cover(this.root, serviceFlap(paint), 'hood', 0, true))
      if (cargo) for (const s of [-1, 1]) this.covers.push(new Cover(this.root, cargoDoor(paint, s), 'cargo', s))
    }
    for (const c of this.covers) {
      this.chassis.add(c.leaf)
      if (c.motor) this.chassis.add(c.motor)
    }
    return this
  }
  readonly base: number
  readonly truck: boolean
  readonly radius: number
  readonly wear = new Wear()
  readonly bumpers: readonly Bumper[]
  /** Secured loads, in their own frames on the chassis. */
  readonly cargo: THREE.Mesh[] = []
  stripes?: THREE.Mesh
  readonly lamps: readonly Headlamp[]
  readonly hubs: THREE.Mesh[] = []
  private readonly wheels: THREE.Mesh[] = []
  readonly stop: THREE.Mesh
  readonly tail: THREE.Mesh
  readonly reverse: THREE.Mesh
  private lights = false
  private manual: boolean | null = null
  private nose = 0
  private sway = 0
  private pitchRate = 0
  private rollRate = 0
  private previous = 0
  private lit = 0
  /** Time before the windscreen dries after a soaking. */
  wet = 0
  /** Driver's instruments, read alongside the wheel angle. */
  kph = 0
  mph = false
  revs = 0
  horn = 0
  /** Seconds since the latch broke free. Negative while shut. */
  glovebox = -1
  readonly signals: Signals
  private angle = 0
  private driver: number | null = null

  constructor(chassis: THREE.Object3D, truck: boolean, round = false, tag = 'L8', paint?: number) {
    this.chassis = chassis
    this.truck = truck
    this.roof = truck ? 1.39 : 1.08
    this.root.userData.stir = 0
    this.radius = truck ? 0.38 : 0.34
    this.base = truck ? 2.5 : 2.2
    this.lamps = [-1, 1].map(e => new Headlamp(e, truck, round))
    for (const lamp of this.lamps) {
      lamp.fit(this.wear)
      chassis.add(lamp.frame)
    }
    this.bumpers = [new Bumper(true, truck, tag, round ? paint : undefined), new Bumper(false, truck, tag)]
    for (const bumper of this.bumpers) chassis.add(bumper.mesh, bumper.exposed)
    const y = truck ? -0.45 : -0.34
    for (const e of [-1, 1]) for (const z of truck ? [-1.25, 1.25] : [-1.08, 1.12]) {
      const tyre = roadWheel(this.radius)
      tyre.position.set(e * (truck ? 0.902 : 0.812), y, z)
      this.root.add(tyre)
      this.wheels.push(tyre)
      const disc = hub(e, truck)
      disc.position.copy(tyre.position)
      disc.visible = false
      this.hubs.push(disc)
      this.root.add(disc)
      // Rounded contacts inset from the sides keep the bumper clear of kerbs.
      this.contacts.push({ kind: 'ball', r: this.radius, at: [e * (truck ? 0.68 : 0.62), y, z] })
    }
    const back = truck ? -1.92 : -1.74
    this.tail = carPart('rear running lights:' + truck, b => {
      for (const e of [-1, 1]) {
        b.box(.187, truck ? .269 : .102, .016, e * (truck ? .795 : .63), truck ? .218 : .107, back - .056, 0xc11723, LOOK.glow, .007)
      }
    })
    this.tail.visible = this.tail.castShadow = false
    this.stop = carPart(`brake${truck}`, b => {
      for (const e of [-1, 1]) b.box(0.184, truck ? 0.25 : 0.097, 0.027, e * (truck ? 0.795 : 0.63), truck ? 0.218 : 0.107, back - 0.062, 0xff3626, LOOK.lamp, 0.01)
      b.box(0.505, 0.033, 0.027, 0, truck ? 1.286 : 0.945, truck ? -1.932 : -1.124, 0xff4639, LOOK.lamp, 0.01)
    })
    this.reverse = carPart(`reverse${truck}`, b => {
      for (const e of [-1, 1]) reversing(b, e, truck, true)
    })
    this.signals = new Signals(truck, round)
    this.stop.castShadow = this.reverse.castShadow = false
    chassis.add(...this.signals.bulbs)
    chassis.add(this.stop, this.reverse, this.tail)
    this.root.add(chassis)
    this.reset()
  }

  get braking(): boolean { return this.stop.visible }
  get backing(): boolean { return this.reverse.visible }
  get occupied(): boolean { return this.driver !== null }
  get steer(): number { return this.driver ?? this.angle }
  get tyres(): readonly THREE.Mesh[] { return this.wheels }
  get headlights(): boolean { return this.lights }

  /** Each journey starts on automatic. Flipping the switch takes over
   * until the ignition is turned off, even in rain or darkness. */
  switchLights(): void {
    if (!this.occupied) return
    this.manual = !this.lights
    this.illuminate(this.manual)
  }

  automatic(running: boolean, dim: boolean): void {
    this.illuminate(running && (this.manual ?? dim))
  }

  illuminate(on: boolean): void {
    if (this.lights === on) return
    this.lights = on
    this.tail.visible = on
    for (const lamp of this.lamps) lamp.light(on)
    this.root.userData.stir++
  }

  /** Loose panels swing shut as the car pulls away. */
  shut(h: number): void {
    for (const door of this.doors) if (door.angle) door.pose(Math.max(0, door.angle - 4 * h))
    for (const c of this.covers) if (c.angle) c.pose(Math.max(0, c.angle - 4 * h))
  }

  reset(): void {
    this.boarding = this.riding = false
    if (this.tank) this.tank.litres = this.tank.initial
    this.manual = null
    this.illuminate(false)
    for (const door of this.doors) door.pose(0)
    for (const panel of this.covers) panel.pose(0)
    this.wet = this.kph = this.revs = this.horn = 0
    this.clearWarning()
    this.previous = this.angle = this.lit = 0
    this.nose = this.sway = this.pitchRate = this.rollRate = 0
    this.chassis.rotation.set(0, 0, 0)
    this.driver = null
    this.stop.visible = this.reverse.visible = false
    for (const wheel of this.wheels) wheel.rotation.set(0, 0, 0, 'YXZ')
    this.root.userData.stir++
  }

  /** Acceleration in local +Z and +X, in m/s². Braking dips the nose,
   * a turn loads the outer springs. Limit travel at the tightest wheel arch. */
  load(forward: number, side: number): void {
    const pitch = clamp(-forward * 0.0027, -0.039, 0.039)
    const roll = clamp(side * (this.truck ? 0.0054 : 0.0046), -0.051, 0.051)
    const k = Math.max(1, (Math.abs(pitch) * (this.base / 2 + 0.02) + Math.abs(roll)) / 0.055)
    this.nose = pitch / k
    this.sway = roll / k
  }

  /** A short alarm. Flashers are independent of the actual brake lights. */
  warn(): boolean { return !this.occupied && this.signals.warn() }
  distress(): void { this.signals.distress() }
  clearWarning(): void {
    this.signals.reset()
    this.root.userData.stir++
  }

  /** Damped springs, at the physics rate. No fresh load (e.g. mid-air,
   * parked or just abandoned) lets the suspension return to rest. */
  settle(h: number, calm = false): void {
    this.wear.step(h)
    if (this.rack?.step(h)) this.root.userData.stir++
    if (this.glovebox >= 0 && this.glovebox < 1) this.glovebox = Math.min(1, this.glovebox + h)
    for (const bar of this.bumpers) if (bar.step(h)) this.root.userData.stir++
    if (this.wet > 0) this.wet = Math.max(0, this.wet - h)
    if (this.signals.step(h, this.occupied, calm)) this.root.userData.stir++
    const r = this.chassis.rotation
    if (!(r.x || r.z || this.pitchRate || this.rollRate || this.nose || this.sway)) return
    const w = this.truck ? 12 : 15
    this.pitchRate += ((this.nose - r.x) * w * w - 1.36 * w * this.pitchRate) * h
    this.rollRate += ((this.sway - r.z) * w * w - 1.36 * w * this.rollRate) * h
    const x = r.x + this.pitchRate * h, z = r.z + this.rollRate * h
    if (!this.nose && !this.sway && Math.abs(x) + Math.abs(z) + Math.abs(this.pitchRate) + Math.abs(this.rollRate) < 0.0001) {
      r.set(0, 0, 0)
      this.pitchRate = this.rollRate = 0
    } else r.set(x, 0, z)
    this.nose = this.sway = 0
    this.root.userData.stir++
  }

  /** A parked front pair can turn before the car starts moving. */
  input(angle: number | null, brake = false, reverse = false, turn = 0): void {
    this.signals.steer(angle === null || reverse ? 0 : turn)
    if (angle !== null) this.lit = 0
    else {
      this.manual = null
      this.horn = 0
    }
    if (this.stop.visible !== brake || this.reverse.visible !== reverse) this.root.userData.stir++
    this.stop.visible = brake
    this.reverse.visible = reverse
    this.driver = angle
  }

  draw(distance: number, turn: number, dt: number): void {
    if (!dt) return
    if (this.driver === null) {
      // Only traffic has a driver whose pedals we need to infer. A shove
      // can roll an empty car backwards without putting it in reverse.
      if (!this.parked) {
        const speed = distance / dt
        this.lit = this.previous > 1 && (this.previous - speed) / dt > 3.5 ? 0.32 : Math.max(0, this.lit - dt)
        this.previous = speed
        this.input(null, this.lit > 0 && speed >= -0.8, speed < -0.8)
      }
      // Turning the steering wheel back needs a driver or rolling tyres.
      // Keep the actual lock between stepping out and taking the wheel again.
      if (this.parked && Math.abs(distance) < .0001 && Math.abs(turn) < .0001) return
      const aim = Math.abs(distance) > 0.001 ? Math.atan(this.base * turn / distance) : 0
      this.angle = damp(this.angle, clamp(aim, -0.56, 0.56), 15, dt)
    } else this.angle = this.driver
    if (!distance && !turn && Math.abs(this.angle) < 0.0001 && this.wheels[1]?.rotation.y === 0) return
    const tangent = Math.tan(this.angle)
    for (const [i, wheel] of this.wheels.entries()) {
      const x = wheel.position.x
      const angle = wheel.position.z > 0 ? Math.atan(tangent / (1 - x * tangent / this.base)) : 0
      const roll = (distance - x * turn) / (this.radius * Math.cos(angle))
      const bent = this.wear.wheels[i] ?? 0
      const spin = (wheel.rotation.x + roll) % (Math.PI * 2)
      wheel.rotation.set(spin, Math.abs(angle) < .0001 ? 0 : angle, bent * (.135 * Math.sign(x) + .062 * Math.sin(spin)), 'YZX')
      if (bent === 1) this.hubs[i]!.rotation.set(0, angle, .135 * Math.sign(x), 'YXZ')
    }
    this.root.userData.stir++
  }
}

export function rolling(chassis: THREE.Object3D, truck: boolean, paint: number, trim: { cap?: number; taxi?: boolean; round?: boolean; tag?: string; cargo?: boolean } = {}): Pick<ThingSpec, 'object' | 'axles'> {
  const axles = new Axles(chassis, truck, trim.round, trim.tag, paint).fit(paint, trim.cap, trim.taxi, trim.tag, trim.round, trim.cargo)
  return { object: axles.root, axles }
}
