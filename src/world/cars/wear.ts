import { clamp } from '../../core/math.ts'

/** Contacts this close together form a single blow to the car. */
export const SHOCK_WINDOW = .155

/** A car's share of the closing speed. Two similar cars share the change
 * in velocity. For a fixed wall, the whole stop belongs to this one.
 * A glancing contact can only deliver as much as the solver measured. */
export function severity(closing: number, impulse: number, mass: number, other: number, grip = 0): number {
  const share = Number.isFinite(other) ? other / (mass + other) : 1
  // A light fitting costs only the impulse to shear its bolts, then
  // travels with the vehicle. Deep roots bear against the whole road.
  const roots = clamp((grip - 100) / 300)
  const loss = Math.min(closing, closing * share + grip / mass)
  return Math.min(loss + roots * (closing - loss), impulse / mass)
}

export class End {
  /** How much of the crumple zone has folded, and where. */
  crease = 0
  bias = 0
  /** From straight through hanging loose to torn off. */
  bumper = 0

  reset(): void { this.crease = this.bias = this.bumper = 0 }
}

/** Indices run back to front along each sill, as on Axles. */
export class Wear {
  readonly front = new End()
  readonly rear = new End()
  readonly sides = [new End(), new End()] as const
  readonly wheels = [0, 0, 0, 0]
  /** Quite separate from steam or an actual fire. */
  engine = 0
  missing = 0
  pull = 0
  drag = 0
  /** Let the impact turn the car before tyre forces take hold again. */
  recoil = 0
  /** Seconds from ignition of the inflator. Only a refit packs a new bag. */
  airbag = -1
  private age = 10
  private x = 0
  private z = 0
  private last = -1
  private peak = 0
  /** A sharp blow can throw one hand off the rim. Let it find the
   * wheel again over a longer interval than the first recoil. */
  flinch = 0
  private lift = 0
  private start = 0
  private elapsed = 0
  private pitch = 0
  private roll = 0

  get damaged(): boolean { return !!(this.front.crease || this.rear.crease || this.sides[0].crease || this.sides[1].crease || this.drag) }
  get power(): number { return Math.max(.17, (1 - .62 * this.engine) * (1 - .54 * this.drag)) }

  reset(): void {
    this.front.reset()
    this.rear.reset()
    for (const side of this.sides) side.reset()
    this.wheels.fill(0)
    this.age = 10
    this.x = this.z = 0
    this.last = -1
    this.peak = this.recoil = this.engine = this.missing = this.pull = this.drag = 0
    this.lift = this.flinch = 0
    this.airbag = -1
    this.start = this.elapsed = this.pitch = this.roll = 0
  }

  step(h: number): void {
    if (this.airbag >= 0 && this.airbag < 1) this.airbag = Math.min(1, this.airbag + h)
    if (this.age < 10) this.age += h
    if (this.recoil) this.recoil = Math.max(0, this.recoil - h)
    if (this.lift) {
      this.elapsed += h
      const t = clamp(this.elapsed / .14)
      const fall = clamp((this.elapsed - .175) / .29)
      this.flinch = (this.start + (this.lift - this.start) * t * t * (3 - 2 * t)) * (1 - fall * fall * (3 - 2 * fall))
      if (fall === 1) this.lift = 0
    }
  }

  /** A front corner can take a sideways swipe. Only the change of
   * speed along the car counts towards a frontal deployment. */
  deploy(speed: number, z: number, normalZ: number): boolean {
    if (this.airbag >= 0 || z < .51 || Math.abs(normalZ) < .62 || speed * Math.abs(normalZ) < 11.5) return false
    this.airbag = 0
    return true
  }

  /** The belt and cushion take the load before the first forward nod
   * peaks. Pressure falls as the vents open and the driver sits up. */
  get cushion(): number {
    if (this.airbag < 0 || this.airbag >= .353) return 0
    const fill = clamp(this.airbag / .051)
    const vent = clamp((this.airbag - .111) / .242)
    return fill * (2 - fill) * (1 - vent * vent * (3 - 2 * vent))
  }

