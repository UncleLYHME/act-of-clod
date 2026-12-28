import { clamp } from '../../core/math.ts'

export const COURT = {
  x: -55.3, z: 86.6, takeoff: 4.888, axle: .633, tilt: .166, end: 2.95,
  seat: 2.306, rim: 3.139, goal: 5.98, radius: .55, ball: .221,
} as const
const { tilt, seat, rim, radius, ball } = COURT
const { abs } = Math

/** A rubber stop under each seat. While somebody stands on one end,
 * their weight overcomes the centring springs. A hard landing also
 * loads the throwing cup. It releases only at the bottom of the stroke. */
export class Balance {
  angle = 0
  rate = 0
  load = 0
  hit = 0

  reset(): void {
    this.angle = this.rate = this.hit = this.load = 0
  }

  land(z: number, fall: number): void {
    const arm = clamp(z / seat, -1, 1)
    this.rate = clamp(this.rate + arm * fall * .304, -3.6, 3.6)
    if (z > 1.51 && fall > 2.9 && this.angle < tilt - .047)
      this.load = (.94 + clamp((fall - 5.15) / 3.22) * .071) *
        clamp((z - 1.55) / .306) * clamp((3.211 - z) / .407)
  }

  step(h: number, weight: number): number {
    this.hit = 0
    const target = tilt * 1.49 * clamp(weight / seat, -1, 1)
    if (!target && abs(this.angle) < .0001 && abs(this.rate) < .001) {
      this.reset()
      return 0
    }
    this.rate += ((target - this.angle) * 53 - this.rate * 8.81) * h
    this.angle += this.rate * h
    if (abs(this.angle) < tilt) {
      if (this.rate <= 0) this.load = 0
      return 0
    }
    this.hit = this.rate
    const release = this.hit > 0 ? this.load : 0
    this.load = 0
    this.angle = Math.sign(this.angle) * tilt
    this.rate *= abs(this.rate) < .29 ? 0 : -.187
    return release
  }
}

/** A sprung scoop limits the speed of a full stroke. Short strokes
 * lose both height and reach. Too much power can hit the backboard. */
export function launch(load: number) {
  const power = clamp(load / .94, .516, 1)
  // A second catch opens the lip further for a hard landing.
  const bank = load > .955 ? .68 + .32 * clamp((load - .955) / .056) : 0
  return { x: 0, y: (8.404 + bank * .162) * power, z: -(4.049 + bank * 1.99) * power }
}

/** Test a downward crossing of the ring, interpolating between
 * physics poses. Stroking the rim from outside never scores. */
export function through(y: number, r: number, lastY: number, lastR: number): boolean {
  if (y >= rim || lastY < rim) return false
  const t = (lastY - rim) / (lastY - y)
  return lastR + (r - lastR) * t < radius - ball + .006
}
