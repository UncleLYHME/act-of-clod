import * as THREE from 'three'
import { lerp } from '../core/math.ts'
import { Reach } from './reach.ts'

const ease = THREE.MathUtils.smoothstep
const FIRST = .76, CADENCE = .272
const up = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3(1, 0, 0)
const forward = new THREE.Vector3(0, 0, 1)
const pitch = new THREE.Quaternion(), wrist = new THREE.Vector3()

/** One draw from the pocket. Sample the flint once, so rendering extra
 * frames can't change the number of clicks or relight a spent trail. */
export class Lighter {
  readonly hand = new Reach()
  readonly catches: boolean
  readonly frame = new THREE.Quaternion()
  readonly tip = new THREE.Vector3()
  private readonly last: number
  private readonly away: number
  private next = FIRST
  private touched = false
  clicks = 0
  time = 0

  constructor(roll: number, retry = false) {
    this.catches = retry || roll < .9
    const tries = roll < .1 ? 1 : roll < .48 ? 2 : roll < .81 ? 3 : 4
    this.last = FIRST + (tries - 1) * CADENCE
    this.away = this.last + (this.catches ? .76 : .35)
    this.hand.brace = this.hand.blendFromOther = true
  }

  get caught(): boolean { return this.catches && this.time >= this.last }
  get lid(): number { return ease(this.time, .41, .56) * (1 - ease(this.time - this.away, 0, .14)) }
  get done(): boolean { return this.time >= this.away + .54 }
  get drawn(): boolean { return this.time >= .27 && this.time < this.away + .31 }
  get burning(): boolean { return this.caught && this.time < this.away }
  get dip(): number {
    if (!this.catches) return 0
    return ease(this.time - this.last, .18, .6) * (1 - ease(this.time - this.away, -.06, .17))
  }
  get squat(): number {
    return (1.18 + this.dip * .78) * ease(this.time, 0, .55) * (1 - ease(this.time - this.away, .01, .54))
  }
  get flick(): number {
    const since = this.time - this.next + CADENCE
    return (1 - ease(since, .016, .14)) * ease(since, 0, .016)
  }

  step(h: number): 'flick' | 'touch' | undefined {
    this.time += h
    if (this.time >= this.next && this.next <= this.last + 1e-6) {
      this.clicks++
      this.next = FIRST + this.clicks * CADENCE
      return 'flick'
    }
    if (this.catches && !this.touched && this.time >= this.last + .61) {
      this.touched = true
      return 'touch'
    }
  }

  /** Reach into a trouser pocket, strike clear of the coat, then
   * turn the wick down. The other arm can still carry a nozzle. */
  pose(pos: THREE.Vector3, yaw: number, target: THREE.Vector3): void {
    const { time, hand, dip, flick } = this
    const side = hand.side === 'L' ? 1 : -1
    const out = ease(time, .27, .68) * (1 - ease(time - this.away, 0, .31))
    hand.weight = ease(time, 0, .23) * (1 - ease(time - this.away, .31, .54))
    hand.align = hand.weight
    hand.curl = ease(time, .17, .28) * (1 - ease(time - this.away, .28, .4))
    hand.lean = .39 + dip * 1.04
    const lift = lerp(-.143 - .18 * this.squat, .066 - flick * .065, out)
    hand.at.set(side * (.237 + .116 * out), lift, .03 + .533 * out - .064 * flick)
      .applyAxisAngle(up, yaw).add(pos)
    this.frame.setFromAxisAngle(up, yaw).multiply(pitch.setFromAxisAngle(axis, -.22 + flick * .49 + dip * 2.51))
    hand.frame.copy(this.frame).multiply(pitch.setFromAxisAngle(forward, side * Math.PI / 2))
    this.tip.set(0, .156, 0).applyQuaternion(this.frame)
    wrist.copy(target).sub(this.tip).y += .095
    hand.at.lerp(wrist, dip)
    this.tip.add(hand.at)
  }
}
