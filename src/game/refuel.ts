import * as THREE from 'three'
import { HAND_DROP, Reach } from '../actor/reach.ts'
import type { Controls } from '../core/input.ts'
import { wrap } from '../core/math.ts'
import type { Thing } from '../physics/thing.ts'
import { LENGTH } from '../world/fuel/hose.ts'
import type { Pump } from '../world/fuel/pump.ts'
import type { FlingWorld } from './fling.ts'
import { besideFiller, besidePump, canFill, inlet, withinReach } from './fuel-stop.ts'
import { JOG } from './stride.ts'
import type { Wish } from './walker.ts'

const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0)
const angle = new THREE.Quaternion().setFromAxisAngle(side, -.52)
const grip = new THREE.Vector3(), normal = new THREE.Vector3(), tip = new THREE.Vector3()
const rotation = new THREE.Quaternion(), roll = new THREE.Quaternion()
const smooth = THREE.MathUtils.smoothstep

export type PumpAction = 'Nozzle' | 'Return' | 'Fill' | 'Stop' | 'Cancel'

/** Walk the hose from one real rack to one real filler. Neither the
 * hose nor the hand grants permission to board or move that car. */
export class Refuel {
  private readonly w: FlingWorld
  private readonly hand = new Reach()
  private readonly orientation = new THREE.Quaternion()
  private nearby?: Pump
  private pump?: Pump
  private target?: Thing
  private trip = 0
  private state: 'take' | 'carry' | 'insert' | 'fill' = 'take'
  private approach = 0
  private time = 0
  private canWalkAway = false
  private message = ''
  private left = 0

  constructor(w: FlingWorld) { this.w = w }

  get busy(): boolean { return !!this.pump }
  get action(): PumpAction | undefined {
    if (!this.pump) return this.nearby ? 'Nozzle' : undefined
    if (this.state === 'fill') return 'Stop'
    if (this.state !== 'carry') return 'Cancel'
    return this.target?.spec.axles?.tank?.canTopUp ? 'Fill' : 'Return'
  }

  get hint(): string | undefined {
    const p = this.pump, tank = this.target?.spec.axles?.tank
    if (!p) {
      if (this.left > 0) return this.message
      if (this.nearby) return 'Pump ' + this.nearby.number + ' · Take the nozzle'
    } else if (this.state === 'take') return 'Pump ' + p.number
    else if (this.state === 'fill' && tank) return 'Filling · ' + tank.percent + '% · ' + p.reading
    else if (tank) return !tank.canTopUp ? 'Tank full' : this.target!.name + ' · ' + tank.percent + '%'
    else if (p.outlet.distanceTo(this.w.walker.pos) > LENGTH - .98) return 'Hose nearly taut'
    else return 'Find the gold cap · Driver’s side'
  }

  get reach(): Reach | undefined { return this.pump && this.hand.weight ? this.hand : undefined }

  /** Look down the gap between the pump and car from the nearer end.
   * A normal gesture pan can start behind a post and find no clear arc. */
  side(yaw: number): number | undefined {
    const p = this.pump
    if (!p || this.state === 'carry') return
    const across = Math.sin(yaw) * p.side
    if (Math.abs(across) < .06) return 0
    const lane = p.rack.x + p.side
    const lean = Math.asin(THREE.MathUtils.clamp((this.w.walker.pos.x - lane) / 4.4, -.23, .23))
    const turn = wrap((Math.cos(yaw) >= 0 ? lean : Math.PI - lean) - yaw)
    // From the car side the pump is already in sight. A smaller turn
    // keeps the hand and the meter together.
    return across > 0 ? turn : THREE.MathUtils.clamp(turn, -1.03, 1.03)
  }

  control(c: Controls, free: boolean, heading: number, dt: number): boolean {
    const { walker, sound } = this.w
    this.left -= dt
    this.nearby = undefined
    if (!this.pump) {
      if (!free || !walker.grounded || c.flop || c.tantrum || c.tow) return false
      this.nearby = besidePump(this.w, heading)
      if (!this.nearby || !c.use) return false
      this.pump = this.nearby
      this.pump.take()
      this.state = 'take'
      this.hand.side = this.w.doll.carryingLeft ? 'R' : 'L'
      this.time = this.approach = this.left = 0
      this.canWalkAway = Math.hypot(c.x, c.y) < .2
      return true
    }
    if (c.flop || c.tantrum || c.tow) { this.stop(); return true }
    const moving = Math.hypot(c.x, c.y) > .28
    if (!moving) this.canWalkAway = true
    if (this.state === 'carry') {
      this.target = besideFiller(this.w, this.pump)
      if (c.use) {
        if (!this.target?.spec.axles?.tank?.canTopUp) this.stop()
        else {
          this.trip = this.target.appearance
          this.state = 'insert'
          this.time = this.approach = 0
          this.canWalkAway = !moving
        }
      }
    } else if (c.use || moving && this.canWalkAway) {
      if (this.state === 'fill') {
        this.say(this.pump.sold.toFixed(1) + ' L added')
        sound.play('tick', { at: walker.pos })
      }
      this.stop()
    }
    return true
  }

