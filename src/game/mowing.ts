import * as THREE from 'three'
import { Reach } from '../actor/reach.ts'
import type { Controls } from '../core/input.ts'
import { damp, wrap } from '../core/math.ts'
import type { Mower } from '../world/mower.ts'
import type { FlingWorld } from './fling.ts'
import { clear } from './overlook.ts'
import { JOG } from './stride.ts'
import type { Wish } from './walker.ts'

const pos = new THREE.Vector3(), back = new THREE.Vector3(), bar = new THREE.Vector3()
const q = new THREE.Quaternion(), smooth = THREE.MathUtils.smoothstep
const axle = new THREE.Vector3(1, 0, 0), tilt = new THREE.Quaternion()
const GAP = 1.44

/** The bar leads the walk. The feet follow the moving wheels through
 * the ordinary character controller, including resistance from walls. */
export class Mowing {
  private readonly world: FlingWorld
  private readonly left = new Reach()
  private readonly right = new Reach()
  private nearby?: Mower
  private held?: Mower
  private dropping = false
  private braking = false
  private time = 0
  private grip = 0
  private steer = 0
  private push = 0
  private turn = 0
  private speed = 0
  heading?: number
  revs?: number

  constructor(world: FlingWorld) {
    this.world = world
    this.right.side = 'R'
    this.left.brace = this.right.brace = true
  }

  get busy(): boolean { return !!this.held }
  get action(): 'Mow' | 'Let go' | undefined {
    if (!this.dropping) return this.held ? 'Let go' : this.nearby ? 'Mow' : undefined
  }

  /** At the handle a centred camera hides the whole machine behind
   * the walker. Ease onto the same shoulder as the pushing view. */
  side(yaw: number): number | undefined {
    if (!this.nearby) return
    const p = this.world.walker.pos, t = this.nearby.mower.body.translation()
    const angle = wrap(Math.atan2(t.x - p.x, p.z - t.z) - yaw)
    if (angle < -.59 || angle > .79) return
    return (.61 + Math.min(.2, angle)) * smooth(angle, -.59, -.32) * (1 - smooth(angle, .36, .79)) *
      (1 - smooth(Math.hypot(t.x - p.x, t.z - p.z), 2.13, 2.48))
  }

  private find(): Mower | undefined {
    const { walker, physics, town } = this.world
    if (!walker.grounded || walker.recovering) return
    for (const m of town.gardens.mowers) {
      if (!m.forwardDrive || m.mower.state === 'gone') continue
      const { body } = m.mower
      pos.copy(body.translation() as THREE.Vector3)
      if (pos.distanceToSquared(walker.pos) > 2.7 ** 2 || Math.abs(walker.pos.y - pos.y - .55) > .15) continue
      q.copy(body.rotation() as THREE.Quaternion)
      const v = body.linvel()
      if (q.x ** 2 + q.z ** 2 > .004 || Math.hypot(v.x, v.z) > .9) continue
      bar.set(0, .816, 1.007).applyQuaternion(q).add(pos)
      back.copy(walker.pos).sub(pos).applyQuaternion(q.invert())
      if (Math.abs(back.x) < .78 && back.z > 1.15 && back.z < 2.48 && clear(physics, walker.pos, bar) === 1) return m
    }
  }

  control(c: Controls, free: boolean, walk: Wish): void {
    this.nearby = free && !this.held && !c.flop && !c.tantrum ? this.find() : undefined
    if (this.held) {
      if (c.flop || c.tantrum) {
        this.braking = false
        return this.stop()
      }
      if (c.cancel) {
        this.dropping = true
        this.braking = c.y > .1
      }
    } else if (this.nearby && c.cancel) {
      this.held = this.nearby
      this.braking = false
      this.nearby = undefined
    }
    this.push = c.y
    this.steer = c.x
    // A stick already held forward on release must not ram the tall
    // bar. Let go of Forward, step aside or jump to walk normally.
    if (this.braking) {
      if ((!free && !this.held) || c.y <= .1 || Math.abs(c.x) > .35 || c.flop || c.tantrum) this.braking = false
      else walk.x = walk.z = 0
    }
  }

  stop(): void {
    this.held?.squeeze(0)
    this.held = this.nearby = undefined
    this.heading = this.revs = undefined
    this.dropping = false
    this.grip = this.speed = this.turn = this.time = 0
  }

