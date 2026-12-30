import { Vector3 } from 'three'
import { clamp } from '../core/math.ts'
import type { Physics } from '../physics/physics.ts'
import { clearSpan, Pin, REACH } from './hook-point.ts'

export const LINES = 3
const axis = new Vector3(), arm = new Vector3(), impulse = new Vector3(), relative = new Vector3()

export type Yank = (point: Pin, speed: number) => void

/** Only a real pull can uproot either end. Preserve a moving prop's
 * momentum as it comes off its supports. */
export function unbolt(pin: Pin, stopTraffic = false): void {
  const { thing: t } = pin
  if ((!pin.yields && !(stopTraffic && pin.traffic)) || t.body.isDynamic()) return
  t.loosen()
  t.body.setLinvel(t.before, true)
}

/** Let a lopsided load turn as well as slide. Spread part of the tug
 * over the body so clipping the edge of a tin can't spin it like a fan. */
export function tug(pin: Pin, dir: Vector3, amount: number): void {
  const { body } = pin.thing
  if (!body.isDynamic() || !amount) return
  arm.copy(pin.at).lerp(body.worldCom(), .44)
  body.applyImpulseAtPoint(impulse.copy(dir).multiplyScalar(amount), arm, true)
}

export function mismatch(physics: Physics, a: Pin, b: Pin): string | undefined {
  if (a.thing === b.thing) return 'Pick another thing'
  if (!a.yields && !b.yields && !a.traffic && !b.traffic && !b.thing.brittle) return 'Both ends fixed'
  const span = a.at.distanceTo(b.at)
  if (span < .45) return 'Too close'
  if (span > REACH) return 'Too far apart'
  if (!clearSpan(physics, a, b)) return 'Line blocked'
}

/** A motor takes up the slack. A rope resists stretching but cannot
 * push, even after the two ends collide and tumble over one another. */
export class Tether {
  readonly a: Pin
  readonly b: Pin
  length: number
  private readonly stop: number
  private loaded = false
  private strained = 0

  constructor(a: Pin, b: Pin) {
    this.a = a
    this.b = b
    this.length = a.at.distanceTo(b.at)
    this.stop = clamp(this.length * .13, .32, 1.35)
  }

  step(h: number, physics: Physics, yank: Yank): boolean {
    const { a, b } = this
    if (!a.follow() || !b.follow() || !clearSpan(physics, a, b)) return false
    const gap = axis.copy(b.at).sub(a.at).length()
    const reel = Math.min(10 * h, this.length - this.stop)
    this.length -= reel
    const stretch = gap - this.length
    this.strained = stretch > 6 ? this.strained + h : 0
    if (gap > REACH + 4 || stretch > 12 || this.strained > .55) return false
    if (stretch <= 0) return true
    axis.divideScalar(gap)
    if (!this.loaded) {
      const stopTraffic = !a.yields && !b.yields
      unbolt(a, stopTraffic)
      unbolt(b, stopTraffic)
    }
    const x = a.thing.body, y = b.thing.body
    const inverse = (x.isDynamic() ? 1 / a.thing.mass : 0) + (y.isDynamic() ? 1 / b.thing.mass : 0)
    if (!inverse) return false
    const apart = relative.copy(y.velocityAtPoint(b.at)).sub(x.velocityAtPoint(a.at)).dot(axis)
    const take = Math.min(10, (gap - this.stop) * 6)
    const acceleration = 104 * stretch + 16 * (apart + take)
    const pull = Math.min(15500, clamp(acceleration, 0, 86) / inverse) * h
    if (!pull) return true
    tug(a, axis, pull)
    tug(b, axis, -pull)
    if (!this.loaded) {
      this.loaded = true
      if (x.isDynamic()) yank(a, clamp(pull / (h * a.thing.mass) * .1, 1, 8))
      if (y.isDynamic()) yank(b, clamp(pull / (h * b.thing.mass) * .1, 1, 8))
    }
    return true
  }
}
