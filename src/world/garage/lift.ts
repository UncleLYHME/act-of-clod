import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { FEET, GRAVITY, RAPIER } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { originalGarage, type Garage } from './locations.ts'
import type { Rounds, Stop } from '../streets/rounds.ts'
import type { Yards } from '../streets/yards.ts'
import { Feeder } from './feeder.ts'
import { workshop } from './equipment.ts'
import { fittingBay } from './shop.ts'

const RISE = .71, HIGH = 1.56, FIT = 2.42, DOWN = 3.37, END = 4.76
const smooth = THREE.MathUtils.smoothstep
const speed = new THREE.Vector3(), turn = new THREE.Quaternion(), axis = new THREE.Vector3()

/** The drive-through beside the tyre shop. The rails only pick up a
 * stopped, aligned car. The driver can ask to come down at any time. */
export class Lift {
  private readonly site: Site
  private readonly rack: ReturnType<typeof fittingBay>
  private readonly feeder: Feeder
  readonly place: Garage
  private readonly centre = new THREE.Vector3()
  private car?: Thing
  private time = 0
  private hold = 0
  private finished?: Thing
  private stopped = false
  private direction = 1
  private base = 0
  private cancelled = false
  private mended = false
  private reserve = false
  private height = 0
  private reach = 0
  private ready = false

  constructor(s: Site, yards: Yards, place = originalGarage) {
    this.site = s
    this.place = place
    const { x, z } = place
    this.centre.set(x, 1, z)
    this.rack = fittingBay(s, yards, place)
    workshop(s, yards, x, z)
    this.feeder = new Feeder(this.rack.house)
  }