  private say(text: string): void {
    this.message = text
    this.left = 1.8
  }

  stop(): void {
    this.pump?.release()
    this.nearby = this.pump = this.target = undefined
    this.hand.weight = this.hand.curl = this.hand.align = 0
  }

  /** Pose the free wrist just in front of the hip while walking. */
  private carry(): void {
    const { pos, yaw } = this.w.walker
    const sign = this.hand.side === 'L' ? 1 : -1
    this.hand.at.set(.346 * sign, .186, .322).applyAxisAngle(up, yaw).add(pos)
    this.orientation.setFromAxisAngle(up, yaw + Math.PI + sign * .31)
      .multiply(roll.setFromAxisAngle(side, .12))
  }

  step(h: number, move: Wish): Wish | undefined {
    const p = this.pump
    if (!p) return
    const { walker: me, sound } = this.w, { hand, state, target } = this
    if (!p.held || !p.intact || !me.grounded || me.recovering) {
      if (!p.intact) this.say('Pump out of order')
      this.stop()
      return
    }
    if (state === 'carry') {
      if (p.outlet.distanceToSquared(me.pos) > LENGTH ** 2 || !withinReach(this.w, p.outlet, me.pos)) {
        this.say('Hose pulled free')
        sound.play('snap', { at: me.pos, k: .38 })
        this.stop()
        return move
      }
      this.carry()
      hand.frame.copy(this.orientation)
      return { ...move, x: move.x * .62, z: move.z * .62 }
    }

    if (state === 'take') {
      grip.copy(p.rack)
      rotation.copy(p.frame)
      normal.set(p.side, 0, 0)
    } else {
      if (!target || target.appearance !== this.trip || !canFill(this.w, p, target)) {
        this.say('Fill interrupted')
        this.stop()
        return
      }
      inlet(target, grip, normal)
      rotation.setFromAxisAngle(up, Math.atan2(normal.x, normal.z)).multiply(angle)
      grip.sub(tip.set(0, .143, -.35).applyQuaternion(rotation))
    }
    // Line up the free shoulder with the handle without clipping the
    // walker through a door, the island or another parked car.
    const across = hand.side === 'L' ? .255 : -.255
    const stand = state === 'take' ? .407 : .319
    const dx = grip.x + normal.x * stand + normal.z * across - me.pos.x
    const dz = grip.z + normal.z * stand - normal.x * across - me.pos.z
    const miss = Math.hypot(dx, dz), facing = Math.atan2(-normal.x, -normal.z)
    const follow = Math.min(10, Math.sqrt(42 * Math.sqrt(me.grip) / Math.max(.01, miss))) / JOG
    const wish = { x: dx * follow, z: dz * follow, facing, jump: false, run: 0, pose: null }
    this.approach += h
    if (!this.time && this.approach > 1.45 || this.time && miss > .27) {
      this.say('No room to reach')
      this.stop()
      return
    }
    if (state !== 'take') this.carry()
    if (!this.time && (miss > .085 || Math.abs(wrap(me.yaw - facing)) > .19)) return wish
    this.time += h
    if (state === 'take') {
      hand.weight = hand.align = smooth(this.time, 0, .27)
      hand.curl = smooth(this.time, .19, .31)
      this.carry()
      const rack = 1 - smooth(this.time, .31, .6)
      hand.at.lerp(grip, rack)
      this.orientation.slerp(rotation, rack)
      if (this.time >= .6) {
        this.state = 'carry'
        sound.play('tick', { at: me.pos })
      }
    } else {
      const insert = smooth(this.time, 0, .39)
      hand.at.lerp(grip, insert)
      this.orientation.slerp(rotation, insert)
      if (state === 'insert' && this.time >= .39) {
        this.state = 'fill'
        sound.play('tick', { at: me.pos })
      } else if (state === 'fill' && target) {
        const tank = target.spec.axles!.tank!, last = Math.floor(p.sold / 3)
        p.deliver(tank, h)
        if (tank.full) {
          sound.play('ding', { at: me.pos })
          this.say('Tank full · ' + p.sold.toFixed(1) + ' L added')
          this.stop()
        } else if (last !== Math.floor(p.sold / 3)) sound.play('tick', { at: me.pos, k: .3 })
      }
    }
    hand.frame.copy(this.orientation)
    return wish
  }

  /** After the gait and the IK solve, follow the real hand. Once
   * seated in the cap, the spout stays still even as the body idles. */
  draw(): void {
    if (!this.pump || this.state === 'take' && this.time < .31) return
    const { nozzle } = this.pump
    if (this.state === 'fill') nozzle.position.copy(this.hand.at)
    else {
      const arm = this.w.ragdoll.limbs[`fore${this.hand.side}`].body
      nozzle.position.set(0, -HAND_DROP, 0).applyQuaternion(arm.rotation()).add(arm.translation())
    }
    nozzle.quaternion.copy(this.orientation)
  }
}
