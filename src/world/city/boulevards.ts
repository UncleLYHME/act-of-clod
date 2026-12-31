import { makeRng } from '../../core/math.ts'
import { depots } from '../fuel/locations.ts'
import { workshops } from '../garage/locations.ts'
import { AVENUE, kerb, STREETS, WALK, type Street } from './avenues.ts'
import { gap, lots, point, type Footprint, type Point } from './blocks.ts'
import { shafts } from '../transit/lines.ts'
import { pullIns } from './calls.ts'
import { trail } from './paths.ts'
import { venues } from './venues.ts'

// Stable points on street centre lines. Save files identify a parked
// car by its home coordinates. A new shop must never move a tuned car.
// Last column gives the direction to face the kerb in quarter turns.
const parking = [
  [264, -76, 1], [360, -32, 1], [232, 172, -1], [424, 126, -1],
  [376, -184, 0], [504, -48, 0], [600, 45, 2], [680, -60, 1],
  [776, -148, 0], [920, -114, 0], [776, 14, 2], [1000, -16, -1],
  [608, 204, 2], [848, 236, 2], [992, 140, 0], [680, -260, -1],
] as const

export interface Layby extends Footprint { ry: number }
export const laybys: Layby[] = parking.map(([x, z, quarter]) => {
  const ry = quarter * Math.PI / 2, cos = Math.round(Math.cos(ry)), sin = Math.round(Math.sin(ry))
  const strip = -kerb(x, z) + WALK + 2.4
  return { x: x - strip * sin, z: z - strip * cos, ry, cos, sin, w: 12.6, d: 4.8 }
})

/** Keep the through strip on the house side clear. Also leave the
 * kerb free at doors, dropped crossings, driveways and traffic lights. */
export interface Post extends Point {
  ry: number
  lamp: number
  bin?: Point
}
const gates = [...lots, ...venues].map(l => {
  // Civic buildings face the kerb across a forecourt of their own.
  const door = point(l, 0, l.d / 2)
  const edge = 'path' in l ? l.path + WALK : l.d / 2 + kerb(door.x, door.z)
  return { ...point(l, 0, edge - .5), half: l.use === 'shed' ? 3.05 : 1.32 }
})

export function streetLights() {
  const r = makeRng(8148)
  const plan: Post[] = []
  const drives = [...depots, ...workshops]
  const available = (x: number, z: number, s: Street) => {
    if (x < 231 || kerb(x, z, s) < 4.08 || Math.abs(x - 904) < 2.18 && z > -86 && z < -39) return false
    if (drives.some(p => Math.abs(x - p.x) < 4.53 && Math.abs(z - p.z) < (p.drive ?? 18) + 1)) return false
    if (pullIns.some(p => gap(p, x, z) < .6)) return false
    if (shafts.some(p => gap(p, x, z) < 2.72)) return false
    if (laybys.some(p => gap(p, x, z) < 2.84)) return false
    if (trail.some(p => gap(p, x, z) < .52)) return false
    for (const g of gates) if (Math.abs(x - g.x) < g.half && Math.abs(z - g.z) < g.half) return false
    return true
  }
  for (const s of STREETS) {
    const { x, z, dx, dz, length, half } = s
    if (x < 199 || length < 21 || s.name === 'Rose Circle') continue
    const n = Math.max(1, Math.round(length / (half === AVENUE ? 21 : 32)))
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, d = side * (half + .504)
      const along = (i + .5) / n * length
      for (const extra of [0, -4, 4, -8, 8]) {
        const t = along + extra
        const u = x + dx * t - dz * d, v = z + dz * t + dx * d
        if (t < 6 || t > length - 6 || !available(u, v, s)) continue
        if (plan.some(p => (p.x - u) ** 2 + (p.z - v) ** 2 < 9 ** 2)) continue
        const lamp = u < 392 && (v < -148 || v > 108) ? 2 : u > 549 && half !== AVENUE ? 0 : 1
        const post: Post = { x: u, z: v, ry: Math.atan2(-dz * side, dx * side), lamp }
        const bx = u + dx * 1.17, bz = v + dz * 1.17
        if (r.chance(lamp === 0 ? .106 : .359) && available(bx, bz, s)) post.bin = { x: bx, z: bz }
        plan.push(post)
        break
      }
    }
  }
  return plan
}