  staff(rounds: Rounds): void {
    const { x, z } = this.place
    // Stand one forearm and one socket away from the rim. The right
    // hand is a little to one side of the worker's centre line.
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      const facing = -side * Math.PI / 2
      const post = (truck: boolean): Stop => [
        x + side * (truck ? 1.708 : 1.613),
        z + end * (truck ? 1.25 : 1.101) + side * .283,
        facing, 'tighten',
      ]
      const small = post(false), large = post(true)
      rounds.add(this.site, {
        name: 'Tyre fitter', speed: 1.912,
        dress: { build: 0, prop: 'wrench', hat: end < 0 ? 'cap' : side < 0 ? 'glasses' : 'headphones', garment: 'dungarees',
          legs: side < 0 ? 0x264463 : 0x26575b, coat: side === end ? 0xb44335 : 0xffc451 },
        stops: [[x + side * 3.125, small[1], facing, 'stand']], welcome: 'wave',
        working: () => {
          if (!this.car || this.time > FIT - .21) return
          const i = (side === this.direction ? 2 : 0) + (end === this.direction ? 1 : 0)
          if (this.car.spec.axles!.wear.wheels[i] === 1) return 'stand'
        },
        call: () => this.car && this.time > .31 && this.time < 3.118
          ? this.car.spec.axles!.truck ? large : small
          : undefined,
      })
    }
  }

  get busy(): boolean { return !!this.car }
  get aligned(): boolean { return this.ready && !this.finished }
  get raised(): number { return this.height }

  /** Check the whole unloading lane, including the cab and the space
   * the car will occupy after the lift replaces its missing wheels.
   * Both the car and the person calling travel with the tow truck. */
  accepts(t: Thing): boolean {
    const { x, z } = this.place
    const lane = new RAPIER.Cuboid(1.48, 1.95, 7.5)
    return !this.busy && !this.site.physics.world.intersectionWithShape(
      { x, y: 2, z: z + 4.5 }, new THREE.Quaternion(), lane,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, FEET, undefined, t.body, c => {
        const o = this.site.physics.ownerOf(c)
        if (o?.kind !== 'thing') return true
        // The cab sticks out over the pavement during the cutaway.
        // Keep the actual drop zone clear, even of people on foot.
        const p = o.thing
        return p.cover !== 'people' || p.state !== 'home' || p.body.translation().z < z + 9
      })
  }

  reset(): void {
    this.car?.spec.collision?.straighten(0)
    this.car = this.finished = undefined
    this.hold = this.time = this.height = this.reach = 0
    this.ready = this.stopped = this.cancelled = this.mended = this.reserve = false
    this.feeder.clear()
    this.rack.move(0, 0, 0)
  }

  hint(at: THREE.Vector3, driving: boolean): string | undefined {
    const { x, z, name } = this.place
    if (at.distanceToSquared(this.centre) > 12 ** 2 || at.y > 3.6) return
    if (this.car) {
      if (this.cancelled) return 'Lowering the car'
      if (this.time < HIGH) return 'On the lift'
      if (this.time < FIT) return 'Wheels & bodywork'
      if (this.time < DOWN) return 'Glass & lights'
      return 'Lowering the car'
    }
    if (!driving) return Math.abs(at.x - x) < 5 && Math.abs(at.z - z) < 5 ? name + ' · Drive between the posts' : undefined
    if (this.finished && this.reserve) return 'Quarter tank added · Drive on'
    if (this.finished) return this.mended ? 'Good as new · Drive on' : 'Back on the ground'
    if (this.ready) return this.stopped ? 'Hold the brake for service' : 'Brake for service'
    if (Math.abs(at.x - x) < 4 && Math.abs(at.z - z) < 9) return 'Line up between the blue posts'
  }

  /** Called from the driver's physics step. A short wheel stop and a
   * low-speed centring guide keep the four pads under the subframe.
   * The car stays dynamic: another vehicle can still dislodge it. */
  guide(t: Thing, h: number, brake: boolean, leaving: boolean): boolean {
    const { body } = t, p = body.translation()
    const { x, z } = this.place
    const dx = x - p.x, dz = z - p.z
    if (Math.abs(dx) > 4 || Math.abs(dz) > 5 || p.y > 2.4 || t.state !== 'home' || t.spec.burning?.()) {
      if (this.car || this.finished || this.ready) this.reset()
      return false
    }
    const q = body.rotation(), v = body.linvel()
    const normal = t.spec.axles!.truck ? .83 : .68
    const front = 1 - 2 * (q.x * q.x + q.y * q.y)
    const up = 1 - 2 * (q.x * q.x + q.z * q.z)
    if (!this.car) {
      this.stopped = Math.hypot(v.x, v.z) < .68 && Math.abs(v.y) < .69
      this.ready = Math.abs(dx) < .72 && Math.abs(dz) < 1.32 && Math.abs(front) > .902 && up > .86 && p.y < 1.1
      if (this.finished) {
        if (Math.abs(dx) > 1.69 || Math.abs(dz) > 2.83 || this.finished !== t) this.reset()
        return false
      }
      this.hold = this.ready && brake && !leaving && this.stopped ? this.hold + h : 0
      if (this.hold < .37) return false
      this.car = t
      this.base = p.y
      this.direction = Math.sign(front)
      this.feeder.load(t.spec.axles!, this.direction, normal + RISE)
      this.time = this.hold = 0
      this.cancelled = this.mended = false
      this.site.sound.play('latch', { at: this.centre })
    }
    if (this.car !== t || Math.abs(dx) > 1 || Math.abs(dz) > 1.6 || up < .72 || Math.hypot(v.x, v.z) > 5) {
      this.reset()
      return false
    }

    if (leaving && !this.cancelled) {
      this.cancelled = true
      // Reverse the motion from the current height, including during
      // the first few inches of travel. Don't jump to the top.
      this.time = Math.max(this.time, DOWN + (END - DOWN) * (1 - Math.min(1, this.time / HIGH)))
    }
    const before = this.time
    this.time += h
    const now = this.time, s = this.site
    this.feeder.step(t.spec.axles!, h, FIT - now, this.cancelled)
    if (before < .43 && now >= .43) s.sound.play('hydraulics', { at: this.centre })
    if (before < HIGH && now >= HIGH) s.sound.play('clink', { at: this.centre })
    if (before < 1.821 && now >= 1.821 || before < 2.507 && now >= 2.507) {
      s.sound.play('wrench', { at: this.centre, k: now < FIT ? .62 : .87 })
    }
    if (before < FIT && now >= FIT) {
      t.spec.collision?.refit(t)
      s.sound.play('clatter', { at: this.centre, k: .56 })
    }
    if (before < DOWN && now >= DOWN) {
      s.cabins.glaze(t)
      const tank = t.spec.axles!.tank
      if (tank?.empty) {
        tank.fill(tank.capacity / 4)
        this.reserve = true
      }
      this.mended = true
      s.sound.play('steam', { at: this.centre, k: .43 })
    }
    const level = (now < HIGH ? now / HIGH : (END - now) / (END - DOWN))
    this.height = RISE * smooth(level, .36, 1)
    this.reach = smooth(level, 0, .31)
    const lifted = this.base + (normal - this.base) * (!t.spec.axles!.wear.missing ? 1 : smooth(this.height, 0, .32))
    // Soft, bounded springs on position and on the shortest rotation.
    speed.set(dx * 6.4, 14 * (lifted + this.height - p.y) + GRAVITY * h * .5, dz * 6.4).clampLength(0, 2.35)
    body.setLinvel(speed, true)
    turn.copy(q).invert()
    if (this.direction < 0) turn.premultiply(halfTurn)
    axis.set(turn.x, turn.y, turn.z).multiplyScalar((turn.w < 0 ? -1 : 1) * 15).clampLength(0, 1.14)
    body.setAngvel(axis, true)
    if (now >= END) {
      if (this.cancelled) t.spec.collision?.straighten(0)
      s.sound.play(this.cancelled ? 'latch' : 'ding', { at: this.centre })
      this.finished = t
      this.car = undefined
    }
    return true
  }

  draw(): void {
    // Follow the actual chassis as it settles against the four rubber
    // pads. The two body styles have different sill heights.
    this.car?.spec.collision?.straighten(this.feeder.progress)
    const sill = this.car ? this.car.body.translation().y - (this.car.spec.axles!.truck ? .463 : .358) : 0
    const travel = Math.max(0, sill - .235) * smooth(this.reach, .68, 1)
    this.rack.move(travel, clamp(this.reach), this.car ? 1 : this.finished || this.ready ? 2 : 0)
  }
}
const halfTurn = new THREE.Quaternion(0, 1, 0, 0)
