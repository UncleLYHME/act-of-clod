import { clamp } from '../../core/math.ts'
import { NORTH, SOUTH } from './chart.ts'

export type Bank = 1 | -1
export const HULL = 2.7
const AT = (side: Bank) => side === 1 ? SOUTH - HULL - .09 : NORTH + HULL + .09
const other = (side: Bank): Bank => side === 1 ? -1 : 1
const RUN = AT(1) - AT(-1), TIME = 9.6
export type Signal = 'ready' | 'board' | 'leave' | 'stop' | 'moored' | 'closed'

/** A double-ended foot ferry. A shore call brings it across empty.
 * A passenger can step off during the warning bell without riding.
 * A second crossing waits at least four seconds for them to disembark. */
export class Crossing {
  bank: Bank = 1
  z = AT(1)
  speed = 0
  stopped = false
  private closed = false
  private wait = 0
  private request: Bank | null = null
  private boarding = 0
  private progress = 0
  private sailing = false
  private pace = 0

  reset(): void {
    this.z = AT(this.bank = 1)
    this.wait = this.speed = this.progress = this.pace = this.boarding = 0
    this.request = null
    this.closed = this.stopped = this.sailing = false
  }

  halt(): void {
    this.closed = this.stopped = true
    this.sailing = false
    this.pace = this.speed = this.boarding = 0
    this.request = null
  }

  get moving(): boolean { return this.sailing }
  get departing(): boolean { return !this.moving && this.boarding > 0 }
  get to(): Bank { return other(this.bank) }

  call(bank: Bank): Signal {
    if (this.closed) return 'closed'
    if (this.moving && bank === this.to) return 'ready'
    if (!this.moving && bank === this.bank) return 'board'
    this.request = bank
    return 'ready'
  }

  /** Returns a one-shot signal. Ramp the speed up and down in the
   * channel too, so a wader in the way can stop the ferry safely. */
  step(dt: number, aboard: boolean, blocked: boolean): Signal | undefined {
    if (this.closed) return
    if (!this.moving) {
      this.wait = Math.max(0, this.wait - dt)
      if (this.wait || (!aboard && this.request !== this.to)) {
        this.boarding = 0
        return
      }
      const ring = !this.boarding
      this.boarding += dt
      if (this.boarding < (aboard ? 1.68 : .72)) return ring ? 'leave' : undefined
      this.request = null
      this.sailing = true
      this.pace = blocked ? 0 : 1
      this.boarding = 0
    }
    const stop = blocked && !this.stopped
    this.stopped = blocked
    this.pace = clamp(this.pace + (blocked ? -3.9 : 1.75) * dt)
    this.progress = Math.min(1, this.progress + dt * this.pace / TIME)
    const p = this.progress, past = this.z
    // A half-period starts and ends at rest. The pace multiplier is
    // reserved for braking in the middle, never a second launch ramp.
    this.z = AT(this.bank) - this.bank * RUN * (.5 - .5 * Math.cos(Math.PI * p))
    this.speed = (this.z - past) / dt
    if (p === 1) {
      this.progress = this.pace = this.speed = 0
      this.bank = this.to
      this.closed = this.stopped = this.sailing = false
      this.wait = aboard ? 4.2 : 1.2
      return 'moored'
    }
    return stop ? 'stop' : undefined
  }
}
