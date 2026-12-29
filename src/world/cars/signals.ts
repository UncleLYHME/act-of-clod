import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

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
