import * as THREE from 'three'
import { clamp, wrap } from '../../core/math.ts'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { grip, swirl, wafer } from '../../life/accessories.ts'
import type { Actor } from '../../life/actor.ts'
import { RAPIER } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Rounds } from '../streets/rounds.ts'
import { progress } from '../shifts.ts'
import { STANDS, type Bay } from './bays.ts'
import { HATCH, type IcesVan } from './van.ts'

const ease = THREE.MathUtils.smoothstep
const queueSpace = new RAPIER.Capsule(.49, .31)
const upright = new THREE.Quaternion()
const customers = [
  { hat: 'sun', coat: 0xdc444d, garment: 'dress', build: 5 },
  { hat: 'headphones', coat: 0x4591cd, shorts: true, garment: 'bib', build: 1 },
  { hat: 'party', coat: 0xffa92e, garment: 'rucksack', build: 4 },
  { hat: 'glasses', coat: 0x1b897b, garment: 'tie', build: 3 },
  { hat: 'hard', coat: 0x3b5c93, garment: 'hivis', build: 3 },
  { hat: 'chef', coat: 0xf8eed8, garment: 'apron', build: 5 },
  { hat: 'sun', coat: 0x985692, garment: 'dungarees', build: 4 },
  { hat: 'cap', coat: 0x7a83b3, garment: 'none', shorts: true, build: 1 },
  { hat: 'bobble', coat: 0xd58c35, garment: 'rucksack', build: 3 },
  { hat: 'glasses', coat: 0x219682, garment: 'none', shorts: true, build: 5 },
  { hat: 'cap', coat: 0x956840, garment: 'coat', build: 4 },
  { hat: 'none', coat: 0xb84734, garment: 'scarf', build: 1 },
] as const

interface Order {
  bay: Bay
  side: number
  buyer: Actor
  till: [number, number, number]
  at: THREE.Vector3
  age: number
  reach: number
}

/** Serve in either direction and in any order. The next unserved
 * customer is the suggested stop on the map. */
export class Ices {
  readonly van: Thing
  readonly shop: IcesVan
  readonly buyers = new Map<Bay, Actor>()
  private readonly s: Site
  private readonly served = new Set<Bay>()
  private readonly scoop = prototype('wafer', wafer)
  private readonly top = prototype('soft serve', swirl)
  private readonly cradle = prototype('wafer lift', b => {
    b.cyl(.049, .039, .075, 0, -.031, 0, 0xc3cecf, LOOK.metal, 12)
      .cyl(.029, .029, .079, 0, -.087, 0, 0x193855, LOOK.metal, 10)
  })
  private readonly door = new THREE.Vector3()
  private readonly local = new THREE.Vector3()
  private readonly hand = new THREE.Vector3()
  private readonly wrist = new THREE.Quaternion()
  private readonly q = new THREE.Quaternion()
  private readonly ypr = new THREE.Euler(0, 0, 0, 'YXZ')
  private order?: Order
  private collected?: Order
  private notice?: { text: string; until: number }
  private opening = 0
  private side = 0
  private dwell = 0
  private next = 0

  constructor(s: Site, shop: IcesVan, van: Thing) {
    this.van = van
    this.s = s
    this.shop = shop
    this.scoop.visible = this.cradle.visible = false
    this.scoop.add(this.top)
    s.scene.add(this.scoop, this.cradle)
  }

  staff(crew: Rounds): void {
    STANDS.forEach((bay, i) => {
      const { x, z } = bay.stand
      const buyer = crew.add(this.s, {
        name: 'Ice cream regular', dress: customers[i]!, speed: 1.73,
        stops: [[x, z, bay.yaw - Math.PI / 2, 'lookout']], welcome: 'wave',
        relief: () => this.rejoin(bay),
        call: () => this.collected?.bay === bay ? this.collected.till :
          this.order?.bay === bay && this.order.age >= .44 ? this.order.till : undefined,
        working: () => this.served.has(bay) ? 'stand' :
          this.order?.bay === bay ? this.order.age < .44 ? 'wave' : 'collect' : undefined,
      })
      this.buyers.set(bay, buyer)
    })
  }

  /** Approach on the pavement, from the end farthest from the camera.
   * A van parked across the queue may block one or both entrances. */
  private rejoin(bay: Bay): THREE.Vector3 | undefined {
    if (this.served.has(bay) || this.order?.bay === bay) return
    const { eye, physics } = this.s
    const left = bay.point(5.16, -5.92), right = bay.point(5.16, 5.92)
    const entries = left.distanceToSquared(eye) > right.distanceToSquared(eye) ? [left, right] : [right, left]
    for (const p of entries) {
      if (!physics.world.intersectionWithShape(p, upright, queueSpace, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS)) return p
    }
  }

