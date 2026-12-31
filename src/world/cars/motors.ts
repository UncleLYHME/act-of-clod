import { clamp } from '../../core/math.ts'

/** Governor and reverse speed in metres per second. Pull and brake
 * are the available accelerations on dry, level tarmac. */
export interface Motor {
  top: number
  reverse: number
  pull: number
  brake: number
  lock: number
  pitch: number
  electric?: boolean
}

export const MOTORS = {
  family: { top: 22, reverse: 7, pull: 10.8, brake: 22, lock: 1, pitch: 1 },
  city: { top: 18.8, reverse: 6, pull: 9.42, brake: 20, lock: 1.1, pitch: 1.17 },
  touring: { top: 23.65, reverse: 6.6, pull: 10.37, brake: 21, lock: .96, pitch: .91 },
  sport: { top: 26.7, reverse: 7.7, pull: 13.17, brake: 24.9, lock: 1.04, pitch: 1.24 },
  laden: { top: 16.7, reverse: 5.2, pull: 7.69, brake: 17.9, lock: .9, pitch: .81 },
  taxi: { top: 24.35, reverse: 7.5, pull: 11.54, brake: 22.4, lock: 1.1, pitch: .92 },
  courtesy: { top: 20.4, reverse: 6.4, pull: 9.9, brake: 20.67, lock: 1.03, pitch: 1.08 },
  stunt: { top: 23.15, reverse: 7.65, pull: 11.35, brake: 23.48, lock: 1.03, pitch: 1.15 },
  panel: { top: 18, reverse: 5.6, pull: 8.6, brake: 19.8, lock: .95, pitch: .82 },
  postal: { top: 17.45, reverse: 5.68, pull: 9.22, brake: 20.1, lock: 1.04, pitch: .86 },
  ices: { top: 14.73, reverse: 4.85, pull: 7.6, brake: 18.8, lock: 1, pitch: .77 },
  broadcast: { top: 15.55, reverse: 4.9, pull: 7.52, brake: 17.6, lock: .9, pitch: .72 },
  float: { top: 12.4, reverse: 4, pull: 7.85, brake: 18.45, lock: 1.075, pitch: 1, electric: true },
} as const satisfies Record<string, Motor>

/** Give each gearbox its own road speeds, with room between shifting
 * up and down. A milk float has one reduction gear, even in reverse. */
export function shift(m: Motor, road: number, gear: number): number {
  if (m.electric || road < 0) return 0
  const v = 22 * road / m.top
  if (gear < 2 && v > 7.8 + gear * 6.7) return gear + 1
  if (gear && v < 5.6 + (gear - 1) * 6.7) return gear - 1
  return gear
}

export function rpm(m: Motor, road: number, gear: number, pedal: number): number {
  if (m.electric) return clamp(Math.abs(road) / m.top)
  const v = road < 0 ? -road / (m.reverse * 1.23) : road * 22 / (m.top * (10 + gear * 7))
  return clamp(v + pedal * .16)
}

/** Take up the throttle smoothly and lose torque towards the top end.
 * The wash belt governs every model and can slow a car already at speed. */
export function power(m: Motor, h: number, speed: number, gas: number, brake: boolean, grip: number,
  belt: boolean, fording: boolean, empty = false): number {
  // Keep the opposing pedal proportional on empty, including on the
  // last drop. A held pedal cannot then drive through zero into reverse.
  const stop = brake || speed * gas < 0
  if (empty && !stop) gas = 0
  const target = brake || empty ? 0 : gas * (belt ? 3.46 : gas < 0 ? m.reverse : m.top) * (fording ? .41 : 1)
  const thrust = m.pull * (.69 + .31 * grip) * (1 - (m.electric ? .51 : .28) * clamp(Math.abs(speed) / m.top))
  const coast = fording ? 6.8 : belt ? 4.1 : m.electric ? 2.76 : 1.6
  // A burst or a downhill run can carry the car above the governor.
  // Cutting engine power should never slow it faster than coasting.
  const overrun = !stop && speed > m.top && !belt && !fording
  const rate = overrun ? coast : coast + ((stop ? 7 + (m.brake - 7) * grip : thrust) - coast) * (brake ? 1 : Math.abs(gas))
  const limit = h * (belt && Math.abs(speed) > 3.46 ? Math.max(13.5, rate) : rate)
  return speed + clamp(target - speed, -limit, limit)
}
