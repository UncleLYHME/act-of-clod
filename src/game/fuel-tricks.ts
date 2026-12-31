import * as THREE from 'three'
import { CaseSlot } from '../actor/boarding.ts'
import { Lighter } from '../actor/lighter.ts'
import type { Reach } from '../actor/reach.ts'
import { wrap } from '../core/math.ts'
import { RAPIER, WALKABLE } from '../physics/physics.ts'
import type { Pump } from '../world/fuel/pump.ts'
import type { Patch } from '../world/fuel/spill.ts'
import type { FuelTrail } from '../world/fuel/trail.ts'
import type { FlingWorld } from './fling.ts'
import { pocketView } from './gesture-view.ts'
import { forecourt } from './fuel-stop.ts'
import { JOG } from './stride.ts'
import type { Wish } from './walker.ts'

const clearance = new RAPIER.Capsule(.52, .29), upright = new THREE.Quaternion()
const stance = new THREE.Vector3(), step = new THREE.Vector3()
const flicks = ['Pocket lighter', 'Flick', 'Flick · Flick', 'Flick · Flick · Flick']
const spout = new THREE.Vector3(), end = new THREE.Vector3()

/** The handle and the lighter can be in different hands. The case
 * moves behind the belt while the player needs both. */
export class FuelTricks {
  private readonly w: FlingWorld
  private readonly landing = new THREE.Vector3()
  private readonly stow = new CaseSlot()
  private spot?: Patch
  private trail?: FuelTrail
  lighter?: Lighter
  private retry = false
  private yaw = 0
  angle = 0
  private approach = 0
  private streaming = false
  pouring = false
  tilt = 0

  constructor(w: FlingWorld) { this.w = w }

  get striking(): boolean { return !!this.lighter }
  get canLight(): boolean { return !!this.spot && !this.lighter && !this.pouring }

  get slot(): CaseSlot | undefined {
    const hand = this.lighter?.hand
    if (hand?.other && hand.weight && this.w.doll.carrying) {
      this.stow.back(hand.weight, hand.side === 'L')
      return this.stow
    }
  }

  get hint(): string | undefined {
    const l = this.lighter
    if (l) {
      if (l.caught) return 'Mind your shoes!'
      if (!l.catches && l.clicks === 4) return 'No luck · Try again'
      return flicks[l.clicks]
    }
    if (this.retry && this.canLight) return 'No flame · Try again'
  }

  stop(): void {
    if (this.streaming) this.trail?.jet()
    this.streaming = this.pouring = this.retry = false
    this.putAway()
    this.tilt = 0
  }

  private putAway(): void {
    if (this.lighter && this.trail) this.trail.fuel.target = undefined
    this.lighter = this.spot = undefined
  }

  aim(available: boolean, holding: boolean, heading: number): void {
    if (this.lighter) return
    const { town, walker } = this.w
    if (!this.pouring) this.trail = available && walker.grounded ? forecourt(this.w)?.trail : undefined
    this.spot = this.pouring ? undefined : this.trail?.near(walker.pos)
    if (this.spot && !holding && town.life.company(walker.pos, Math.PI - heading).kick) this.spot = undefined
    if (!this.spot) this.retry = false
  }

