import * as THREE from 'three'
import { clamp, TAU } from '../../core/math.ts'
import { DECK, NORTH, SOUTH } from './chart.ts'
import { BODY } from './gull.ts'

const { cos, sin, PI, atan2 } = Math, ease = THREE.MathUtils.smoothstep
export const PERCHES = [
  [1, -1], [-1, -1], [3, -1], [-1, 1], [1, 1], [-3, 1], [3, 1],
] as const

/** An oval over open water. Enter and leave tangentially to the quay,
 * easing into the first stroke and braking on the last. */
export class Circuit {
  readonly post: THREE.Vector3
  readonly at = new THREE.Vector3()
  readonly seconds: number
  private readonly inward: number
  private width: number
  private turn = 0
  private readonly length: number
  private readonly height: number
  yaw = 0
  climb = 0
  bank = 0
  open = 0
  power = 0
  phase = 0

  constructor(i: number) {
    const [number, bank] = PERCHES[i]!
    this.post = new THREE.Vector3(number * 7.4, DECK + .351 + BODY, (bank > 0 ? SOUTH : NORTH) + bank * .313)
    this.inward = -bank
    this.width = (i % 2 ? -1 : 1) * (Math.abs(number) === 1 ? 3.29 : 5.46)
    this.length = 5.8 + (i * 3.71 % 2.6)
    this.height = (bank > 0 ? 10.84 : 8.6) + (i * 1.67 % 2.4)
    this.seconds = 6.64 + (i * 2.11 % 2.53)
    this.sample(0)
  }

  /** Turn through the push-off, then keep that direction until perched. */
  launch(side: number, turn = true): void {
    const reverse = this.width * side < 0
    this.turn = turn && reverse ? PI * this.inward * Math.sign(this.width) : 0
    if (reverse) this.width *= -1
  }

  /** A pass above an occupied post starts the next circuit at the
   * same height. Feet and wing tips must never go through the player. */
  sample(progress: number, away = 0, returning = 0): void {
    const u = clamp(progress), bend = sin(TAU * u) / TAU
    const t = u - .645 * bend, angle = t * TAU
    const c = cos(angle), s = sin(angle), rise = sin(PI * t)
    const lift = away * (1 - ease(u, 0, .4)) + returning * ease(u, .58, .96)
    // Both feet spring clear before the first full downstroke. Flare
    // and fold above the bollard before settling on the way back.
    const edge = Math.min(u, 1 - u)
    const push = .823 * ease(edge, 0, .086) * (1 - ease(edge, .11, .335)) * (1 - lift)
    const altitude = Math.hypot(this.height * rise * (.653 + .347 * rise), lift * 3.12)
    this.at.set(this.post.x + this.width * s,
      this.post.y + altitude + push,
      this.post.z + this.inward * this.length * (1 - c))
    const dx = this.width * c, dz = this.length * s * this.inward
    this.yaw = atan2(dx, dz) + this.turn * (1 - ease(u * this.seconds, 0, .35))
    const span = Math.hypot(dx, dz)
    this.open = Math.max(lift, ease(u, 0, .061) * (1 - ease(u, .933, 1)))
    this.climb = this.open * (.5 * this.height * cos(PI * t) / span) * (1 - lift)
    this.bank = Math.max(lift, ease(edge, .081, .228)) * clamp(this.width * this.length * this.inward / (span * span) * .42, -.68, .68)
    // Work hard to clear the landing, soar, then flare and brake.
    this.power = (1 - ease(u, .24, .39) + ease(u, .68, .861)) * this.open
    this.phase = u * TAU * Math.round(this.seconds * 3.78) - .74 * sin(TAU * u) - .4
  }
}
