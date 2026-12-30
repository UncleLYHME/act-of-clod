import { Vector3 } from 'three'
import { clamp } from '../../core/math.ts'

/** Tension is an effort, never a timer for standing at full extension. */
export class Breakaway {
  load = 0

  get broken(): boolean { return this.load >= 1 }

  reset(): void { this.load = 0 }

  step(h: number, outward: number, tight: number): void {
    const effort = clamp((outward - .26) / .74) * tight
    const rate = effort > .06 ? (.43 + .57 * effort) / 1.24 : -3.3
    this.load = clamp(this.load + h * rate)
  }
}

/** The reel pulls rubber back in while the pressure whips the last
 * loop about. Keep the mouth in front of the pump and vary both axes
 * on different periods, so it never settles into a circular sprinkler. */
export class FreeEnd {
  readonly tip = new Vector3()
  readonly velocity = new Vector3()
  private readonly from = new Vector3()
  private readonly root: Vector3
  private readonly side: number
  private time = 0

  constructor(root: Vector3, side: number) {
    this.root = root
    this.side = side
  }

  snap(at: Vector3): void {
    this.time = 0
    this.from.copy(at)
    this.tip.copy(at)
  }

  step(h: number): void {
    const t = this.time += h, s = this.side
    const phase = t + .81 * this.root.z
    const sweep = Math.sin(phase * 3.6) + .31 * Math.sin(phase * 6.97)
    const kick = Math.cos(phase * 5.17 + .53 * sweep)
    const lift = Math.sin(phase * 4.04 - .41 * kick)
    this.tip.copy(this.root)
    this.tip.x += s * (1.18 - .54 * kick - .16 * sweep)
    this.tip.z += .837 * sweep
    this.tip.y += -.42 + .72 * lift
    // A sharp first tug and one diminishing bounce in the same plane.
    this.tip.lerp(this.from, Math.exp(-6.6 * t) * Math.cos(9 * t))
    this.tip.y = Math.max(.25, this.tip.y + .43 * Math.sin(15 * t) * Math.exp(-3 * t))
    this.velocity.set(s * (1.19 + .59 * kick), .41 + .75 * lift - .39 * kick, 1.42 * sweep)
      .normalize().multiplyScalar(5.8 + .78 * kick)
  }
}
