import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { GRAVITY } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Yards } from '../streets/yards.ts'
import { fittingBay } from './shop.ts'

export const BAY = { x: -30, z: 78.25, span: 2.14 }
const { x, z } = BAY
const RISE = .71, HIGH = 1.56, FIT = 2.42, DOWN = 3.37, END = 4.76
const smooth = THREE.MathUtils.smoothstep
const speed = new THREE.Vector3(), turn = new THREE.Quaternion(), axis = new THREE.Vector3()

/** The drive-through beside the tyre shop. The rails only pick up a
 * stopped, aligned car. The driver can ask to come down at any time. */
export class Lift {
  private readonly site: Site
  private readonly rack: ReturnType<typeof fittingBay>
  private readonly centre = new THREE.Vector3(x, 1, z)
  private car?: Thing
  private time = 0
  private hold = 0
  private finished?: Thing
  private stopped = false
  private direction = 1
  private base = 0
  private cancelled = false
  private mended = false
  private height = 0
  private reach = 0
  private ready = false

  constructor(s: Site, yards: Yards) {
    this.site = s
    this.rack = fittingBay(s, yards, BAY)
  }

  get busy(): boolean { return !!this.car }
  get raised(): number { return this.height }

  reset(): void {
    this.car = this.finished = undefined
    this.hold = this.time = this.height = this.reach = 0
    this.ready = this.stopped = this.cancelled = this.mended = false
    this.rack.move(0, 0, 0)
  }

  hint(at: THREE.Vector3, driving: boolean): string | undefined {
    if (at.distanceToSquared(this.centre) > 12 ** 2 || at.y > 3.6) return
    if (this.car) {
      if (this.cancelled) return 'Lowering the car'
      if (this.time < HIGH) return 'On the lift'
      if (this.time < FIT) return 'Wheels & bodywork'
      if (this.time < DOWN) return 'Glass & lights'
      return 'Lowering the car'
    }
    if (!driving) return Math.abs(at.x - x) < 5 && Math.abs(at.z - z) < 5 ? 'Rear End Repairs · Drive between the posts' : undefined
    if (this.finished) return this.mended ? 'Good as new · Drive on' : 'Back on the ground'
    if (this.ready) return this.stopped ? 'Hold the brake for service' : 'Brake for service'
    if (Math.abs(at.x - x) < 4 && Math.abs(at.z - z) < 9) return 'Line up between the blue posts'
  }

  /** Called from the driver's physics step. A short wheel stop and a
   * low-speed centring guide keep the four pads under the subframe.
   * The car stays dynamic: another vehicle can still dislodge it. */
  guide(t: Thing, h: number, brake: boolean, leaving: boolean): boolean {
    const { body } = t, p = body.translation()
    const dx = x - p.x, dz = z - p.z
    if (Math.abs(dx) > 4 || Math.abs(dz) > 5 || p.y > 2.4 || t.state !== 'home' || t.spec.burning?.()) {
      if (this.car || this.finished || this.ready) this.reset()
      return false
    }
    const q = body.rotation(), v = body.linvel()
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
    if (before < .43 && now >= .43) s.sound.play('roller', { at: this.centre, k: .86 })
    if (before < HIGH && now >= HIGH) s.sound.play('clink', { at: this.centre })
    if (before < FIT && now >= FIT) {
      t.spec.collision?.refit(t)
      s.sound.play('clatter', { at: this.centre, k: .56 })
    }
    if (before < DOWN && now >= DOWN) {
      s.cabins.glaze(t)
      this.mended = true
      s.sound.play('drains', { at: this.centre, k: .42 })
    }
    const level = (now < HIGH ? now / HIGH : (END - now) / (END - DOWN))
    this.height = RISE * smooth(level, .36, 1)
    this.reach = smooth(level, 0, .31)
    const normal = t.spec.axles!.truck ? .83 : .68
    const lifted = this.base + (normal - this.base) * (!t.spec.axles!.wear.missing ? 1 : smooth(this.height, 0, .32))
    // Soft, bounded springs on position and on the shortest rotation.
    speed.set(dx * 6.4, 14 * (lifted + this.height - p.y) + GRAVITY * h * .5, dz * 6.4).clampLength(0, 2.35)
    body.setLinvel(speed, true)
    turn.copy(q).invert()
    if (this.direction < 0) turn.premultiply(halfTurn)
    axis.set(turn.x, turn.y, turn.z).multiplyScalar((turn.w < 0 ? -1 : 1) * 15).clampLength(0, 1.14)
    body.setAngvel(axis, true)
    if (now >= END) {
      s.sound.play(this.cancelled ? 'latch' : 'ding', { at: this.centre })
      this.finished = t
      this.car = undefined
    }
    return true
  }

  draw(): void {
    // Follow the actual chassis as it settles against the four rubber
    // pads. The two body styles have different sill heights.
    const sill = this.car ? this.car.body.translation().y - (this.car.spec.axles!.truck ? .463 : .358) : 0
    const travel = Math.max(0, sill - .235) * smooth(this.reach, .68, 1)
    this.rack.move(travel, clamp(this.reach), this.car ? 1 : this.finished || this.ready ? 2 : 0)
  }
}
const halfTurn = new THREE.Quaternion(0, 1, 0, 0)