  strike(nozzle?: Reach, leash?: { from: THREE.Vector3; length: number }, roll = Math.random()): void {
    if (!this.spot || !this.trail) return
    const { pos, yaw } = this.w.walker
    const x = this.spot.at.x - pos.x, z = this.spot.at.z - pos.z
    this.trail.fuel.target = this.spot
    const l = this.lighter = new Lighter(roll, this.retry)
    l.hand.side = (nozzle ? nozzle.side === 'L' : this.w.doll.carryingLeft) ? 'R' : 'L'
    l.hand.other = nozzle
    const initial = Math.hypot(x, z) > .14 ? Math.atan2(x, z) : yaw
    let angle = initial
    // Allow a step to either side if a car or a taut hose prevents
    // backing up from a puddle immediately underfoot.
    for (const arc of [0, .65, -.65, 1.23, -1.23, 1.8, -1.8, 2.47, -2.47, Math.PI]) {
      const a = initial + arc
      stance.set(this.spot.at.x - .597 * Math.sin(a), pos.y, this.spot.at.z - .597 * Math.cos(a))
      step.subVectors(stance, pos)
      if (step.lengthSq() > .83 ** 2 || leash && stance.distanceToSquared(leash.from) > leash.length ** 2) continue
      if (!this.w.physics.world.castShape(pos, upright, step, clearance, 0, 1, false,
        RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE)) {
        angle = a
        break
      }
    }
    this.yaw = angle + (l.hand.side === 'L' ? -.45 : .45)
    this.angle = pocketView(this.w.physics, this.spot.at, angle, this.yaw, this.w.rig.yaw, l.hand.side === 'R')
    this.approach = 0
  }

  swing(h: number): Wish | undefined {
    const l = this.lighter, patch = this.spot
    if (!l || !patch) return
    const { walker, sound, particles } = this.w
    if (!walker.grounded || walker.recovering) { this.stop(); return }
    const still = { x: 0, z: 0, facing: this.yaw, jump: false, run: 0, pose: null }
    if (!l.time) {
      // Put the marked spot beside the knee. Use the normal collision
      // sweep, including the end of the hose, for this short shuffle.
      const angle = this.yaw + (l.hand.side === 'L' ? .45 : -.45)
      const dx = patch.at.x - .597 * Math.sin(angle) - walker.pos.x
      const dz = patch.at.z - .597 * Math.cos(angle) - walker.pos.z
      const miss = Math.hypot(dx, dz)
      this.approach += h
      if (this.approach < .55 && (miss > .055 || Math.abs(wrap(walker.yaw - this.yaw)) > .16)) {
        const k = Math.min(12, 1.96 / Math.max(.01, miss)) / JOG
        return { ...still, x: dx * k, z: dz * k }
      }
      if (miss > .31) {
        this.w.say('Make room beside the trail')
        this.putAway()
        return still
      }
    }
    const cue = l.step(h)
    l.pose(walker.pos, walker.yaw, patch.at)
    if (cue === 'flick') {
      sound.play('tick', { at: l.tip, k: .91 })
      particles.burst('star', l.tip, { n: 5, speed: .9, size: .036, life: .14, color: [0xffe181, 0xff9427] })
    } else if (cue === 'touch') {
      this.trail?.light(patch, walker.pos)
    }
    if (l.done) {
      this.retry = !l.catches
      this.putAway()
    }
    return { ...still, squat: l.squat }
  }

  toggle(): void {
    this.pouring = !this.pouring
    this.w.sound.play('tick', { at: this.w.walker.pos, k: .63 })
  }

  tip(h: number): void {
    this.tilt = THREE.MathUtils.clamp(this.tilt + h * (this.pouring ? 6 : -6), 0, 1)
  }

  /** Substep positions determine the trail. Rendering alone uses the
   * solved wrist, so a slower display leaves exactly the same stroke. */
  pour(p: Pump, hand: THREE.Vector3, frame: THREE.Quaternion, h: number): boolean {
    this.streaming = false
    if (!this.pouring || this.tilt < .79) return true
    const { walker } = this.w
    this.trail = p.trail
    end.set(0, .143, -.49).applyQuaternion(frame).add(hand)
    if (!walker.grounded || !p.trail.pour(walker.pos, end, h)) {
      this.pouring = false
      return false
    }
    this.landing.copy(end)
    this.streaming = true
    p.dispense(h)
    return true
  }

  draw(p: Pump): void {
    const { trail } = p
    if (!this.streaming || !this.pouring) { trail.jet(); return }
    spout.set(0, .143, -.356).applyQuaternion(p.nozzle.quaternion).add(p.nozzle.position)
    trail.jet(spout, this.landing)
  }
}