  /** Brief lurch against the seat, then the smaller rebound. */
  get reaction(): number {
    if (this.age > .61) return 0
    return Math.sin(21 * this.age) * Math.exp(-7.2 * this.age) * clamp((this.peak - 4) / 14)
  }
  private carry(): number {
    return this.age >= .61 ? 0 : Math.cos(21 * this.age) * Math.exp(-7.2 * this.age)
  }
  get nod(): number { return clamp(this.reaction * this.z * .56 + this.pitch * this.carry(), -.36, .36) }
  get lean(): number { return clamp(-this.reaction * this.x * .32 + this.roll * this.carry(), -.21, .21) }
  get impactSide(): number { return this.x > 0 ? 1 : -1 }
  get recovering(): boolean { return this.lift > 0 || this.airbag >= 0 && this.airbag < .46 }
  get startled(): boolean { return this.age < .91 && this.peak > 7 }
  get notice(): string | undefined {
    if (this.age > 3.8) return
    if (this.missing >= 2) return 'Axle down · Pull over'
    if (this.missing) return 'Wheel lost · Reduced speed'
    if (this.engine > .18) return 'Engine damage · Reduced power'
    if (this.front.bumper === 1 || this.rear.bumper === 1) return 'Bumper torn off'
    if (this.drag > .16) return 'Bent wheel · Steering pulls'
  }

  /** x and z are fractions of the body's half-width and half-length.
   * A driver can strike a post, back away, then catch it a second time.
   * Four colliders arriving at once still give just one blow. */
  strike(time: number, speed: number, x: number, z: number): boolean {
    if (speed < 4.1) return false
    const same = time - this.last < SHOCK_WINDOW
    if (same && speed <= this.peak + 1.6) return false
    const v = same ? Math.sqrt(speed ** 2 - this.peak ** 2) : speed
    this.pitch = this.nod
    this.roll = this.lean
    this.x = clamp(x, -1, 1)
    this.z = clamp(z, -1, 1)
    this.age = 0
    this.peak = speed
    const lift = clamp((speed - 11) / 8)
    if (lift > this.flinch) {
      this.lift = lift
      this.start = this.flinch
      this.elapsed = 0
    }
    this.last = time
    this.recoil = Math.max(this.recoil, clamp((v - 5) * .023, 0, .45))
    const side = clamp(Math.abs(x)), end = z > 0 ? this.front : this.rear
    const nose = clamp((Math.abs(z) - .39) / .43)
    const strength = clamp((v - 4) / 16)
    if (nose > 0 && strength > 0) {
      const crush = strength ** 1.46 * nose
      const bias = clamp(x * 1.12, -1, 1)
      end.bias = (end.bias * end.crease + bias * crush) / (end.crease + crush)
      end.crease = clamp(end.crease + crush)
      end.bumper = clamp(end.bumper + Math.max(0, (v - 4.5) / 13) ** 1.43 * nose)
      if (z > 0) this.engine = clamp(this.engine + Math.max(0, (v - 7) / 14) ** 1.5 * nose * (1 - side * .27))
    }
    if (side > .63 && nose < .81 && strength > 0) {
      const flank = this.sides[x < 0 ? 0 : 1]
      const load = strength * (1 - nose)
      flank.bias = (flank.bias * flank.crease + z * load) / (flank.crease + load)
      flank.crease = clamp(flank.crease + load)
    }
    // A broad impact spreads its load across both rails. A narrow one
    // at an arch can shear the studs or bend just that steering arm.
    const lever = clamp((side - .24) / .44) * clamp((Math.abs(z) - .125) / .35)
    const index = (x > 0 ? 2 : 0) + (z > 0 ? 1 : 0)
    const load = Math.max(0, (v - 6) / (nose > .9 ? 13 : 10.6)) ** 1.56 * lever
    if (load > 0) {
      this.wheels[index] = clamp(this.wheels[index]! + load)
      this.missing = this.drag = this.pull = 0
      this.wheels.forEach((bent, i) => {
        if (bent === 1) this.missing++
        this.drag = clamp(this.drag + bent, 0, 1.43)
        this.pull += (i < 2 ? -1 : 1) * bent * (i % 2 ? .088 : .045)
      })
    }
    return true
  }
}
