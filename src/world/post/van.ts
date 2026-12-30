import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { MOTORS } from '../cars/motors.ts'
import { carPart, distance } from '../cars/views.ts'
import { letter } from '../plates.ts'
import { vanSpec } from '../vehicles.ts'

export const DEPOT = { x: 89.96, z: -91.61 }
export const POST = 0xba2825, GOLD = 0xf4b02c, PAPER = 0xffefc8, NAVY = 0x1d3144
export const MAIL_SLOT = [0, 1.478, -.751] as const

/** Crossed folds, a brass seal and a trail of three speed lines. */
export function wing(b: Batch, x: number, y: number, z: number, k: number): void {
  b.box(.412 * k, .252 * k, .012, x, y, z, PAPER, LOOK.paint, .007)
  for (const e of [-1, 1]) {
    b.box(.248 * k, .022 * k, .01, x + .097 * k * e, y + .036 * k, z + .008, POST, LOOK.paint, 0, { rz: e * .644 })
  }
  for (let i = -1; i <= 1; i++) {
    const w = (.177 + .042 * i) * k
    b.box(w, .032 * k, .013, x - .244 * k - w / 2, y + i * k * .08, z, GOLD, LOOK.paint, .004)
  }
  b.cyl(.03 * k, .03 * k, .017, x, y - .029 * k, z + .012, GOLD, LOOK.metal, 10, { rx: Math.PI / 2 })
}

function paint(b: Batch): void {
  for (const side of [-1, 1]) b.at(.992 * side, .95, -.53, side * Math.PI / 2, () => {
    wing(b, -.434, 0, 0, 1.052)
    Array.from('POST').forEach((ch, i) => b.put(letter(ch), PAPER, LOOK.paint,
      -.042 + .222 * i, 0, .012, { s: .0198 }))
  })
  // A letter chute inset into the load bay. The lip is high enough
  // to see the last envelope disappear from the chase camera.
  b.at(...MAIL_SLOT, 0, () => {
    b.box(1.118, .104, .632, 0, -.049, 0, POST, LOOK.gloss, .045)
      .box(1.02, .031, .536, 0, 0, 0, GOLD, LOOK.paint, .015)
      .box(.941, .026, .45, 0, .013, 0, NAVY, LOOK.rubber, .012)
    if (!distance(b)) for (const e of [-1, 1]) {
      b.box(1.03, .043, .037, 0, .014, e * .243, GOLD, LOOK.metal, .011)
    }
  })
}

export function postalVan() {
  const van = vanSpec([DEPOT.x, 0, DEPOT.z], .279 - Math.PI,
    { name: 'Air Mail van', color: POST, band: GOLD, motor: MOTORS.postal, value: 1680, paint })
  for (const c of van.axles!.covers) if (c.kind === 'cargo') {
    const side = Math.sign(c.handle.x)
    c.leaf.add(carPart('post-wing:' + side, b => {
      b.at(side * .411, .94, -1.964, Math.PI, () => wing(b, .072, .019, 0, .773))
    }))
  }
  van.axles!.roof = 1.51
  return van
}
