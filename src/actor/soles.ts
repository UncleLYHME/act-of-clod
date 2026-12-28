import * as THREE from 'three'
import { clamp, damp, lerp } from '../core/math.ts'
import type { Foot } from './grade.ts'
import { windUp, type Step } from './gait.ts'
import type { RigidBody } from '@dimforge/rapier3d-compat'

export const ROLLER = .044, DECK = .012 + 2 * ROLLER
export const FREE = .222, LOADED = .116, STOP = .093

export interface Sole {
  height: number
  pressure: number
  swing: number
  wheel?: { at: THREE.Vector3; yaw: number }
  floor?: RigidBody
  kick?: number
}

const up = new THREE.Vector3(), q = new THREE.Quaternion()
const sole = (): Sole => ({ height: 0, pressure: 0, swing: 0 })

/** The leg solver and the moving parts under the shoe share the
 * distance from the ordinary sole to the road, in metres. */
export class Soles {
  readonly kind: string
  readonly pair: [Sole, Sole] = [sole(), sole()]
  glide = 0

  get sole() {
    return this.kind === 'springs' ? LOADED : this.kind === 'skates' ? DECK : this.kind === 'slippers' ? .021 : .004
  }

  /** On the running board or in the cab the hardware is under load. */
  settle() {
    this.glide = 0
    for (const sole of this.pair) {
      sole.floor = sole.wheel = undefined
      sole.kick = 0
      sole.height = this.sole
      sole.pressure = sole.swing = 0
    }
  }

  constructor(kind: string) { this.kind = kind }

  /** Longer pushes on open ground. Step normally over a threshold
   * and up a flight, and put a foot down when braking. */
  push(dt: number, pace: number, straight: number, free: boolean, floor?: RigidBody) {
    if (this.kind !== 'skates') return
    this.pair[0].floor = this.pair[1].floor = floor
    const target = free ? clamp((pace - .18) * 1.72) * clamp((straight - .64) * 3) : 0
    this.glide = damp(this.glide, target, target > this.glide ? 8 : 26, dt)
  }

  roll(foot: Foot, phase: number) {
    const k = this.glide
    if (!k) return
    // Keep the pushing skate down until the other one takes over.
    const lift = Math.max(0, Math.cos(phase)) ** 2
    foot.forward *= 1 - .726 * k
    foot.pitch = lerp(foot.pitch, .104 * lift, k)
    foot.lift = lerp(foot.lift, .052 * lift, k)
    foot.out = k * (.081 - .079 * Math.sin(phase))
    foot.flat = k
  }

  /** Level both trucks under a sideways push. */
  level(ankle: THREE.Quaternion, shin: THREE.Quaternion) {
    if (this.glide < .001) return
    up.set(0, 1, 0).applyQuaternion(q.copy(shin).multiply(ankle).invert())
    const roll = -Math.atan2(up.x, Math.max(.34, up.y))
    ankle.multiply(q.setFromAxisAngle(up.set(0, 0, 1), roll * this.glide))
  }

  fit(foot: Foot, index: 0 | 1, s: Step) {
    const a = this.pair[index], u = foot.swing ?? 0
    const carry = Math.max(0, (index ? -1 : 1) * Math.cos(s.phase)) ** 2
    const off = Math.max(s.air, lerp(Math.sin(Math.PI * u) * clamp(s.pace * 2), carry, this.glide))
    const k = s.boot ? windUp(s.boot.time) : 0
    a.kick = s.boot?.left === !index ? k : 0
    a.swing = off * (1 - k) + a.kick
    a.pressure = s.rise !== null ? 0 : clamp(1 - a.swing * 2.7 + s.squat) * (1 - clamp(a.kick * 30))
    if (this.kind === 'springs') {
      const rest = LOADED - (LOADED - STOP) * clamp(s.squat * 2.3)
      a.height = lerp(rest + (FREE - rest) * off, LOADED, k)
    } else {
      a.height = this.sole
    }
    // The hardware sits below the ankle in shoe space. Allow for
    // its normal thickness on a ramp, as with the leather sole.
    foot.lift += a.height / Math.max(.76, Math.cos(foot.pitch))
  }
}
