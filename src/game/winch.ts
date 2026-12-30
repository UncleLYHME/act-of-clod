import { Vector3 } from 'three'
import { clamp } from '../core/math.ts'
import type { Physics } from '../physics/physics.ts'
import { clearSpan, ledge, Pin, REACH, type Landing } from './hook-point.ts'
import { HEIGHT, type Wish } from './stride.ts'
import { tug, unbolt, type Yank } from './tether.ts'
import type { Walker } from './walker.ts'

const axis = new Vector3(), change = new Vector3(), speed = new Vector3(), offset = new Vector3()
const MASS = 75

/** A velocity request, never a change of position. The same capsule
 * that walks across the road has to fit all the way to the roof. */
export class Winch {
  readonly pin: Pin
  private readonly landing?: Landing
  private crossing = false
  private length = 0
  private brake = 0
  slack = 0
  private loaded = false
  private closest = Infinity
  private stalled = 0
  private readonly past = new Vector3()
  get swinging(): boolean { return this.length > 0 }
  get climbing(): boolean { return !!this.landing }
  get bend(): Vector3 | undefined { return this.crossing ? this.landing?.rim : undefined }

  constructor(physics: Physics, pin: Pin) {
    this.pin = pin
    this.landing = ledge(physics, pin)
  }

  toggle(pos: Vector3): void {
    this.length = this.length ? 0 : Math.max(1.1, pos.distanceTo(this.pin.at))
    this.brake = .17
    this.slack = 0
    this.stalled = 0
    this.closest = Infinity
  }

  /** The walking controller adds the deck's motion after the pull.
   * Compare both velocities in that same frame, including mid-jump. */
  private anchorSpeed(me: Walker): Vector3 {
    const { pin } = this, floor = me.underfoot
    // The rider and a rail on the same turntable rotate together.
    // For an outside anchor only subtract the motion under the rider.
    if (floor?.spec.pivot && floor === pin.thing) return speed.setScalar(0)
    const deck = floor?.spec.pivot ? floor.body.velocityAtPoint(me.pos) : me.deckVelocity
    speed.copy(pin.thing.body.velocityAtPoint(pin.at))
    return deck ? speed.sub(deck) : speed
  }

  /** Hold the current length. Only arrest motion away from the hook.
   * Gravity and the player's steering supply the pendulum's arc. */
  private swing(me: Walker, wish: Wish, h: number): void {
    const { pos, vel } = me, pin = this.pin
    const gap = axis.copy(pin.at).sub(pos).length()
    if (gap < .01) return
    // The ratchet takes up loose turns while the player coasts towards
    // the anchor. As soon as they swing away the line bears their weight.
    this.length = Math.min(this.length, Math.max(1.1, gap + .12))
    axis.divideScalar(gap)
    if (!me.grounded) {
      change.set(wish.x, 0, wish.z)
      vel.addScaledVector(change.addScaledVector(axis, -change.dot(axis)), h * 17)
    }
    const stretch = gap - this.length
    this.slack = Math.max(0, -stretch)
    const away = this.anchorSpeed(me).sub(vel).dot(axis)
    // Switching from the powered pull to a swing feathers the approach.
    // Keep the lateral run-up. A straight release skips the brake entirely.
    if (this.brake > 0 && away < 0) vel.addScaledVector(axis, away * (1 - Math.exp(-12 * h)))
    this.brake -= h
    // Predict contact to remove just the outward speed at full extension.
    const share = pin.thing.body.isDynamic() ? pin.thing.mass / (pin.thing.mass + MASS) : 1
    const tension = clamp(away + Math.min(stretch / h, stretch * 17), 0, h * 175) * share
    vel.addScaledVector(axis, tension)
    tug(pin, axis, -MASS * tension)
  }

  step(h: number, physics: Physics, me: Walker, wish: Wish, yank: Yank): 'pull' | 'land' | 'snap' {
    const { pos, vel } = me, { pin, landing } = this, top = landing?.top
    if (!pin.follow() || pos.distanceTo(pin.at) > REACH + 4 ||
      (!this.crossing && !clearSpan(physics, pos, pin))) return 'snap'
    if (landing && (!pin.thing.body.isFixed() || !landing.floor.isValid() || !landing.floor.isEnabled())) return 'snap'
    if (this.length) {
      this.load(yank)
      this.swing(me, wish, h)
      return 'pull'
    }

    // Haul the boots above a ledge before pulling them across. A wall
    // without a landing leaves the player hanging just outside it.
    const dynamic = pin.yields
    offset.copy(pin.at).addScaledVector(pin.out, dynamic ? 1.14 : .68)
    if (top) {
      if (!this.crossing && pos.y > top.y - .09 && Math.hypot(pos.x - offset.x, pos.z - offset.z) < .42) {
        this.crossing = true
        this.closest = Infinity
      }
      if (this.crossing) offset.copy(top)
      else offset.y = top.y
    } else if (pin.out.y > .6 && !dynamic) offset.y = pin.at.y + HEIGHT
    else offset.y -= pin.out.y < -.6 ? .37 : .24
    // A low shot at the foot of a wall should stop the player on the
    // pavement. The centre of the capsule can never reach ankle height.
    if (me.grounded && !dynamic && !top && pos.y - offset.y < HEIGHT + .35) offset.y = Math.max(offset.y, pos.y)
    const gap = axis.copy(offset).sub(pos).length()
    if (gap < (dynamic ? .5 : .16) && (dynamic || this.crossing || me.grounded || pin.out.y > .6)) return 'land'
    this.load(yank)
    if (gap + .09 < this.closest || this.past.distanceToSquared(pos) > .16) {
      this.past.copy(pos)
      this.closest = gap
      this.stalled = 0
    } else if (gap > .52 && (this.stalled += h) > .45) return 'snap'

    // Ease off in time to arrive with feet under the shoulders. Oblique
    // steering bends the approach without teleporting around obstacles.
    const limit = this.crossing ? 5 : 22
    const rate = Math.min(limit, gap * 6.8, Math.sqrt(80 * gap))
    axis.normalize()
    const target = this.anchorSpeed(me)
    change.set(wish.x, 0, wish.z)
    change.addScaledVector(axis, -change.dot(axis))
    target.addScaledVector(axis, rate).addScaledVector(change, clamp((gap - 1) * 1.1, 0, 7))
    target.y = clamp(target.y, -9.7, 22)
    if (me.grounded && target.y > .12) vel.y = Math.max(0, vel.y)
    const share = dynamic ? pin.thing.mass / (pin.thing.mass + MASS) : 1
    change.copy(target).sub(vel).clampLength(0, (me.grounded ? 108 : 68) * h)
    vel.addScaledVector(change, share)
    if (dynamic) tug(pin, axis, -Math.max(0, change.dot(axis)) * MASS * share)
    return 'pull'
  }

  private load(yank: Yank): void {
    if (this.loaded) return
    this.loaded = true
    unbolt(this.pin)
    if (this.pin.thing.body.isDynamic()) yank(this.pin, 5)
  }
}
