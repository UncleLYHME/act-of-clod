import { Vector3, type Vector3Like } from 'three'
import type { Rank } from './ranks.ts'

/** The meter starts at flag fall and ticks every four metres. The
 * quoted maximum is based on the length of the two streets, so going
 * in circles cannot earn more than driving the passenger straight there. */
export class Fare {
  readonly to: Rank
  readonly limit: number
  private readonly last = new Vector3()
  private distance = 0
  private rough = 0
  tipped = true

  constructor(from: Rank, to: Rank, at: Vector3Like) {
    this.to = to
    this.limit = Math.abs(from.x - to.x) + Math.abs(from.z - to.z)
    this.last.copy(at)
  }

  get amount(): number { return 60 + 5 * Math.floor(this.distance / 4) }
  get total(): number { return this.amount + (this.tipped ? 75 : 0) }

  step(at: Vector3Like, h: number, driving: boolean, speed: number, spin: number, hit: boolean): void {
    const metres = Math.hypot(at.x - this.last.x, at.z - this.last.z)
    this.last.copy(at)
    if (hit) this.tipped = false
    if (!driving) return
    // Ignore suspension chatter, the tow truck and discontinuities.
    if (speed > .26 && metres < 34 * h + .03) this.distance = Math.min(this.limit, this.distance + metres)
    this.rough = Math.max(0, this.rough + h * (Math.abs(spin) * speed > 16 ? 1 : -.6))
    if (this.rough > .36) this.tipped = false
  }
}
