import { clamp } from '../../core/math.ts'
import type { Line, Side, Stop } from './lines.ts'

const OPEN = .68, CLOSE = .9, DWELL = 5.2
const ACCEL = 5.5, BRAKE = 7.5
export type Phase = 'boarding' | 'closing' | 'running' | 'opening'

/** Double-ended shuttles run throughout the day. When nobody's aboard,
 * approaching a lift calls the car directly, including from behind it.
 * A rider always gets the local service with every intermediate stop. */
export class Headway {
  readonly line: Line
  position: number
  speed = 0
  index = 0
  goal = 0
  direction: Side = 1
  phase: Phase = 'boarding'
  door = 1
  private standing = 0
  private request = -1
  private picked?: Side
  private previous = -1
  private carrying = false

  constructor(line: Line) {
    this.line = line
    this.position = line.stops[0]!.at
  }
  reset() {
    this.position = this.line.stops[0]!.at
    this.speed = this.index = this.goal = this.standing = 0
    this.request = this.previous = -1
    this.phase = 'boarding'
    this.direction = this.door = 1
    this.picked = undefined
    this.carrying = false
  }

  get here() { return this.line.stops[this.index]! }
  get next() { return this.line.stops[this.phase === 'running' ? this.goal : this.index + this.direction]! }
  get end() { return this.line.stops.at(this.direction > 0 ? -1 : 0)! }

  private depart(i: number, side: Side) {
    return i === 0 ? 1 : i === this.line.stops.length - 1 ? -1 : side
  }

  /** A direction has already been chosen, or the next arrival will
   * depart that way. Don't ask for a second press while it's coming. */
  expected(stop: Stop, terminal: Stop): boolean {
    if (this.phase !== 'running' && this.here === stop) return this.phase !== 'closing' && this.end === terminal
    if (this.line.stops[this.request] !== stop) return false
    const side = this.phase === 'running' ? this.direction : stop.at > this.position ? 1 : -1
    const outgoing = this.depart(this.request, this.picked ?? side)
    return this.line.stops.at(outgoing > 0 ? -1 : 0) === terminal
  }

  /** Buttons under the canopy let the player choose the other direction
   * before boarding. The nearest terminus has only one way out. */
  call(i: number, side?: Side) {
    if (i < 0 || i >= this.line.stops.length || this.carrying) return
    if (this.phase !== 'running' && this.index === i) {
      if (side) this.direction = this.depart(i, side)
      if (this.phase === 'closing') this.phase = 'opening'
      this.standing = 0
      this.request = -1
      this.picked = undefined
      return
    }
    if (this.request !== i) this.picked = undefined
    this.request = i
    if (this.phase === 'running' && this.goal !== i) this.direction = this.line.stops[i]!.at > this.position ? 1 : -1
    if (side) this.picked = this.depart(i, side)
    if (this.phase === 'running') this.goal = i
  }

  /** Approach in metres per second. A call behind a moving car first
   * brakes it to a standstill. Never step past the buffer or skip a door. */
  private advance(h: number) {
    const left = this.line.stops[this.goal]!.at - this.position
    const limit = this.request >= 0 ? 38 : 25
    const halfStep = BRAKE * h / 2
    const safe = Math.sqrt(halfStep ** 2 + 2 * BRAKE * Math.abs(left)) - halfStep
    const want = Math.sign(left) * Math.min(limit, safe, Math.abs(left) / h)
    const a = (this.speed * want < 0 || Math.abs(want) < Math.abs(this.speed)) ? BRAKE : ACCEL
    const last = this.speed
    this.speed += clamp(want - this.speed, -a * h, a * h)
    this.position += this.speed * h
    if (Math.abs(left) > .00001 || Math.abs(last) > BRAKE * h) return
    this.index = this.goal
    this.position = this.here.at
    this.speed = 0
    this.direction = this.depart(this.index, this.picked ?? this.direction)
    this.picked = undefined
    this.request = -1
    this.phase = 'opening'
    return 'arrive' as const
  }

  step(h: number, waiting: number, aboard: boolean, blocked: boolean) {
    this.carrying = aboard
    if (!aboard && waiting >= 0 && this.previous !== waiting) this.call(waiting)
    this.previous = waiting
    if (this.phase === 'running') return this.advance(h)
    if (this.phase === 'opening') {
      this.door = Math.min(1, this.door + h / OPEN)
      if (this.door === 1) { this.phase = 'boarding'; this.standing = 0 }
    } else if (this.phase === 'boarding') {
      this.standing += h
      if (blocked) this.standing = Math.min(this.standing, DWELL - 1.5)
      const hold = !aboard && this.index === waiting
      if (!blocked && !hold && (this.standing >= DWELL || this.request >= 0)) {
        this.phase = 'closing'
        return 'bell'
      }
    } else if (blocked) {
      this.phase = 'opening'
    } else {
      this.door = Math.max(0, this.door - h / CLOSE)
      if (!this.door) {
        this.phase = 'running'
        this.goal = !aboard && this.request >= 0 ? this.request : this.index + this.direction
        if (aboard) { this.picked = undefined; this.request = -1 }
        this.direction = this.goal > this.index ? 1 : -1
        return 'go'
      }
    }
  }
}
