import { clamp, TAU } from '../../core/math.ts'

export const WHEEL = { z: 153, radius: 13.4, floor: .74, hanger: 2.89, pods: 12, seconds: 31.6 } as const
export const AXLE = WHEEL.floor + WHEEL.hanger + WHEEL.radius
export const SPACING = TAU / WHEEL.pods

const ACCEL = 3.15, CLOSE = .74, LATCH = .22, OPEN = .8
const { seconds, radius } = WHEEL
const RATE = TAU / (seconds - ACCEL)
const ease = (u: number) => u * u * (3 - 2 * u)

/** Distance under a half-cosine speed ramp. Mirror it on the way in so
 * the floor stops precisely level with the sill, even on a long tick. */
function outbound(t: number): number {
  if (t > ACCEL) return RATE * (t - ACCEL / 2)
  return .5 * RATE * (t - Math.sin(Math.PI * t / ACCEL) * ACCEL / Math.PI)
}

export function angleAt(t: number): number {
  return t < seconds / 2 ? outbound(Math.max(0, t)) : TAU - outbound(Math.max(0, seconds - t))
}

export type Phase = 'ready' | 'closing' | 'rolling' | 'opening' | 'halted'
export type Change = 'dispatch' | 'arrive' | 'cancel' | 'open'

export class Revolution {
  phase: Phase = 'ready'
  elapsed = 0
  angle = 0
  private shut = 0
  get bar(): number { return ease(clamp(this.shut / CLOSE)) }
  get height(): number { return radius * (1 - Math.cos(this.angle)) }

  start(): boolean {
    if (this.phase !== 'ready') return false
    this.phase = 'closing'
    return true
  }

  reset(): void {
    this.phase = 'ready'
    this.angle = this.elapsed = this.shut = 0
  }

  /** The bar and the doors can still be freed with the drive locked. */
  release(h: number): void {
    this.shut = Math.max(0, Math.min(CLOSE, this.shut) - h * CLOSE / OPEN)
  }

  step(h: number, safe: boolean): Change | undefined {
    if (this.phase === 'closing') {
      if (!safe) {
        this.phase = 'opening'
        this.shut = Math.min(CLOSE, this.shut)
        return 'cancel'
      }
      this.shut += h
      if (this.shut >= CLOSE + LATCH) {
        this.phase = 'rolling'
        this.shut = CLOSE
        return 'dispatch'
      }
    } else if (this.phase === 'rolling') {
      this.elapsed = Math.min(seconds, this.elapsed + h)
      this.angle = angleAt(this.elapsed)
      if (this.elapsed === seconds) {
        this.phase = 'opening'
        return 'arrive'
      }
    } else if (this.phase === 'opening') {
      this.release(h)
      if (!this.shut) {
        this.reset()
        return 'open'
      }
    }
  }
}
