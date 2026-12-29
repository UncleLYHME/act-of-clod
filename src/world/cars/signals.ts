import type { Mesh } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { carPart } from './views.ts'

// Centre of the lit glass, shared by the moulded lens, the bulb and
// its reflection. The side is applied before the panel is deformed.
const ROUND = { x: .795, y: .167, z: 2.055 }
const VAN = { x: .733, y: .104, z: 1.994 }
const CAR = { x: .637, y: -.116, z: 1.794 }
const VAN_REAR = { x: .837, y: .037, z: -1.981 }
const CAR_REAR = { x: .672, y: .009, z: -1.801 }

export function indicator(front: boolean, van: boolean, round: boolean) {
  if (!front) return van ? VAN_REAR : CAR_REAR
  return round ? ROUND : van ? VAN : CAR
}

export function flasher(b: Batch, side: number, front: boolean, van: boolean, round: boolean, lit: boolean): void {
  const { x, y, z } = indicator(front, van, round)
  const colour = lit ? 0xffa41e : 0xe26c14, look = lit ? LOOK.lamp : LOOK.gloss
  if (front && round) {
    b.cyl(.049, .049, .022, side * x, y, lit ? z : z - .019, colour, look, 14, { rx: Math.PI / 2 })
  } else if (front) {
    b.box(.146, .042, lit ? .018 : .041, side * x, y, lit ? z + .004 : z - .014, colour, look, .008)
  } else {
    b.box(.108, .044, lit ? .021 : .05, side * x, y, lit ? z : z + .032, colour, look, .009)
  }
}

export function reversing(b: Batch, side: number, van: boolean, lit: boolean): void {
  const { x, y, z } = indicator(false, van, false)
  b.box(.076, .044, lit ? .021 : .05, side * (x - .1), y, lit ? z : z + .032,
    lit ? 0xfffbdf : 0xbbc2c1, lit ? LOOK.lamp : LOOK.gloss, .009)
}

const INTERVAL = .64
type Side = -1 | 0 | 1

/** A single relay drives the amber bulbs, dial arrows and wet reflections.
 * Positive local X is the driver's left. 2 means both sides together. */
export class Signals {
  readonly bulbs: readonly [Mesh, Mesh]
  lit: Side | 2 = 0
  private alarm = 0
  private emergency = 0
  private planned: Side = 0
  private demand: Side = 0
  private held = 0
  private turn: Side = 0
  private elapsed = 0

  constructor(truck: boolean, round: boolean) {
    const bulb = (side: number) => {
      const mesh = carPart(`indicators:${truck}:${round}:${side}`, b => {
        flasher(b, side, true, truck, round, true)
        flasher(b, side, false, truck, round, true)
      })
      mesh.castShadow = mesh.visible = false
      return mesh
    }
    this.bulbs = [bulb(-1), bulb(1)]
  }

  get both(): boolean { return this.lit === 2 }
  bulb(side: number): Mesh { return this.bulbs[side < 0 ? 0 : 1] }

  /** Traffic renews its intent every physics step. A driver who has
   * left the road or started reversing can't leave the signal running. */
  approach(side: Side): void { this.planned = side }

  /** Ignore small lane corrections, wash guides and brief taps. */
  steer(input: number): void {
    const side = input > .5 ? 1 : input < -.5 ? -1 : 0
    if (this.demand !== side) {
      this.demand = side
      this.held = 0
    }
  }

  warn(): boolean {
    if (this.alarm > 0) return false
    this.alarm = 1.26
    return true
  }

  /** Ten flashes. Further blows extend the warning without speeding it up. */
  distress(): void { this.emergency = 10 * INTERVAL + this.emergency % INTERVAL }

  reset(): void {
    this.planned = this.demand = this.turn = this.lit = 0
    this.alarm = this.emergency = this.elapsed = this.held = 0
    for (const light of this.bulbs) light.visible = false
  }

  /** Returns true on an actual contact change. During the dark half
   * of a hazard pulse a turn request must not light the other bulb. */
  step(h: number, occupied: boolean, calm: boolean): boolean {
    let next: Side | 2 = 0
    this.alarm = occupied ? 0 : Math.max(0, this.alarm - h)
    this.emergency = Math.max(0, this.emergency - h)
    if (this.alarm || this.emergency) {
      this.turn = 0
      this.held = 0
      if (calm || (this.emergency ? this.emergency % INTERVAL > INTERVAL / 2 : this.alarm % .42 > .218)) next = 2
    } else {
      let side = this.planned
      if (occupied) {
        this.held += h
        // Allow the steering rack to return before cancelling. Changing
        // direction immediately releases the previous contact.
        side = this.demand
        if (this.held < .22 && side !== this.turn) side = side ? 0 : this.turn
      }
      if (this.turn !== side) {
        this.turn = side
        this.elapsed = 0
      }
      if (side) {
        if (calm || this.elapsed < INTERVAL / 2) next = side
        this.elapsed = (this.elapsed + h) % INTERVAL
      }
    }
    this.planned = 0
    if (next === this.lit) return false
    this.lit = next
    this.bulbs[0].visible = next === -1 || next === 2
    this.bulbs[1].visible = next === 1 || next === 2
    return true
  }
}
