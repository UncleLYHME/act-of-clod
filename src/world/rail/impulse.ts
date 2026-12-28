import { clamp, TAU } from '../../core/math.ts'

export const TEETH = 36
const TOOTH = TAU / TEETH, STROKE = .264, KICK = .061

/** Water pushes the spoon out of the stream. On the return stroke
 * it taps the stop, advancing the head one notch. A wind-up valve
 * cuts the supply after two turns or on a second tap. */
export class Impulse {
  open = false
  pressure = 0
  angle = Math.PI
  wheel = 0
  arm = 0
  clicks = 0
  private stroke = 0
  private kick = KICK
  private rest = Math.PI

  reset(): void {
    this.angle = this.rest = Math.PI
    this.kick = KICK
    this.pressure = this.wheel = this.arm = this.stroke = this.clicks = 0
    this.open = false
  }

  toggle(): void {
    this.open = !this.open
    if (this.open) this.clicks = 0
  }

  /** True on the single tick the spoon meets the stop. */
  step(h: number): boolean {
    if (!this.open && !this.pressure && !this.wheel && !this.arm && this.kick === KICK) return false
    this.wheel = clamp(this.wheel + h * (this.open ? 3.81 : -4.4))
    this.pressure = clamp(this.pressure + h * (this.open ? 5.43 : -7.13))
    let hit = false
    if (this.open) {
      this.stroke += h * this.pressure / STROKE
      if (this.stroke >= 1) {
        this.stroke--
        this.rest += TOOTH
        this.kick = 0
        hit = true
        if (++this.clicks >= 2 * TEETH) this.open = false
      }
      this.arm = .938 * Math.sin(Math.PI * Math.pow(this.stroke, .847)) * this.pressure
    } else {
      this.stroke = 0
      this.arm = Math.max(0, this.arm - 10.6 * h)
    }
    this.kick = Math.min(KICK, this.kick + h)
    this.angle = this.rest - TOOTH * (1 - this.kick / KICK) ** 2
    return hit
  }
}
