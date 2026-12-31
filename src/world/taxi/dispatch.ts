import type { Rng } from '../../core/math.ts'
import { PICKUPS, RANKS, type Rank } from './ranks.ts'

/** The morning queue starts with the short run to the ferry. Send the
 * next rider across the river. Swap neighbouring bookings each outing,
 * leaving a passenger at every destination without double-booking the
 * same bit of pavement for two arrivals. Any pickup can go first. */
export function bookings(rng: Rng) {
  const across = PICKUPS.slice(RANKS.length)
  for (let i = 1; i < across.length; i += 2) {
    if (rng.chance(.5)) [across[i - 1], across[i]] = [across[i]!, across[i - 1]!]
  }
  const route = [...RANKS.slice(0, 2), ...across, ...RANKS.slice(2)]
  return new Map(route.map((rank, i) => [rank, route[(i + 1) % route.length]!]))
}

/** Getting into a cab on the other side of town should offer local work.
 * Returns PICKUPS.length when everyone has had a ride. */
export function nearest(at: { x: number; z: number }, paid: Set<Rank>) {
  let index = PICKUPS.length, best = Infinity
  for (const [i, rank] of PICKUPS.entries()) {
    if (paid.has(rank)) continue
    const distance = Math.hypot(at.x - rank.x, at.z - rank.z)
    if (distance < best) { index = i; best = distance }
  }
  return index
}
