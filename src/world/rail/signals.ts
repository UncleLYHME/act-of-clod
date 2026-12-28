import type { Vector3 } from 'three'
import { clamp } from '../../core/math.ts'
import type { Site } from '../context.ts'
import { Barrier } from './barrier.ts'
import { CROSSINGS, railAt, type Journey } from './line.ts'
import { NOSE, TAIL } from './stock.ts'

const HALF_ROAD = 3
const AMBER = .692, WARN = 1.203, LOWER = 1.356, RAISE = 1.226
const BELL = .324, TEST = 4.663

/** Give drivers enough notice from top speed. A train starting at
 * the station signals the west crossing while the doors are closing. */
class Crossing {
  readonly arms: Barrier[]
  readonly at: number
  private readonly s: Site
  private testUntil = -1
  private started = -1
  private ring = -1
  private closed = 0
  private waiting = false

  constructor(s: Site, at: number) {
    this.at = at
    this.s = s
    const { x } = railAt(at)
    this.arms = [-1, 1].map(side => new Barrier(s, x, side, () => this.call()))
  }
  reset(): void {
    this.testUntil = this.started = this.ring = -1
    this.closed = 0
    this.waiting = false
    for (const arm of this.arms) arm.reset()
  }
  private call(): void {
    this.testUntil = this.s.time + TEST
    this.ring = -1
  }
  step(run: Journey, h: number): number {
    const { s, arms } = this, time = s.time
    const gap = this.at - run.distance - NOSE
    const occupied = gap < HALF_ROAD && run.distance + TAIL < this.at + HALF_ROAD
    const approaching = (run.phase === 'closing' || run.phase === 'rolling') &&
      gap < 24.85 && run.distance + TAIL < this.at + HALF_ROAD + .57
    const demand = approaching || (occupied && run.phase === 'halted') || time < this.testUntil
    if (demand && this.started < 0) this.started = time
    if (this.started < 0) return Infinity
    const age = time - this.started, before = this.closed
    if (demand && age >= WARN) {
      if (this.closed < 1) {
        // Don't pin a vehicle under a lowering pole. Once it is all the
        // way down it is a solid, breakable barrier like any other.
        const under = arms.some(arm => arm.obstructed())
        this.waiting ||= under
        this.closed = clamp(this.closed + (under ? -h / RAISE : h / LOWER))
        if (this.closed === 1) this.waiting = false
      }
    } else if (!demand) {
      this.closed = Math.max(0, this.closed - h / RAISE)
      this.waiting = false
      if (!this.closed) this.started = -1
    }
    const lamp = this.started < 0 ? -1 : age < AMBER ? 0 : 1 + Math.floor((age - AMBER) / BELL) % 2
    for (const arm of arms) arm.set(this.closed, lamp)
    const ring = lamp >= 0 && time >= this.ring
    const latch = before !== this.closed && (this.closed === 0 || this.closed === 1)
    if (ring || latch) {
      const post = arms.find(a => a.working)?.post
      if (post && s.eye.distanceToSquared(post.home.p) < 63 ** 2) {
        const at = post.home.p
        if (ring) s.sound.play('crossing', { at, k: age > 9 ? .55 : 1 })
        if (latch) s.sound.play('latch', { at, k: .381 })
      }
      if (ring) this.ring = time + BELL
    }
    // A late arrival beside a train that already occupies the road
    // must not stop it across the exit lane.
    return approaching && this.waiting && gap > HALF_ROAD ? gap - HALF_ROAD - .754 : Infinity
  }
}

export class Signals {
  readonly crossings: Crossing[]
  constructor(s: Site) {
    this.crossings = CROSSINGS.map(at => new Crossing(s, at))
  }
  reset(): void {
    for (const signal of this.crossings) signal.reset()
  }
  hint(p: Vector3): string | undefined {
    for (const signal of this.crossings) for (const arm of signal.arms) {
      const v = arm.post.home.p
      if (Math.abs(p.z - v.z) < .68 && Math.abs(p.x - v.x) < 1.46 && p.y < 2.27 && arm.working) {
        return 'Smack the red button to test the gates'
      }
    }
  }
  step(run: Journey, h: number): number {
    let free = Infinity
    for (const signal of this.crossings) free = Math.min(free, signal.step(run, h))
    return free
  }
}