  get progress(): string { return progress(this.served.size, 4) }
  get serving(): boolean { return !!this.order }
  get current(): Bay | undefined { return this.order?.bay ?? STANDS[this.next] }

  /** Parking by a different customer takes priority until we leave or serve them. */
  get serviceBay(): Bay | undefined {
    const bay = this.bay()
    return bay && !this.served.has(bay) && this.parked() ? bay : undefined
  }

  /** On foot, step to the side of the bell the customer is on.
   * Give the player the camera back when they turn away. */
  glance(p: THREE.Vector3, yaw: number, focus: THREE.Vector3) {
    if (this.van.state !== 'home' || p.distanceToSquared(this.van.body.translation()) > 5 ** 2) return
    const q = this.q.copy(this.van.body.rotation())
    const face = Math.PI - this.ypr.setFromQuaternion(q).y
    const v = this.local.copy(p).sub(this.van.body.translation()).applyQuaternion(q.invert())
    if (v.z > -2.08 || Math.abs(v.x) > 1.23 || Math.abs(v.y) > 1.14 || Math.cos(yaw - face) < .41) return
    const k = (1 - ease(-v.z, 2.9, 4.46)) * (1 - ease(Math.abs(v.x), .56, 1.23)) * ease(Math.cos(yaw - face), .41, .9)
    const side = this.side || this.bay()?.window(this.van.body.translation(), this.ypr.y) || 1
    const serving = k * Math.abs(this.showcase)
    if (serving) {
      // Pan from the button towards the customer without turning the
      // character or changing the direction of their next step.
      const point = this.local.set(side * 1.23, .39, -1.521)
      focus.lerp(point.applyQuaternion(this.van.body.rotation()).add(this.van.body.translation()), .89 * serving)
    }
    return { side: side * (1.044 * k + .266 * serving), wide: .343 * serving }
  }

  get showcase(): number { return this.side * ease(this.opening, .05, .94) }

  hint(p: THREE.Vector3, car: Thing | null, active: boolean, shortcut: string): string | undefined {
    if (this.van.state !== 'home' || this.van.spec.burning?.()) return
    const at = this.van.body.translation()
    if (!car) {
      if (p.distanceToSquared(at) > 5 ** 2) return
      const v = this.local.copy(p).sub(at).applyQuaternion(this.q.copy(this.van.body.rotation()).invert())
      if (Math.abs(v.x) > 1.19 || v.z > -2.08 || Math.abs(v.y) > 1.22) return
    } else if (car !== this.van) return
    if (this.order) return car ? 'Serving · Hold the brake' : 'Serving · ' + this.order.bay.name
    if (this.notice && this.s.time < this.notice.until) return this.notice.text
    if (!this.current) return
    if (!car) return this.bay() ? 'Smack BELL to serve' : 'Drive to a pink bay'
    if (!active) return
    const bay = this.bay()
    if (bay && !this.served.has(bay)) return this.parked() ? shortcut + 'Sound the horn to serve' : 'Stop in the pink bay'
    if (this.current.aim.distanceToSquared(at) < 24 ** 2) return 'Pull into the pink bay · ' + this.progress
  }

  destinationFor(vehicle: Thing | null): THREE.Vector3 {
    if (vehicle === this.van && this.current) return (this.serviceBay ?? this.current).aim
    const { body } = this.van
    return this.door.set(-1.74, .05, .74).applyQuaternion(body.rotation()).add(body.translation())
  }

  private parked(): boolean {
    const { body, spec, state } = this.van
    if (state !== 'home' || spec.burning?.()) return false
    const v = body.linvel(), q = body.rotation(), spin = body.angvel()
    return Math.hypot(v.x, v.y, v.z) < .61 && q.x * q.x + q.z * q.z < .011 &&
      Math.hypot(spin.x, spin.y, spin.z) < .49
  }

  private bay(): Bay | undefined {
    const { body } = this.van
    const yaw = this.ypr.setFromQuaternion(this.q.copy(body.rotation())).y
    const at = body.translation()
    return STANDS.find(b => b.window(at, yaw))
  }

  horn(car: Thing): boolean {
    if (car !== this.van || !this.parked() || !this.bay()) return false
    this.ring()
    return true
  }

  private say(text: string): void {
    this.notice = { text, until: this.s.time + 2.16 }
  }

