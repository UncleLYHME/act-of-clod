import { clamp, TAU } from '../../core/math.ts'

const RATE = TAU / 60, DURATION = 8
export const TIP = 4.32, HEIGHT = .496

/** Distances in the plane of the dial. A shoe on the bed stops the
 * second hand, a shoe above it lets the hand continue underneath. */
interface Position { x: number; y: number; z: number; grounded: boolean }

export class Escapement {
  angle = 0
  paused = false
  credit = false
  private turns = 0
  private side = NaN
  private wound = -Infinity

  reset(time: number): void {
    this.angle = time * RATE
    this.turns = 0
    this.side = NaN
    this.wound = -Infinity
    this.paused = this.credit = false
  }
  age(t: number) { return t - this.wound }
  spinning(t: number) { return this.age(t) < DURATION }
  wind(t: number): void {
    if (this.spinning(t)) return
    this.wound = t
    this.turns += 2
    this.credit = false
    this.side = NaN
  }

  /** Seconds and rotations have a common timebase with the tower.
   * The spring runs down in eight seconds even if the clutch slips.
   * Take up any missed time gently, dropping whole turns. */
  step(t: number, h: number, foot?: Position): void {
    const u = clamp(this.age(t) / DURATION)
    const target = t * RATE + TAU * (this.turns - 2 + 2 * u * u * (3 - 2 * u))
    const missed = Math.floor((target - this.angle) / TAU)
    if (missed > 0) this.turns -= missed
    const next = Math.min(target - Math.max(0, missed) * TAU, this.angle + (u < 1 ? 2.5 : .564) * h)
    const held = this.paused
    this.paused = false
    if (foot) {
      const { x, y, z } = foot
      const along = x * Math.sin(next) - z * Math.cos(next)
      const side = x * Math.cos(next) + z * Math.sin(next)
      const d = Math.max(0, along - TIP)
      // Stop on the leading edge only. A person stepping off the back
      // of the pointer must never pin it there.
      const room = (along > TIP - .17 ? .503 : .465) + (held ? .018 : 0)
      if (y < HEIGHT + .966 && along > 0 && side > 0 && side ** 2 + d ** 2 < room ** 2) {
        this.paused = true
        return
      }
      const crossed = side * this.side <= 0 && Math.abs(side - this.side) < .41
      if (u < 1 && !foot.grounded && crossed && along >= .646 && along <= TIP && y > HEIGHT + .985 && y < 3.93) this.credit = true
      this.side = side
    } else this.side = NaN
    this.angle = next
  }
}
