import * as THREE from 'three'
import { HAND_DROP, Reach } from '../actor/reach.ts'
import type { Controls } from '../core/input.ts'
import { wrap } from '../core/math.ts'
import type { Thing } from '../physics/thing.ts'
import { Breakaway } from '../world/fuel/breakaway.ts'
import { LENGTH } from '../world/fuel/hose.ts'
import type { Pump } from '../world/fuel/pump.ts'
import type { FlingWorld } from './fling.ts'
import { atRack, besideFiller, besidePump, canFill, inlet, withinReach } from './fuel-stop.ts'
import { JOG } from './stride.ts'
import { FuelTricks } from './fuel-tricks.ts'
import type { Wish } from './walker.ts'

const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0)
const angle = new THREE.Quaternion().setFromAxisAngle(side, -.52)
const grip = new THREE.Vector3(), normal = new THREE.Vector3(), tip = new THREE.Vector3()
const rotation = new THREE.Quaternion(), roll = new THREE.Quaternion()
const smooth = THREE.MathUtils.smoothstep
const INSERT = .39, REACH = .6, GRASP = .31
// Reserve the last hand's breadth for the swivel as the walker turns.
const LEASH = LENGTH - .46
const proposed = new THREE.Vector3()

export type PumpAction = 'Nozzle' | 'Return' | 'Fill' | 'Stop' | 'Cancel'

/** Walk the hose from one real rack to one real filler. Neither the
 * hose nor the hand grants permission to board or move that car. */
export class Refuel {
  private readonly w: FlingWorld
  private readonly hand = new Reach()
  private readonly pull = new Breakaway()
  readonly tricks: FuelTricks
  private readonly orientation = new THREE.Quaternion()
  private nearby?: Pump
  private pump?: Pump
  private target?: Thing
  private trip = 0
  private state: 'take' | 'carry' | 'insert' | 'fill' | 'withdraw' | 'hang' = 'take'
  private returning = false
  private readonly socket = new THREE.Vector3()
  private readonly seated = new THREE.Quaternion()
  private saleAtCap = 0
  private approach = 0
  private time = 0
  private canWalkAway = false
  private tug = 0
  private glance = 0
  private message = ''
  private left = 0

  constructor(w: FlingWorld) {
    this.w = w
    this.tricks = new FuelTricks(w)
  }

  get busy(): boolean { return !!this.pump || this.tricks.striking }
  get pour(): 'Pour' | 'Stop' | undefined {
    if (this.pump && this.state === 'carry' && !this.tricks.striking) return this.tricks.pouring ? 'Stop' : 'Pour'
  }
  get action(): PumpAction | undefined {
    if (this.tricks.striking) return
    if (!this.pump) return this.nearby ? 'Nozzle' : undefined
    if (this.state === 'fill') return 'Stop'
    if (this.state === 'withdraw' || this.state === 'hang' && this.time > 0 ||
      this.state === 'take' && this.time >= GRASP) return
    if (this.state !== 'carry') return 'Cancel'
    if (this.target?.spec.axles?.tank?.canTopUp) return 'Fill'
    if (atRack(this.w, this.pump)) return 'Return'
  }

  get hint(): string | undefined {
    const p = this.pump, tank = this.target?.spec.axles?.tank
    const lighting = this.tricks.hint
    if (lighting) return lighting
    if (!p) {
      if (this.left > 0) return this.message
      if (this.tricks.canLight) return 'Fuel trail · Use lighter'
      if (this.nearby) return 'Pump ' + this.nearby.number + ' · Take the nozzle'
    } else if (this.state === 'take') return 'Pump ' + p.number
    else if (this.state === 'fill' && tank) return 'Filling · ' + tank.percent + '% · ' + p.reading
    else if (this.state === 'hang') return 'Pump ' + p.number + ' · Returning nozzle'
    else if (this.pull.load > .48) return 'Hose taut · Keep pulling to snap'
    else if (this.tricks.pouring) return 'Pouring · ' + p.reading + ' · Stop to light'
    else if (this.left > 0) return this.message
    else if (this.tricks.canLight) return 'Fuel trail · Back to pump ' + p.number
    else if (tank?.canTopUp) return this.target!.name + ' · ' + tank.percent + '%'
    else if (p.outlet.distanceTo(this.w.walker.pos) > LEASH - .37) return 'Hose taut · Back to pump ' + p.number
    else if (this.returning || tank || p.sold) return (tank ? 'Tank full · ' : '') + 'Return to pump ' + p.number
    else return 'Pump ' + p.number + ' · Find the gold cap'
  }

