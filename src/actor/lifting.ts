import { Euler, MathUtils, Vector3 } from 'three'
import { Reach } from './reach.ts'
import { CaseSlot } from './boarding.ts'
import type { Actor } from '../life/actor.ts'

const ease = MathUtils.smoothstep, up = new Vector3(0, 1, 0), tilt = new Euler(0, 0, 0, 'YXZ')

/** A two-handed grip about the waist. Hands and the case move with
 * the pelvis even as the feet step onto different stair treads. */
export class Lifting {
  readonly left = new Reach()
  readonly right = new Reach()
  readonly slot = new CaseSlot()
  squat = 0

  constructor() {
    this.left.other = this.right
    this.right.side = 'R'
    this.left.brace = true
  }

  hold(a: Actor, yaw: number, weight: number, bend: number, effort: number, shove = 0): void {
    const { wide, tall } = a.who.look
    this.squat = weight * bend
    this.left.lean = .105 + .207 * bend + .156 * shove + .03 * effort
    for (const h of [this.left, this.right]) {
      const sign = h === this.left ? 1 : -1
      h.weight = weight
      h.align = ease(weight, 0, .83)
      h.curl = .64 * ease(weight, .62, 1) * (1 - shove)
      h.at.set(sign * (.167 * wide + .033), .095 + (tall - 1) * .44 + .014 * effort, -.064 - .02 * bend)
        .applyAxisAngle(up, yaw).add(a.at)
      h.frame.setFromEuler(tilt.set(Math.PI / 2, yaw + Math.PI + sign * .98, sign * -.26))
    }
    this.stow(weight)
  }

  /** Follow through into empty space, then reach back for the case. */
  letGo(weight: number): void {
    this.left.weight = this.right.weight = weight
    this.left.curl = this.right.curl = 0
    this.left.align = this.right.align = weight
    this.squat *= weight
    this.stow(weight)
  }

  private stow(k: number): void {
    const back = ease(k, 0, .83)
    this.slot.offset.set(-.348 * (1 - back), -.19 + .43 * back, -.05 - .12 * back - .14 * Math.sin(Math.PI * back))
    this.slot.down = back
    this.slot.turn = Math.PI * .5 * back
  }
}
