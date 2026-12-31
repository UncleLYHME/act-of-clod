import type { Rng } from '../core/math.ts'
import { LANE } from '../world/city/avenues.ts'
import { offset, type Lane } from '../world/city/lanes.ts'
import { Road } from './roads.ts'

const point = (e: Lane, d: number) => [e.from.x + e.dx * d + e.dz * offset(e),
  e.from.z + e.dz * d - e.dx * offset(e)] as const

/** An outgoing lane is the next driver's approach. The overlap keeps
 * the tyres and indicator moving continuously as the road changes. */
export const OVERLAP = 3
export function bend(into: Lane, out: Lane) {
  const a = point(into, into.length / 2)
  const b = point(out, out.length / 2 + OVERLAP)
  const side = into.dz * out.dx - into.dx * out.dz
  if (!side) return new Road([a, b])
  const corner = [into.to.x + into.dz * offset(into) + out.dz * offset(out),
    into.to.z - into.dx * offset(into) - out.dx * offset(out)] as const
  return new Road([a, corner, b], side > 0 ? 2.68 : 6.4)
}

/** Prefer the main street, with frequent turns and no mid-block U turns. */
export function onward(incoming: Lane, rng: Rng): Lane {
  const choices = incoming.to.exits.filter(out => out.to !== incoming.from)
  const ahead = choices.find(out => out.dx === incoming.dx && out.dz === incoming.dz)
  if (ahead && rng.chance(incoming.half === LANE ? .38 : .64)) return ahead
  return choices[rng.int(0, choices.length - 1)]!
}