  get reach(): Reach | undefined {
    return this.tricks.lighter?.hand ?? (this.pump && this.hand.weight ? this.hand : undefined)
  }

  /** Look down the gap between the pump and car from the nearer end.
   * A normal gesture pan can start behind a post and find no clear arc. */
  side(yaw: number): number | undefined {
    const p = this.pump
    if (this.glance > 0) return this.tug
    if (!p || this.state === 'carry') return
    const across = Math.sin(yaw) * p.side
    if (Math.abs(across) < .06) return 0
    // Looking straight into the rack, either end of the lane is as
    // close. Swing to the hand holding the nozzle, clear of the case.
    if (across < 0 && Math.abs(Math.cos(yaw)) < .19 && (this.state === 'take' || this.state === 'hang')) {
      return this.hand.side === 'L' ? 1.33 : -1.33
    }
    const lane = p.rack.x + p.side
    const lean = Math.asin(THREE.MathUtils.clamp((this.w.walker.pos.x - lane) / 4.4, -.23, .23))
    const turn = wrap((Math.cos(yaw) >= 0 ? lean : Math.PI - lean) - yaw)
    // From the car side the pump is already in sight. A smaller turn
    // keeps the hand and the meter together.
    return across > 0 ? turn : THREE.MathUtils.clamp(turn, -1.03, 1.03)
  }

  control(c: Controls, free: boolean, heading: number, dt: number): boolean {
    const { walker } = this.w
    this.left -= dt
    this.glance -= dt
    this.nearby = undefined
    const { tricks } = this
    if (tricks.striking) return true
    tricks.aim(this.pump ? this.state === 'carry' : free, !!this.pump, heading)
    if (tricks.canLight && c.kick && !c.use && !c.smack && !c.flop && !c.tantrum && !c.tow) {
      this.pull.reset()
      tricks.strike(this.pump ? this.hand : undefined, this.pump && { from: this.pump.outlet, length: LEASH })
      return true
    }
    if (!this.pump) {
      if (!free || !walker.grounded || c.flop || c.tantrum || c.tow) return false
      this.nearby = besidePump(this.w, heading)
      if (!this.nearby || !c.use) return false
      tricks.stop()
      this.pump = this.nearby
      this.pump.take()
      this.state = 'take'
      this.returning = false
      this.hand.side = this.w.doll.carryingLeft ? 'R' : 'L'
      this.time = this.approach = this.left = 0
      this.canWalkAway = Math.hypot(c.x, c.y) < .2
      return true
    }
    const moving = Math.hypot(c.x, c.y) > .28
    if (!moving) this.canWalkAway = true
    if (this.state === 'carry') {
      if (!c.use && c.smack) {
        tricks.toggle()
        this.left = 0
      }
      this.target = this.returning || tricks.pouring ? undefined : besideFiller(this.w, this.pump)
      // A closely parked car can put both handles within reach.
      if (this.target && atRack(this.w, this.pump)) {
        inlet(this.target, grip, normal)
        if (walker.pos.distanceToSquared(grip) > walker.pos.distanceToSquared(this.pump.rack)) this.target = undefined
      }
      if (c.use) {
        if (this.target?.spec.axles?.tank?.canTopUp) {
          this.trip = this.target.appearance
          this.saleAtCap = this.pump.sold
          this.state = 'insert'
        } else if (atRack(this.w, this.pump)) {
          this.state = 'hang'
          this.target = undefined
        } else {
          this.say('Return to pump ' + this.pump.number)
          return true
        }
        tricks.stop()
        this.pull.reset()
        this.time = this.approach = this.left = 0
        this.canWalkAway = !moving
      }
    } else if (c.use || moving && this.canWalkAway) {
      if (this.state === 'fill' || this.state === 'insert') this.withdraw()
      else if (this.state === 'hang' && !this.time) this.state = 'carry'
      else if (this.state === 'take' && this.time < GRASP) this.stop()
    }
    return true
  }

  /** Stop the meter immediately. Retrace the reach from the last good
   * grip even if the car has rolled away or respawned in another bay. */
  private withdraw(interrupted = false): void {
    const p = this.pump!, tank = this.target?.spec.axles?.tank
    this.returning = this.state === 'fill'
    if (this.returning || interrupted) {
      const result = interrupted ? 'Fill interrupted' : tank?.full ? 'Tank full' : (p.sold - this.saleAtCap).toFixed(1) + ' L added'
      this.say(result + ' · Back to pump ' + p.number)
      this.w.sound.play(tank?.full ? 'ding' : 'tick', { at: this.w.walker.pos })
    }
    this.target = undefined
    this.time = Math.min(this.time, INSERT)
    this.state = this.time ? 'withdraw' : 'carry'
  }