  step(h: number): Wish | undefined {
    const m = this.held
    if (!m) return
    const { walker } = this.world, { body } = m.mower
    pos.copy(body.translation() as THREE.Vector3)
    q.copy(body.rotation() as THREE.Quaternion)
    back.set(0, 0, 1).applyQuaternion(q).setY(0).normalize()
    const yaw = Math.atan2(back.x, back.z), facing = yaw + Math.PI
    const dx = pos.x + GAP * back.x - walker.pos.x, dz = pos.z + GAP * back.z - walker.pos.z
    const miss = Math.hypot(dx, dz), v = body.linvel(), omega = body.angvel()
    this.time += h
    if (m.mower.state === 'gone' || !walker.grounded || walker.recovering || q.x ** 2 + q.z ** 2 > .006 ||
      Math.abs(walker.pos.y - pos.y - .55) > .16 || Math.hypot(v.x, v.z) > 3 || Math.abs(omega.y) > 3 ||
      miss > (this.grip ? .24 : 1.45) || (!this.grip && this.time > 1.25)) {
      this.stop()
      return
    }
    this.heading = -yaw
    if (this.dropping) {
      this.grip = Math.max(0, this.grip - 3.53 * h)
      if (!this.grip) { this.stop(); return }
    } else if (this.grip || miss < .046 && Math.hypot(walker.vel.x, walker.vel.z) < .53 && Math.abs(wrap(facing - walker.yaw)) < .16) {
      this.grip = Math.min(1, this.grip + 2.65 * h)
    }
    m.squeeze(smooth(this.grip, .7, .9))
    const driving = this.grip === 1
    this.revs = this.grip >= .9 ? .37 + Math.abs(this.speed) * .105 : undefined
    this.turn = damp(this.turn, driving ? -this.steer * 1.56 : 0, 12, h)
    this.speed = damp(this.speed, driving ? this.push * (this.push > 0 ? 2.05 : 1.28) : 0, 11, h)
    if (this.grip) {
      // Rapier lists a newly awake body on its next step. Include it
      // in this step's picture too, before solving either hand.
      if (body.isSleeping() && (this.speed || this.turn)) {
        body.wakeUp()
        this.world.physics.free(m.mower)
      }
      if (driving && (this.push || this.steer)) this.world.blame.push(m.mower)
      body.setAngvel({ x: omega.x, y: this.turn, z: omega.z }, true)
      body.setLinvel({ x: -back.x * this.speed, y: v.y, z: -back.z * this.speed }, true)
    }
    // The hands travel around the axle in a turn. Feed that sideways
    // speed to the feet as well, so the arm never has to stretch.
    // Leave braking room on slippery grass when coming up to the bar.
    const follow = this.grip ? 14 : Math.min(13, Math.sqrt(48 * Math.sqrt(walker.grip) / Math.max(.01, miss)))
    const x = follow * dx - back.x * this.speed + GAP * back.z * this.turn
    const z = follow * dz - back.z * this.speed - GAP * back.x * this.turn
    const top = JOG * (1 - Math.max(...walker.limp) * .25)
    return { x: x / top, z: z / top, facing, jump: false, run: 0, pose: null }
  }

  /** Physics can deflect the deck during a step. Solve the fingers
   * against the final position just before drawing both models. */
  get reach(): Reach | undefined {
    if (!this.held || !this.grip) return
    const { body } = this.held.mower
    pos.copy(body.translation() as THREE.Vector3)
    q.copy(body.rotation() as THREE.Quaternion)
    this.left.other = this.world.doll.carrying ? undefined : this.right
    // Bring the elbow up first. Pass the thumb behind the rubber
    // before the fingertips hook over the red safety lever.
    const t = this.grip, over = smooth(t, .435, .66)
    const high = .813 + .11 * (1 - smooth(t, .59, .71))
    const near = .995 + .294 * (1 - over) + .023 * smooth(t, .49, .726) * (1 - smooth(t, .66, 1))
    const roll = .36 * smooth(t, .44, .67) * (1 - smooth(t, .83, 1))
    for (const hand of [this.left, this.right]) {
      hand.weight = smooth(t, 0, .59)
      hand.curl = smooth(t, .68, 1)
      hand.align = smooth(t, .08, .55)
      hand.at.set(hand === this.left ? -.148 : .148, high, near).applyQuaternion(q).add(pos)
      hand.frame.copy(q).multiply(tilt.setFromAxisAngle(axle, roll))
    }
    return this.left
  }
}
