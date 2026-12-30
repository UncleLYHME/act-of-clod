import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { Reach } from '../actor/reach.ts'
import { wrap } from '../core/math.ts'
import type { FlingWorld } from './fling.ts'

const up = new Vector3(0, 1, 0), roll = new Euler(0, 0, 0, 'YZX')
const palm = new Quaternion().setFromEuler(new Euler(Math.PI / 2, Math.PI, 0, 'YXZ'))
const ease = MathUtils.smoothstep
const RAISED = .26, END = 1.31, LOWER = .132

/** An open left hand. The player can keep walking with the case in
 * the right hand. Never change the heading used to steer. */
export class Wave {
  private time = END
  private lowering = 0
  private yaw = 0
  side?: number
  private readonly hand = new Reach()
  get active(): boolean { return this.time < END && !this.lowering }
  get reach(): Reach | undefined { return this.hand.weight ? this.hand : undefined }
  get facing(): number | undefined { return this.active && this.time < .91 ? this.yaw : undefined }

  start(heading: number, w: FlingWorld): void {
    if (this.time < END || !w.walker.grounded) return
    this.time = 0
    this.hand.waving = true
    const { pos } = w.walker
    this.yaw = Math.PI - heading
    const a = w.town.life.company(pos, this.yaw).wave
    if (a) {
      const angle = Math.atan2(a.at.x - pos.x, a.at.z - pos.z)
      const off = wrap(angle - this.yaw)
      const span = MathUtils.clamp(1.58 / a.at.distanceTo(pos), .31, .85)
      this.side = Math.sign(off || -1) * Math.max(0, span - Math.abs(off))
      this.yaw = angle
    }
  }

  /** Release the heading straight away. Finish lowering the arm even
   * if a jump or a kick has already started. */
  lower(): void {
    if (!this.active) return
    this.side = undefined
    this.lowering = LOWER
  }

  stop(): void {
    this.time = END
    this.lowering = 0
    this.side = undefined
    this.hand.weight = 0
  }

  step(dt: number, w: FlingWorld, smack?: Reach): void {
    if (this.time >= END) return
    const { pos, yaw, grounded } = w.walker
    if (!grounded) this.lower()
    const before = this.time
    if (this.lowering) {
      if ((this.lowering -= dt) <= 0) return this.stop()
    } else {
      if (!this.time && Math.abs(wrap(yaw - this.yaw)) > .82) return
      this.time += dt
    }
    const t = this.time
    if (t >= END) return this.stop()
    if (before < RAISED && t >= RAISED) {
      const a = w.town.life.company(pos, yaw).wave
      if (a && !a.reply) a.reply = { from: pos.clone(), age: 0, turn: 0 }
    }
    const h = this.hand, sweep = Math.sin((t - .19) * 14.1) * ease(t, .17, .32) * (1 - ease(t, .94, 1.17))
    h.weight = ease(t, 0, RAISED) * (1 - ease(t, 1.02, END))
    if (this.lowering) h.weight *= ease(this.lowering, 0, LOWER)
    h.align = ease(h.weight, .12, .94)
    h.at.set(.525 + sweep * .138, .91 - .064 * sweep ** 2, .219 + .038 * sweep)
      .applyAxisAngle(up, yaw).add(pos)
    h.frame.setFromEuler(roll.set(0, yaw, -.18 - .62 * sweep)).multiply(palm)
    // The swat keeps its own wind-up. Solve the fading greeting on
    // top of it so the elbow and wrist both follow the raised arm.
    if (smack && this.lowering) {
      smack.other = h
      smack.frame.slerp(h.frame, h.weight)
      smack.align = MathUtils.lerp(smack.align, 1, h.align)
      smack.curl *= 1 - h.weight
    }
  }
}