  /** Constrain the swept displacement, so an ordinary stride, a post
   * or the end of the hose can't make the nozzle fly out of the hand. */
  limit(move: { x: number; y: number; z: number }): void {
    const p = this.pump
    if (!p || this.state !== 'carry' || !move.x && !move.z) return
    const { pos, vel } = this.w.walker
    proposed.copy(pos).add(move)
    const far = proposed.distanceToSquared(p.outlet)
    const taut = far > LEASH ** 2 && far > pos.distanceToSquared(p.outlet)
    const snag = !withinReach(this.w, p.outlet, proposed) && withinReach(this.w, p.outlet, pos)
    if (taut || snag) {
      move.x = move.z = vel.x = vel.z = 0
      if (snag) this.say('Hose caught · Back to pump ' + p.number)
    }
  }

  private say(text: string): void {
    this.message = text
    this.left = 1.8
  }

  stop(): void {
    this.glance = 0
    this.hand.brace = false
    this.pull.reset()
    this.tricks.stop()
    this.pump?.release()
    this.nearby = this.pump = this.target = undefined
    this.hand.weight = this.hand.curl = this.hand.align = 0
  }

  /** Pose the free wrist just in front of the hip while walking. */
  private carry(): void {
    const { pos, yaw } = this.w.walker
    const sign = this.hand.side === 'L' ? 1 : -1
    const tilt = smooth(this.tricks.tilt, 0, 1)
    const low = this.tricks.lighter?.squat ?? 0
    this.hand.at.set((.346 + .09 * tilt + .081 * low) * sign, .186 - .175 * tilt - .19 * low, .322 - .135 * tilt - .098 * low).applyAxisAngle(up, yaw).add(pos)
    // The shoulder draws back in two small tugs before the joint gives.
    const load = this.pull.load
    this.hand.brace = load > 0
    this.hand.lean = .08 + smooth(load, 0, .79) * (.39 + .062 * Math.sin(15 * load))
    if (load) {
      const strain = smooth(load, 0, .64) * (.49 + .064 * Math.sin(15 * load))
      this.hand.at.addScaledVector(proposed.subVectors(this.pump!.outlet, pos).setY(0).normalize(), strain)
      this.hand.at.y += .139 * load
    }
    this.orientation.setFromAxisAngle(up, yaw + Math.PI + sign * (.31 + .46 * low))
      .multiply(roll.setFromAxisAngle(side, .12 - 1.49 * tilt - .35 * low))
  }

