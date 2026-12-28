import { clamp, TAU } from '../../core/math.ts'
import { YARD } from '../layout.ts'

/** The station sits on the northbound leg, between the lane and the
 * southern bend. Distance zero is the middle of the open guard's van. */
export const RAIL = {
  x: 60.8, north: 48, south: 87.85, radius: 10.02, stop: 81.1,
  gauge: .828, rail: .084, deck: .506,
} as const
const { x, north, south, radius: r, stop } = RAIL
const STRAIGHT = south - north, CURVE = Math.PI * r
export const LAP = 2 * STRAIGHT + TAU * r
export const WEST = x - r, EAST = x + r
export const CROSSINGS = [stop - YARD, stop - north + CURVE + YARD - north] as const

export interface Point { x: number; z: number; yaw: number }
export const round = (s: number) => s - LAP * Math.floor(s / LAP)

/** Positions along the track. Positive offsets go to the left of the
 * train when viewed from above, along its local X. */
export function railAt(s: number, offset = 0): Point {
  const d = round(s + south - stop), a = d - STRAIGHT, b = a - CURVE
  if (a < 0) return { x: WEST - offset, z: south - d, yaw: Math.PI }
  if (b < 0) {
    const t = a / r
    return { x: x - Math.cos(t) * (r + offset), z: north - Math.sin(t) * (r + offset), yaw: Math.PI - t }
  }
  if (b < STRAIGHT) return { x: EAST + offset, z: north + b, yaw: 0 }
  const t = (b - STRAIGHT) / r
  return { x: x + Math.cos(t) * (r + offset), z: south + Math.sin(t) * (r + offset), yaw: -t }
}

/** Run the two axles on the centre line. On a bend the carriage
 * straddles a chord instead of hanging outside the rails on a tangent. */
export function carriage(s: number, halfBase: number): Point {
  const a = railAt(s - halfBase), b = railAt(s + halfBase)
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(b.x - a.x, b.z - a.z) }
}

/** Nearest point on the track and distance to it, also at the join. */
export function nearest(xp: number, zp: number) {
  const dz = zp - clamp(zp, north, south)
  const dx = xp - x
  const s = dz < 0 ? stop - north + r * Math.atan2(-dz, -dx) :
    dz > 0 ? stop - north + CURVE + STRAIGHT + r * Math.atan2(dz, dx) :
    dx > 0 ? stop - north + CURVE + zp - north : stop - zp
  return { s: round(s), gap: Math.abs(Math.hypot(dx, dz) - r) }
}

const CLOSE = .752, OPEN = .883, LATCH = .382
const BRAKE = 3.65, ACCEL = 2.02, LIMIT = 6.08
export type Phase = 'ready' | 'closing' | 'rolling' | 'opening' | 'halted'
export type Change = 'cancel' | 'open' | 'depart' | 'arrive'

export class Journey {
  phase: Phase = 'ready'
  distance = 0
  speed = 0
  waiting = false
  private shut = 0
  get gate(): number {
    const u = Math.min(1, this.shut / CLOSE)
    return u * u * (3 - 2 * u)
  }
  start(): boolean {
    if (this.phase !== 'ready') return false
    this.phase = 'closing'
    this.distance = 0
    return true
  }
  reset(): void {
    this.phase = 'ready'
    this.distance = this.speed = this.shut = 0
    this.waiting = false
  }
  stop(): void {
    this.phase = 'halted'
    this.speed = 0
    this.waiting = false
  }
  /** Keep enough braking distance even on the tick that the train
   * changes from speeding up to slowing down. A blocker that appears
   * closer than that can demand an immediate stop. */
  step(h: number, aboard: boolean, clear = Infinity): Change | undefined {
    if (this.phase === 'closing') {
      if (!aboard) {
        this.phase = 'opening'
        this.shut = Math.min(CLOSE, this.shut)
        return 'cancel'
      }
      this.shut += h
      if (this.shut >= CLOSE + LATCH) {
        this.phase = 'rolling'
        this.shut = CLOSE
        return 'depart'
      }
    } else if (this.phase === 'rolling') {
      const space = Math.max(0, Math.min(clear, LAP - this.distance)), u = this.speed
      // (u + v)h/2 + v²/(2b) <= space.
      const k = BRAKE * h * .5
      const next = Math.max(0, Math.sqrt(Math.max(0, k * k + BRAKE * (2 * space - h * u))) - k)
      const v = Math.min(LIMIT, u + ACCEL * h, next)
      this.distance += Math.min(space, h * (u + v) * .5)
      this.speed = v
      this.waiting = clear < LAP - this.distance && space < .001 && v < .02
      if (LAP - this.distance < .00001) {
        this.phase = 'opening'
        this.speed = 0
        this.distance = LAP
        this.waiting = false
        return 'arrive'
      }
    } else if (this.phase === 'opening' || this.phase === 'halted') {
      this.shut = Math.max(0, Math.min(CLOSE, this.shut) - h * CLOSE / OPEN)
      if (!this.shut && this.phase === 'opening') {
        this.phase = 'ready'
        return 'open'
      }
    }
  }
}
