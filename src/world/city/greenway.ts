import { makeRng } from '../../core/math.ts'
import { depots } from '../fuel/locations.ts'
import { workshops } from '../garage/locations.ts'
import { BRIDGES, kerb, WALK } from './avenues.ts'
import { gap, lots, sites, yard, type Footprint, type Point } from './blocks.ts'
import { trail } from './paths.ts'
import { shafts } from '../transit/lines.ts'
import { aprons } from './calls.ts'
import { laybys } from './boulevards.ts'
import { cityLimit, reach } from './extent.ts'
import { fromPath, highlands, terrain } from './terrain.ts'
import type { Kind } from './groves.ts'

/** Each facing is in quarter turns. Names are ordered left to right
 * when you arrive at the board, reversed when you walk back. */
export const markers = [
  [809, -327.1, 0, 'North quay', 'East woods'],
  [1101, -114, -1, 'Flanders', 'Taylor'],
  [1102, -105.52, -1, 'Clod Peak', '56 m summit'],
  [1101, 45, -1, 'Ankeny', 'Division'],
  [712, 299.2, 2, 'East woods', 'Port Excess'],
  [201.64, -215, -1, 'Forest walk', 'Burnside'],
  [201.64, -86, -1, 'Burnside', 'Water taxi'],
  [201.64, -34, -1, 'Water taxi', 'Morrison'],
  [201.64, 62, -1, 'Morrison', 'Hawthorne'],
  [201.64, 230, -1, 'Port Excess', 'Forest walk'],
  [132.61, -120, 1, 'Water taxi', 'Burnside'],
  [132.61, -40, 1, 'Morrison', 'Water taxi'],
  [132.61, 54, 1, 'Hawthorne', 'Morrison'],
] as const

export const restStops = [
  [273, -326.81, 0], [428, -326.81, 0], [573, -326.81, 0], [729, -329.81, 0],
  [888, -326.81, 0], [1016, -326.81, 0], [1100.81, -230, -1], [1100.81, -83, -1],
  [1100.81, 79, -1], [1100.81, 214, -1], [994, 298.81, 2], [850, 298.81, 2],
  [684, 298.81, 2], [562, 298.81, 2], [414, 298.81, 2], [288, 298.81, 2],
] as const

export interface Plant extends Point { kind: Kind; size: number; angle: number }
const pitch = 12
const key = (x: number, z: number) => Math.floor(x / pitch) * 128 + Math.floor(z / pitch)

/** Subdivide only the empty ground. Rows of deciduous trees towards
 * town, denser stands of Douglas fir on the outside of the trail. */
export function plantings() {
  const r = makeRng(2302), plans: Plant[] = []
  const blocks = new Map<number, Footprint[]>()
  const reserve = (p: Footprint, margin: number) => {
    const w = (p.w * Math.abs(p.cos) + p.d * Math.abs(p.sin)) / 2 + margin
    const d = (p.w * Math.abs(p.sin) + p.d * Math.abs(p.cos)) / 2 + margin
    for (let x = p.x - w; x < p.x + w + pitch; x += pitch)
      for (let z = p.z - d; z < p.z + d + pitch; z += pitch) {
        const id = key(x, z), row = blocks.get(id)
        if (row) row.push(p)
        else blocks.set(id, [p])
      }
  }
  const reserved = [...Object.values(sites), ...lots.map(yard), ...laybys, ...trail,
    ...[...markers, ...restStops].map(([x, z]) => ({ x, z, w: 3, d: 3, cos: 1, sin: 0 })),
    ...[...depots, ...workshops].map(p => ({ ...p, w: 21, d: p.drive ? 2 * p.drive : 26, cos: 1, sin: 0 }))]
  for (const plot of reserved) reserve(plot, 3.22)

  function plant(x: number, z: number) {
    if (x < 204 || cityLimit(x, z) > .977 || kerb(x, z) < WALK + 1.35) return
    if (x < 227 && BRIDGES.some(b => Math.abs(z - b) < 10)) return
    const woods = z < -317 || z > 286 || x > 1089
    const size = woods ? r.pick([1.01, 1.28, 1.55]) : r.pick([.91, .91, 1.01])
    const kind: Kind = woods ? r.pick(['fir', 'fir', 'fir', 'maple']) : r.pick(['plane', 'cherry', 'maple', 'maple', 'fir'])
    const ring = (kind === 'fir' ? 1.68 : 2.04) * size
    if (blocks.get(key(x, z))?.some(b => gap(b, x, z) < ring)) return
    const angle = r.range(0, Math.PI * 2)
    // Still claim the space in the original plan so the mountain
    // forest cannot reshuffle the plants next to a shop.
    if (fromPath(x, z) >= 4.3 && !shafts.some(a => gap(a, x, z) < ring) && !aprons.some(a => gap(a, x, z) < ring)) plans.push({ x, z, size, kind, angle })
    reserve({ x, z, w: 4.3, d: 4.3, cos: 1, sin: 0 }, 3.22)
  }
  for (let x = 207; x < 1153; x += 7.28) {
    for (let z = -352; z < 313; z += 7.28) {
      const edge = x > 1089 || z < -315 || z > 285
      if (r.chance(edge ? .78 : .58)) plant(x + r.range(-2.5, 2.5), z + r.range(-2.5, 2.5))
    }
  }
  // The gaps between thickets follow the folds of the land. Keep the
  // randomly sampled stands clear of the first row and the switchbacks.
  for (let i = 0; i < 11600; i++) {
    const x = r.range(204, 1326), z = r.range(-480, 440)
    if (!highlands(x, z) || reach(x, z) >= .979 || fromPath(x, z) < 4.3) continue
    const glade = Math.sin(x * .075 + z * .029) + Math.cos(.08 * z - .033 * x)
    const y = terrain(x, z)
    if (y > 32 + 3 * glade || glade < -1.57 || r.chance(.16 - glade * .08)) continue
    if (Math.hypot(terrain(x + .5, z) - terrain(x - .5, z),
      terrain(x, z + .5) - terrain(x, z - .5)) > .86) continue
    if (blocks.get(key(x, z))?.some(b => gap(b, x, z) < 2.27)) continue
    const size = r.pick([.91, 1.01, 1.28, 1.55])
    plans.push({ x, z, size, angle: r.range(0, Math.PI * 2), kind: 'fir' })
    reserve({ x, z, w: 4.5, d: 4.5, cos: 1, sin: 0 }, 2.27)
  }
  return plans
}