  /** The brass bell works on foot even when the van has no customers. */
  ring(): void {
    const { body } = this.van
    const at = new THREE.Vector3().copy(body.translation())
    this.s.sound.play('ding', { at, k: .86 })
    this.s.later(.176, () => this.s.sound.play('ding', { at, k: .59 }))
    if (!this.parked() || this.order || this.opening) return
    const bay = this.bay()
    if (!bay) return this.say('Park inside a pink bay')
    if (this.served.has(bay)) return this.say('Already served · ' + this.progress)
    const buyer = this.buyers.get(bay)
    if (!buyer?.up || buyer.at.distanceToSquared(bay.stand) > 7 ** 2) return this.say('No one in the queue')
    const yaw = this.ypr.y
    const side = this.side = bay.window(at, yaw)
    const p = this.local.set(1.702 * side, 0, HATCH + .261 * side).applyQuaternion(this.q).add(at)
    this.order = { bay, side, buyer, at, age: 0, reach: 0, till: [p.x, p.z, yaw - side * Math.PI / 2] }
    this.notice = undefined
    this.s.sound.play('roller', { at, k: .46 })
  }

  private finish(order: Order, sold: boolean): void {
    const { bay, buyer, at } = order
    this.order = undefined
    this.scoop.visible = this.cradle.visible = false
    this.dwell = sold ? 1.06 : 0
    if (!sold) return this.say('Missed · Stop and ring again')
    buyer.hold('cornet')
    this.collected = order
    this.served.add(bay)
    this.s.sound.play('coin', { at, k: .58 })
    const count = this.served.size
    const { events } = this.s
    if (count === 4 && !events.marked('served')) {
      events.mark('served')
      events.reward('Outstanding soft service', 2500)
    } else if (count > 4 && count % 4 === 0) events.reward('Extra ice cream round', 2500)
    this.next = STANDS.indexOf(bay)
    if (this.served.size < STANDS.length) {
      do this.next = (this.next + 1) % STANDS.length
      while (this.served.has(STANDS[this.next]!))
      return this.say(bay.name + ' served · ' + this.progress)
    }
    this.next = STANDS.length
    this.say('Split Second Ices · Sold out')
  }

  private serve(o: Order, h: number): void {
    const { buyer, till, at, side, bay } = o, { body } = this.van
    o.age += h
    if (!this.parked() || !buyer.up || o.age > 9 || at.distanceToSquared(body.translation()) > .25 ** 2 ||
        this.bay() !== bay || Math.abs(wrap(this.ypr.y - side * Math.PI / 2 - till[2])) > .102)
      return this.finish(o, false)
    // The wafer rises through the counter. Keep the tip at the nozzle
    // and lower the holder as the machine dispenses the swirl.
    if (!this.scoop.visible) {
      this.scoop.visible = true
      this.top.visible = false
    }
    const filled = ease(o.age, .548, 1.204)
    if (filled > 0) {
      if (!this.top.visible) this.s.sound.play('fizz', { at, k: .48 })
      this.top.visible = true
      this.top.scale.y = filled
      this.top.position.y = .092 * (1 - filled)
    }
    // No sale until the customer reaches the counter and turns towards it.
    if (filled === 1 && buyer.act === 'collect' && Math.hypot(buyer.at.x - till[0], buyer.at.z - till[1]) < .115 &&
        Math.abs(wrap(buyer.yaw - till[2])) < .22) o.reach += h
    else o.reach = 0
    const k = ease(o.reach, .163, .506)
    grip(buyer.fig, this.hand, this.wrist)
    const height = .396 + .255 * ease(o.age, .091, .54) - .157 * filled
    this.cradle.visible = height > .507
    this.cradle.position.set(side * 1.09, height - .048, HATCH).applyQuaternion(this.q).add(body.translation())
    this.cradle.quaternion.copy(this.q)
    this.scoop.position.set(side * 1.09, height, HATCH).applyQuaternion(this.q).add(body.translation())
      .lerp(this.hand, k)
    this.scoop.position.y += .277 * k * (1 - k)
    this.scoop.quaternion.copy(this.q).slerp(this.wrist, k)
    const { wide, tall } = buyer.fig.look
    this.scoop.scale.set(1 + k * (wide - 1), 1 + k * (tall - 1), 1 + k * (wide - 1))
    if (o.reach > .55) this.finish(o, true)
  }

  step(h: number): void {
    if (this.order) this.serve(this.order, h)
    const was = this.opening
    if (this.dwell > 0) this.dwell = this.parked() ? Math.max(0, this.dwell - h) : 0
    if (this.dwell < .74) this.collected = undefined
    this.opening = clamp(was + (this.order || this.dwell ? 1 : -1) * h / .512)
    this.shop.step(h, this.side, this.opening)
    if (was && !this.opening) {
      this.side = 0
      this.s.sound.play('tick', { at: this.van.body.translation(), k: .77 })
    }
  }

  reset(): void {
    this.order = this.collected = this.notice = undefined
    this.served.clear()
    this.opening = this.side = this.dwell = this.next = 0
    this.scoop.visible = this.cradle.visible = false
  }
}
