import type { Motor } from '../world/cars/motors.ts'

/** Supply is measured in seconds under load, independent of the frame rate. */
export const BOTTLE = 5
export interface Supply { charge?: number }

export function refillPrice(left: number): number {
  return Math.max(0, Math.ceil((BOTTLE - left) * 25 - 1e-8))
}

export function take(order: Supply, h: number): number {
  const have = order.charge ?? 0
  if (have <= 0 || h <= 0) return 0
  const used = Math.min(have, h)
  order.charge = have - used < 1e-8 ? 0 : have - used
  return used
}

const boosted = new WeakMap<Motor, Motor>()

/** This is a temporary governor and torque curve. Never replace the car's
 * motor, so a burst and an engine tune can be combined in either order. */
export function burst(m: Motor): Motor {
  let fast = boosted.get(m)
  if (!fast) {
    fast = { ...m, top: m.top * 1.3, pull: m.pull * 1.83 }
    boosted.set(m, fast)
  }
  return fast
}
