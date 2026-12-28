import { clamp, TAU } from '../../core/math.ts'

export const STRIKER = { x: -11.7, z: 134.6, rail: 2.592, rise: 2.244, marks: 12, target: .279 } as const
const { rise, target, marks } = STRIKER
const G = 14, THROW = .047
const { sin, sqrt, abs, floor } = Math

/** At the centre the lever is directly under the plunger. Remember the
 * needle at the press, before the hand has had time to wind up. */
export function needle(time: number): number {
  return sin(time * TAU / 3.6)
}

export type Knock = 'bell' | 'fall' | 'rest'

/** A steel puck in vertical free flight between two stops. Test the
 * apex, so a short step either side of the bell can't lose the ring. */
export class Striker {
  y = 0
  private v = 0
  best = 0
  score = 0
  private peak = 0
  private meter = 0
  private elapsed = 0
  private ringing = -1
  busy = false
  private falling = false
  get lever(): number {
    if (!this.busy) return 0
    const t = this.elapsed - THROW
    return t < 0 ? 1 + t / THROW : Math.exp(-t * 15) * Math.cos(t * 37)
  }
  get gong(): number {
    return this.ringing < 0 ? 0 : Math.exp(-this.ringing * 6) * sin(this.ringing * 56)
  }

  pointer(time: number): number { return this.busy ? this.meter : needle(time) }

  reset(): void {
    this.score = this.best = this.elapsed = this.y = this.peak = this.v = 0
    this.busy = this.falling = false
    this.ringing = -1
  }

  strike(pressed: number): boolean {
    if (this.busy) return false
    this.busy = true
    this.meter = needle(pressed)
    const miss = (abs(this.meter) - target) / (1 - target)
    this.peak = rise * (1 - .812 * miss)
    this.v = sqrt(2 * G * this.peak)
    this.elapsed = this.score = this.y = 0
    this.ringing = -1
    this.falling = false
    return true
  }

  step(h: number): Knock | undefined {
    if (!this.busy) return
    this.elapsed += h
    if (this.ringing >= 0) this.ringing += h
    const dt = Math.min(h, this.elapsed - THROW)
    if (dt <= 0) return
    const speed = this.v, start = this.y
    this.v -= G * dt
    this.y += (speed + this.v) * .5 * dt
    if (!this.falling) {
      if (this.peak >= rise && (this.y >= rise || this.v <= 0)) {
        const impact = sqrt(2 * G * (this.peak - rise))
        const after = clamp(dt - (speed - impact) / G, 0, dt)
        this.ringing = after
        this.v = -impact * .248 - after * G
        this.y = rise + after * (this.v + after * G * .5)
        this.falling = true
        this.best = this.score = marks
        return 'bell'
      }
      if (this.v > 0) return
      this.falling = true
      this.score = Math.max(1, floor(marks * this.peak / rise))
      this.best = Math.max(this.score, this.best)
    }
    if (this.y > 0) return
    const impact = sqrt(speed * speed + 2 * G * start)
    if (impact < 1.25) {
      this.y = this.v = 0
      this.ringing = -1
      this.busy = false
      return 'rest'
    }
    const after = clamp(dt - (speed + impact) / G, 0, dt)
    this.v = impact * .214 - after * G
    this.y = Math.max(0, after * (this.v + after * G * .5))
    if (impact > 3) return 'fall'
  }
}
