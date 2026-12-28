import { clamp, damp, TAU } from '../../core/math.ts'
import { WASH } from '../layout.ts'

const { x, z, gate } = WASH
export const SIDE = .93, OVER = -1.58
export const RADIUS = 1.486
export const DRUM = 1.84
export const CROWN = .719
export const IDLE = 3.41

/** The inlet rollers retard the wheels. Steering, braking and reverse
 * remain with the driver. The return bend is beyond the last rail. */
export function onBelt(p: { x: number; y: number; z: number }): boolean {
  return p.y < 1.41 && Math.abs(p.x - x) < 1.99 && Math.abs(p.z - z) < gate + 6.62
}

/** A caster under each tyre guides a rolling wheel onto the rails.
 * Return a steering input so the front tyres and the steering wheel
 * both follow the correction. Leave a broadside approach alone. */
export function guide(at: { x: number; y: number; z: number }, yaw: number, speed: number, turn: number): number {
  // An upward thumb drag for gas often contains a few sideways pixels.
  if (Math.abs(turn) > .08 || at.y > 1.41 || Math.abs(at.x - x) > 1.99 ||
    Math.abs(speed) < .31 || Math.abs(Math.cos(yaw)) < .84) return turn
  // While entering, begin to line up when the nose reaches the first chevron.
  const approach = (z - at.z) * Math.cos(yaw) * speed > 0
  if (Math.abs(at.z - z) > gate + (approach ? 9.16 : 6.62)) return turn
  const dir = Math.sign(speed), face = Math.sign(Math.cos(yaw))
  const aiming = (at.x - x) / 3.14 + dir * Math.sin(yaw)
  return clamp(-2.57 * face * aiming, -.94, .94)
}

/** Marks disappear in the water over the guide rails. */
export function onRails(p: { x: number; z: number }): boolean {
  return Math.abs(p.x - x) < 2.29 && Math.abs(p.z - z) < 8.74
}

export interface Visitor {
  /** Distinguish the person on foot from each of the cars. */
  id: number
  x: number
  y: number
  z: number
  width: number
  half: number
  top: number
}

/** The first photocell starts the pumps, the second checks that the
 * vehicle reached the brushes, and the last sounds the exit chime.
 * Local Z runs in either direction. Walkers fit through too. */
export class Cycle {
  power = 0
  angle = 0
  height = IDLE
  extra = 0
  spray = 0
  air = 0
  private hold = 0
  private who: number | undefined
  private from = 0
  private scrubbed = false
  private last = 0

  reset(): void {
    this.power = this.angle = this.extra = this.hold = this.spray = this.air = 0
    this.height = IDLE
    this.cancel()
  }

  private cancel(): void {
    this.who = undefined
    this.from = this.last = 0
    this.scrubbed = false
  }

  boost(): boolean {
    if (this.extra > 0) return false
    this.extra = 11
    return true
  }

  /** Return true exactly once per complete crossing. Stopping within
   * the beam, taking a shortcut or getting out cannot count twice. */
  private scan(v: Visitor | null): boolean {
    if (!v || Math.abs(v.x) > 1.94 || v.y > 1.74 || Math.abs(v.z) > gate + 3) {
      this.cancel()
      return false
    }
    if (v.id !== this.who || Math.abs(this.last - v.z) > 1.6) this.cancel()
    this.who = v.id
    this.last = v.z
    const end = v.z < 0 ? -1 : 1
    if (Math.abs(v.z) < .84) this.scrubbed = this.from !== 0
    if (Math.abs(v.z) < gate) return false
    const done = this.scrubbed && this.from === -end
    this.from = end
    this.scrubbed = false
    return done
  }

  step(v: Visitor | null, dt: number, obstacle: Visitor | null = v): boolean {
    this.extra = Math.max(0, this.extra - dt)
    const inside = v && Math.abs(v.x) < 2.22 && v.y < 2.52
    this.hold = inside && Math.abs(v.z) < gate + 2.96 ? 2.06 : Math.max(0, this.hold - dt)
    const start = this.hold > 0 || this.extra > 0
    this.power = clamp(this.power + (start ? 2.08 : -.83) * dt)
    this.angle = (this.angle + this.power * 5.93 * dt) % TAU
    this.spray = clamp(this.spray + (start ? 4.8 : -2.54) * dt)
    this.air = clamp(this.air + (this.extra ? 1.84 : -.66) * dt)
    // The upper brush rides a spring-loaded lift. Give a tall van
    // room before it reaches the axle. It follows the roof on exit.
    // Keep the spindle clear of a parked roof even after shutdown.
    const gap = obstacle ? Math.max(0, Math.abs(obstacle.z - OVER) - obstacle.half) : Infinity
    const goal = obstacle && Math.abs(obstacle.x) < 2.22 ? Math.min(IDLE, obstacle.top + CROWN - .129 + .89 * gap) : IDLE
    this.height = damp(this.height, goal, goal > this.height ? 14 : 8, dt)
    return this.scan(v)
  }
}