  step(h: number, move: Wish): Wish | undefined {
    const p = this.pump
    if (!p) return this.tricks.swing(h)
    const { walker: me, sound } = this.w, { hand, state, target } = this
    if (!p.held || !p.intact || me.recovering || !me.grounded && me.vel.y > 1) {
      if (!p.intact) this.say('Pump out of order')
      this.stop()
      return
    }
    if (state === 'carry' || state === 'withdraw') {
      const lighting = this.tricks.swing(h)
      hand.weight = hand.align = hand.curl = 1
      this.tricks.tip(h)
      this.carry()
      if (state === 'withdraw') {
        this.time = Math.max(0, this.time - h)
        const amount = smooth(this.time, 0, INSERT)
        hand.at.lerp(this.socket, amount)
        this.orientation.slerp(this.seated, amount)
        if (!this.time) this.state = 'carry'
      }
      hand.frame.copy(this.orientation)
      if (lighting) return lighting
      if (!this.tricks.pour(p, hand.at, this.orientation, h)) this.say('Aim at clear paving')
      if (state === 'withdraw') return { ...move, x: 0, z: 0 }
      // Lose the outward part of a stride, but let the player walk
      // around the edge of the hose's reach or straight back in.
      const delta = proposed.subVectors(me.pos, p.outlet).setY(0)
      const outward = Math.max(0, move.x * delta.x + move.z * delta.z)
      const tension = smooth(me.pos.distanceTo(p.outlet), LEASH - .22, LEASH - .02)
      const effort = me.grounded ? outward / Math.max(.01, delta.length()) : 0
      const before = this.pull.load
      this.pull.step(h, effort, tension)
      if (!before && this.pull.load) {
        // At full stretch the opposite pump often fills the chase view.
        // Look down the lane past the hand until the end springs free.
        const back = Math.atan2(-delta.x, delta.z)
        this.tug = wrap(back + p.side * 1.13 - this.w.rig.yaw)
      }
      if (this.pull.load) this.glance = .24
      if (this.pull.broken) {
        p.tear()
        this.stop()
        this.glance = 1.08
        this.say('Hose snapped · Pump ' + p.number)
        this.w.rig.kick(.27)
        me.recoil(delta.normalize().multiplyScalar(2.37).setY(0), .137)
        return move
      }
      if (before < .41 && this.pull.load >= .41) sound.play('tick', { at: hand.at, k: .85 })
      const pull = outward * tension / Math.max(.01, delta.lengthSq())
      return { ...move, x: (move.x - pull * delta.x) * .62, z: (move.z - pull * delta.z) * .62,
        squat: this.pull.load * .62, facing: this.pull.load > .15 ? Math.atan2(delta.x, delta.z) : undefined }
    }

    const rack = state === 'take' || state === 'hang'
    if (rack) {
      grip.copy(p.rack)
      rotation.copy(p.frame)
      normal.set(p.side, 0, 0)
    } else {
      if (!target || target.appearance !== this.trip || !canFill(this.w, p, target)) {
        this.withdraw(true)
        return
      }
      inlet(target, grip, normal)
      rotation.setFromAxisAngle(up, Math.atan2(normal.x, normal.z)).multiply(angle)
      grip.sub(tip.set(0, .143, -.35).applyQuaternion(rotation))
    }
    // Line up the free shoulder with the handle without clipping the
    // walker through a door, the island or another parked car.
    const across = hand.side === 'L' ? .255 : -.255
    const stand = rack ? .407 : .319
    const dx = grip.x + normal.x * stand + normal.z * across - me.pos.x
    const dz = grip.z + normal.z * stand - normal.x * across - me.pos.z
    const miss = Math.hypot(dx, dz), facing = Math.atan2(-normal.x, -normal.z)
    const follow = Math.min(10, Math.sqrt(42 * Math.sqrt(me.grip) / Math.max(.01, miss))) / JOG
    const wish = { x: dx * follow, z: dz * follow, facing, jump: false, run: 0, pose: null }
    this.approach += h
    if (!this.time && this.approach > 1.45 || this.time && miss > .27) {
      if (!rack) this.withdraw(true)
      else if (state === 'take' && this.time < GRASP) this.stop()
      else this.state = 'carry'
      this.say('No room to reach')
      return
    }
    if (state !== 'take') {
      this.carry()
      hand.frame.copy(this.orientation)
    }
    if (!this.time && (miss > .085 || Math.abs(wrap(me.yaw - facing)) > .19)) return wish
    this.time += h
    if (rack) {
      const t = state === 'take' ? this.time : REACH - this.time
      hand.weight = hand.align = smooth(t, 0, .27)
      hand.curl = smooth(t, .19, GRASP)
      this.carry()
      const amount = 1 - smooth(t, GRASP, REACH)
      hand.at.lerp(grip, amount)
      this.orientation.slerp(rotation, amount)
      if (this.time >= REACH) {
        if (state === 'take') this.state = 'carry'
        else {
          p.hang()
          this.stop()
          this.left = 0
        }
        sound.play('tick', { at: me.pos })
      }
    } else {
      this.socket.copy(grip)
      this.seated.copy(rotation)
      const insert = smooth(this.time, 0, INSERT)
      hand.at.lerp(grip, insert)
      this.orientation.slerp(rotation, insert)
      if (state === 'insert' && this.time >= INSERT) {
        this.state = 'fill'
        sound.play('tick', { at: me.pos })
      } else if (state === 'fill' && target) {
        const tank = target.spec.axles!.tank!, last = Math.floor(p.sold / 3)
        p.deliver(tank, h)
        if (tank.full) this.withdraw()
        else if (last !== Math.floor(p.sold / 3)) sound.play('tick', { at: me.pos, k: .3 })
      }
    }
    hand.frame.copy(this.orientation)
    return wish
  }

  /** After the gait and the IK solve, follow the real hand. Once
   * seated in the cap, the spout stays still even as the body idles. */
  draw(): void {
    if (!this.pump || this.state === 'take' && this.time < GRASP) return
    const { nozzle } = this.pump
    if (this.state === 'hang' && this.time >= REACH - GRASP) {
      nozzle.position.copy(this.pump.rack)
      nozzle.quaternion.copy(this.pump.frame)
      return
    }
    if (this.state === 'fill') nozzle.position.copy(this.hand.at)
    else {
      const arm = this.w.ragdoll.limbs[`fore${this.hand.side}`].body
      nozzle.position.set(0, -HAND_DROP, 0).applyQuaternion(arm.rotation()).add(arm.translation())
    }
    nozzle.quaternion.copy(this.orientation)
    this.tricks.draw(this.pump)
  }
}
