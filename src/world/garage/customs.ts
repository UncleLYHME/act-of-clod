import * as THREE from 'three'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import { Bill, fitMotor, optionsFor, type Fit, type Tuning, type TypeOfCar } from '../../rules/tuning.ts'
import type { Axles } from '../axles.ts'
import { engine } from '../cars/bays.ts'
import { carPart } from '../cars/views.ts'
import { bottle } from '../cars/nitrous.ts'
import { roadWheel } from '../cars/wheel.ts'
import type { Town } from '../town.ts'

/** Match the original enamel and its recessed band in Batch's packed
 * linear colour. Leave the glass, lights, trim and liveries intact. */
function packed(colour: number, light: number): number[] {
  return new THREE.Color(colour).multiplyScalar(light).toArray().map(n => Math.round(Math.fround(n) * 65535))
}

class Finish {
  private readonly base: THREE.BufferGeometry
  private readonly mesh: THREE.Mesh
  private readonly coat: (g: THREE.BufferGeometry) => void
  private readonly masks: { light: number; offsets: number[] }[] = []
  private painted?: THREE.BufferGeometry
  constructor(a: Axles, mesh: THREE.Mesh) {
    this.mesh = mesh
    this.base = mesh.geometry
    const bumper = a.bumpers.find(b => b.mesh === mesh)
    this.coat = surface => bumper ? bumper.respray(surface) : this.mesh.geometry = surface
    const { array, itemSize } = this.base.getAttribute('color')
    for (const light of a.truck ? [1, .82] : [1]) {
      const [r, g, b] = packed(a.paint, light)
      const offsets: number[] = []
      for (let i = 0; i < array.length; i += itemSize) {
        if (array[i] === r && array[i + 1] === g && array[i + 2] === b) offsets.push(i)
      }
      if (offsets.length) this.masks.push({ light, offsets })
    }
  }

  spray(colour?: number): void {
    if (!this.masks.length) return
    if (colour === undefined) {
      this.coat(this.base)
      this.painted?.dispose()
      this.painted = undefined
      return
    }
    // A single buffer per pressing, no matter how often the player tries a colour.
    const surface = this.painted ??= this.base.clone()
    const attr = surface.getAttribute('color')
    for (const { light, offsets } of this.masks) {
      const rgb = packed(colour, light)
      for (const i of offsets) attr.array.set(rgb, i)
    }
    attr.needsUpdate = true
    this.coat(surface)
  }
}

function spoiler(a: Axles, style?: string): void {
  if (a.factoryWing) a.factoryWing.visible = !style
  const boot = a.covers.find(c => c.kind === 'boot')
  if (!style || !boot) {
    if (a.spoiler) a.spoiler.visible = false
    return
  }
  const wing = carPart('wing:' + style, b => {
    const ink = 0x202637
    if (style === 'lip') {
      b.box(1.365, .059, .161, 0, .311, -1.666, ink, LOOK.gloss, .022, { rx: .26 })
      b.box(1.348, .025, .04, 0, .341, -1.732, 0xe34322, LOOK.enamel, .01)
    } else {
      for (const s of [-1, 1]) {
        b.box(.078, .379, .12, .368 * s, .434, -1.673, ink, LOOK.metal, .014, { rx: -.33 })
        b.box(.036, .157, .353, .78 * s, .623, -1.74, ink, LOOK.gloss, .014, { rx: .18 })
      }
      b.box(1.541, .057, .285, 0, .624, -1.735, ink, LOOK.gloss, .024, { rx: .18 })
      b.box(1.54, .026, .051, 0, .651, -1.867, 0xffb128, LOOK.enamel, .009)
    }
  })
  if (a.spoiler) {
    a.spoiler.geometry = wing.geometry
    a.spoiler.visible = true
  } else boot.leaf.add(a.spoiler = wing)
}

/** Retain factory parts separately from the removable panels and each
 * preview. No physics or wallet change until the invoice is accepted. */
export class Vehicle {
  readonly car: Thing
  readonly id: string
  private readonly a: Axles
  private readonly factory: TypeOfCar
  private finish?: Finish[]
  private bottle?: THREE.Mesh
  private showing: Fit = {}

  constructor(car: Thing, id: string) {
    this.car = car
    this.id = id
    this.a = car.spec.axles!
    this.factory = { motor: car.spec.motor!, truck: this.a.truck, laden: !!this.a.rack }
  }

  get motor() { return this.a.rack?.motor ?? this.factory.motor }
  quote(orders?: Tuning): Bill { return new Bill(this.id, this.factory, orders) }

  show(fit: Fit): void {
    const { a, showing } = this
    if (showing.paint !== fit.paint) {
      this.finish ??= [a.chassis, ...a.doors.map(d => d.panel), ...a.covers.map(c => c.leaf), ...a.bumpers.map(b => b.mesh)]
        .filter((mesh): mesh is THREE.Mesh => mesh instanceof THREE.Mesh)
        .map(mesh => new Finish(a, mesh))
      const colour = optionsFor(this.factory).find(p => p.id === fit.paint)?.colour
      for (const panel of this.finish) panel.spray(colour)
    }
    if (showing.rims !== fit.rims) {
      const rim = roadWheel(a.radius, fit.rims).geometry
      for (const wheel of a.tyres) wheel.geometry = rim
    }
    if (showing.wing !== fit.wing) spoiler(a, fit.wing)
    if (showing.engine !== fit.engine) {
      const part = a.covers.find(c => c.kind === 'hood')?.motor
      if (part) part.geometry = carPart('engine:' + a.truck + (fit.engine ?? ''), b => engine(b, a.truck, fit.engine)).geometry
    }
    if (fit.boost && !this.bottle) a.chassis.add(this.bottle = bottle())
    if (this.bottle) this.bottle.visible = !!fit.boost
    this.showing = { ...fit }
    a.root.userData.stir++
  }

  restore(orders?: Tuning): void {
    const { fit } = this.quote(orders)
    this.install(fit)
    this.a.nitrous = fit.boost ? orders?.[this.id] : undefined
  }

  install(fit: Fit): void {
    this.show(fit)
    if (this.a.rack) this.a.rack.tune = fit.engine
    this.car.spec.motor = fitMotor(this.motor, fit)
    this.a.trackDial = !!fit.boost || this.car.spec.motor.top * 3.6 > 100
  }
}

export class Customs {
  private readonly cars = new Map<Thing, Vehicle>()

  index(town: Town): void {
    for (const car of town.parked) {
      if (!car.spec.motor || !car.spec.axles) continue
      const [x, , z] = car.spec.at
      this.cars.set(car, new Vehicle(car, 'lot.' + Math.round(x * 1000) + '.' + Math.round(z * 1000)))
    }
    // Traffic cars share an offstage origin. Identify a particular one
    // before an exchange at the door moves it into the parked fleet.
    town.life.traffic.drivers.forEach(({ car: { thing } }, i) => this.cars.set(thing, new Vehicle(thing, 'road.' + i)))
  }

  get(car: Thing): Vehicle | undefined { return this.cars.get(car) }

  restore(orders?: Tuning): void {
    for (const vehicle of this.cars.values()) vehicle.restore(orders)
  }
}
