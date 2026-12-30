import * as THREE from 'three'
import { STRIKE, type Instep } from '../actor/gait.ts'
import { wrap } from '../core/math.ts'
import type { Pump } from '../world/fuel/pump.ts'
import type { Patch } from '../world/fuel/spill.ts'
import type { FlingWorld } from './fling.ts'
import type { Wish } from './walker.ts'

const spout = new THREE.Vector3(), end = new THREE.Vector3()

/** Tap the trigger to pour. The same short instep swing as the
 * football trick scrapes a spark off the paving, even after hang-up. */
export class FuelTricks {
  private readonly w: FlingWorld
  private readonly landing = new THREE.Vector3()
  private spot?: Patch
  private boot?: Instep
  private yaw = 0
  private aimed = false
  private streaming = false
  pouring = false
  tilt = 0

  constructor(w: FlingWorld) { this.w = w }

  get striking(): boolean { return !!this.boot }
  get canLight(): boolean { return !!this.spot && !this.boot && !this.pouring }

  stop(): void {
    if (this.streaming) this.w.town.station.trail.jet()
    this.streaming = this.pouring = this.aimed = false
    this.boot = this.spot = undefined
    this.tilt = 0
  }

  aim(available: boolean, holding: boolean, heading: number): void {
    if (this.boot) return
    const { town, walker } = this.w
    this.spot = available && !this.pouring && walker.grounded ? town.station.trail.near(walker.pos) : undefined
    // Leave a normal kick available when facing a person empty-handed.
    if (this.spot && !holding && town.life.company(walker.pos, Math.PI - heading).kick) this.spot = undefined
  }

  strike(): void {
    if (!this.spot) return
    const { pos, yaw } = this.w.walker
    const x = this.spot.at.x - pos.x, z = this.spot.at.z - pos.z
    const distance = Math.hypot(x, z)
    this.yaw = distance > .19 ? Math.atan2(x, z) : yaw
    this.aimed = false
    this.boot = { time: 0, left: x * Math.cos(yaw) > z * Math.sin(yaw), height: .115, side: .105, ahead: Math.min(.74, distance) }
  }

  swing(h: number): Wish | undefined {
    const boot = this.boot
    if (!boot) return
    const { walker, town, sound } = this.w
    if (!walker.grounded || walker.recovering) { this.stop(); return }
    if (!this.aimed) this.aimed = Math.abs(wrap(walker.yaw - this.yaw)) < .39
    if (this.aimed) {
      const last = boot.time
      boot.time += h
      if (last < STRIKE && boot.time >= STRIKE) {
        const patch = this.spot
        if (patch && town.station.trail.light(patch, walker.pos)) {
          sound.play('tick', { at: patch.at, k: .76 })
        }
      }
      if (boot.time >= .46) this.boot = this.spot = undefined
    }
    return { x: 0, z: 0, facing: this.yaw, boot, jump: false, run: 0, pose: null }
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
    const { walker, town } = this.w
    end.set(0, .143, -.49).applyQuaternion(frame).add(hand)
    if (!walker.grounded || !town.station.trail.pour(walker.pos, end, h)) {
      this.pouring = false
      return false
    }
    this.landing.copy(end)
    this.streaming = true
    p.dispense(h)
    return true
  }

  draw(p: Pump): void {
    const { trail } = this.w.town.station
    if (!this.streaming || !this.pouring) { trail.jet(); return }
    spout.set(0, .143, -.356).applyQuaternion(p.nozzle.quaternion).add(p.nozzle.position)
    trail.jet(spout, this.landing)
  }
}
