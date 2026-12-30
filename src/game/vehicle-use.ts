import type { Controls, Device, UseKey } from '../core/input.ts'
import type { Thing } from '../physics/thing.ts'

const HOLD = .36, AGAIN = 2
type Intent = Pick<Controls, 'elapsed' | 'device' | 'use' | 'useHeld' | 'useCancelled' | 'tow' | 'flop' | 'smack' | 'wave' | 'kick' | 'lift' | 'tantrum'>

type Request = {
  car: Thing
  appearance: number
  seat: number
  leaving: boolean
  key: UseKey
  device: Device
  age: number
  holding: boolean
}

/** Either keep hold of the handle or give the same handle a second tap.
 * Use wall time, even if the simulation is slowing down for an impact. */
export class VehicleUse {
  pending?: Request

  clear(): void {
    this.pending = undefined
  }

  accept(car: Thing | null, leaving: boolean, c: Intent, seat = 0): boolean {
    if (!car || c.useCancelled || c.tow || !leaving && (c.flop || c.smack || c.wave || c.kick || c.lift || c.tantrum)) {
      this.clear()
      return false
    }
    const p = this.pending
    if (p && p.car === car && p.seat === seat && p.appearance === car.appearance && p.leaving === leaving && p.device === c.device && (p.age += c.elapsed) < AGAIN) {
      p.holding &&= p.key === c.useHeld
      if (c.use === p.key || p.holding && p.age >= HOLD) {
        this.clear()
        return true
      }
      if (!c.use) return false
    }
    this.pending = c.use ? { car, seat, appearance: car.appearance, leaving, key: c.use, device: c.device, age: 0, holding: c.useHeld === c.use } : undefined
    return false
  }

  /** Fill as they hold. After release, show how long a second tap will count. */
  get progress(): number {
    const p = this.pending
    return !p ? 0 : p.holding ? p.age / HOLD : 1 - p.age / AGAIN
  }
}
