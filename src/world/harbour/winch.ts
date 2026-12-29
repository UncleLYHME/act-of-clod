import { clamp } from '../../core/math.ts'
import { TIDE } from './chart.ts'

export const BERTH = { land: 48.92, water: 35.58, z: -174.83, blocks: .816, high: 4.72, float: TIDE + .361 }
const SIGNAL = .68, ACROSS = SIGNAL + 2.64, DOWN = ACROSS + 4.77, END = DOWN + 2.74

function ease(t: number): number {
  const u = clamp(t)
  return u * u * (3 - 2 * u)
}

/** The carriage rides the rails. The slung load follows behind it
 * and swings past the stop, settling before the keel comes down.
 * Keep the motor clock separate from the motion of the water. */
export class Winch {
  afloat = false
  moving = false
  stopped = false
  carriage = BERTH.land
  x = BERTH.land
  y = BERTH.blocks
  private age = 0
  private sway = 0
  private rate = 0
  private swell = 0
  private dipped = 0

  get lowering(): boolean { return this.moving && this.age >= DOWN }
  get traversing(): boolean { return this.moving && this.age >= ACROSS && !this.lowering }

  reset(): void {
    this.afloat = this.stopped = this.moving = false
    this.x = this.carriage = BERTH.land
    this.y = BERTH.blocks
    this.age = this.rate = this.sway = this.swell = this.dipped = 0
  }

  press(): void {
    if (this.moving) return
    this.age = 0
    this.moving = true
  }

  /** An explosion can tear the boat free. Leave the trolley where it was. */
  halt(): void {
    this.moving = this.stopped = this.afloat = false
    this.rate = this.sway = 0
  }

  step(h: number, blocked: boolean): 'splash' | 'brake' | 'start' | 'arrive' | undefined {
    if (!this.afloat && !this.moving) return
    const pause = this.stopped, before = this.age
    this.stopped = this.lowering && blocked
    this.rate = clamp(this.rate + (this.stopped ? -6 : 3.5) * h)
    if (this.moving) this.age = Math.min(END, before + h * this.rate)
    const t = this.age
    const { land, water, high, blocks, float } = BERTH
    const cross = ease((t - ACROSS) / (DOWN - ACROSS))
    const from = this.afloat ? water : land, to = this.afloat ? land : water
    const offset = this.carriage - this.x
    const old = this.carriage
    this.carriage = from + (to - from) * cross
    // Dampen the speed relative to the moving carriage.
    this.sway += h * (20 * offset - 3.87 * (this.sway - (this.carriage - old) / h))
    this.x += this.sway * h
    const up = ease((t - SIGNAL) / (ACROSS - SIGNAL)), down = ease((t - DOWN) / (END - DOWN))
    const wet = this.afloat ? 1 - up : down
    const dry = this.afloat ? down : 1 - up
    this.swell += h
    this.dipped += h
    const touch = (high - TIDE - .616) / (high - float)
    const dunk = !this.afloat && down >= touch && ease((before - DOWN) / (END - DOWN)) < touch
    if (dunk) this.dipped = 0
    const bob = Math.sin(this.swell * 2.37) * .047 - Math.sin(this.dipped * 9.3) * Math.exp(-2.34 * this.dipped) * .12
    this.y = high + (blocks - high) * dry + (float + bob - high) * wet
    if (this.moving && t >= END) {
      this.moving = this.stopped = false
      this.afloat = !this.afloat
      this.age = this.rate = this.sway = 0
      this.x = to
      return 'arrive'
    }
    if (dunk) return 'splash'
    if (pause !== this.stopped) return this.stopped ? 'brake' : 'start'
    if (before < SIGNAL && t >= SIGNAL) return 'start'
  }
}
