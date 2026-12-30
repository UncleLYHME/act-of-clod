import type { Motor } from './motors.ts'

/** Litres on this chassis. Distances are scaled to the town, so a
 * hatchback can cross it several times between visits to the pump. */
export class Tank {
  readonly capacity: number
  readonly initial: number
  private readonly thirst: number
  litres: number

  constructor(motor: Motor, truck: boolean, x: number, z: number) {
    this.capacity = truck ? 58 : 42
    this.thirst = truck ? 1.57 : motor.pull > 12 ? 1.26 : motor.pull < 10 ? .86 : 1
    // A different starting level for each parking spot without rolling
    // the town's dice again or changing anyone's traffic route.
    this.initial = Math.round((.54 + .04 * (Math.abs(Math.round(3 * x + 7 * z)) % 9)) * this.capacity)
    this.litres = this.initial
  }

  get empty(): boolean { return this.litres <= 0 }
  get low(): boolean { return this.percent <= 20 }
  get full(): boolean { return this.litres >= this.capacity }
  /** The gauge rounds normally at the top, but 0 always means no power.
   * An active pump still runs to the exact capacity before cutting off. */
  get percent(): number {
    return this.empty ? 0 : Math.max(1, Math.min(100, Math.round(100 * this.litres / this.capacity)))
  }

  get canTopUp(): boolean { return this.percent < 100 }

  /** Keep a small idle load. Reversing costs fuel too, but braking,
   * coasting or sliding sideways doesn't count as open throttle. */
  burn(h: number, speed: number, pedal: number): void {
    if (this.empty) return
    const effort = speed * pedal < 0 ? 0 : Math.abs(pedal)
    const rate = .012 + .064 * effort + Math.abs(speed) * (.003 + .006 * effort)
    this.litres = Math.max(0, this.litres - h * rate * this.thirst)
  }

  /** Meter only what actually fits. A full tank trips the cut-off. */
  fill(litres: number): number {
    const before = this.litres
    this.litres = Math.min(this.capacity, before + Math.max(0, litres))
    return this.litres - before
  }
}
