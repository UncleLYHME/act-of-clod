import { kerb, WALK } from '../city/avenues.ts'
import { CROSS, fromLoop, LOOP, SPURS, WASH, YARD } from '../layout.ts'

/** Level stone flags. Wheelchairs, pushchairs and the sprinting public
 * can get from either pavement to the promenade without a step. */
export const FLAGS = 2.84
export const LINKS = [-125.8, -114.4, -96.2, -81.2, -67.4, -48.34, -39.4, -18.4, 1.1, 12.4, 31, 53.7, 66.7, 86.4, 92] as const
export const SIDE_STREETS = [-114.4, -81.2, -39.4, 12.4, 53.7, 86.4] as const
export const QUAY_STREETS = [-53, -18, 0, 18, 53] as const
export const FAIR_STREETS = [-61.42, -24, 0, 24, 57] as const

export interface RoadPoint {
  x: number
  z: number
  /** True if traffic runs east to west. */
  across: boolean
}

export const ZEBRAS: RoadPoint[] = [
  ...SIDE_STREETS.flatMap(z => (z === 12.4 ? [-LOOP.x] : [-LOOP.x, LOOP.x]).map(x => ({ x, z, across: false }))),
  ...QUAY_STREETS.map(x => ({ x, z: LOOP.north, across: true })),
  ...FAIR_STREETS.map(x => ({ x, z: LOOP.south, across: true })),
]

/** Discard grates where the kerb drops, including the bigger gaps
 * for traffic turning in from a side street or the car wash. */
export function drains(): RoadPoint[] {
  const { x: X, north, south, half } = LOOP, list: RoadPoint[] = []
  const add = (x: number, z: number, across: boolean) => {
    if (!ZEBRAS.some(m => m.across === across && Math.abs(across ? m.x - x : m.z - z) < 2.2)) list.push({ x, z, across })
  }
  for (const e of [-1, 1]) for (const side of [-1, 1]) {
    const strip = side * (half + .117)
    for (let z = north + 24; z < south - 17; z += 19) {
      if (Math.abs(z - CROSS) < 6 || side < 0 && Math.abs(z - YARD) < 4 ||
        e > 0 && side > 0 && (Math.abs(z - WASH.exit) < 4 || Math.abs(z - 14) < 5)) continue
      add(e * (X + strip), z, false)
    }
    for (const u of [9.1, 33, 48, 62]) {
      if (u !== 33 || side < 0) add(e * u, north + strip, true)
      add(e * u, south + strip, true)
    }
  }
  return list
}

/** Shared by the meadow and the footpath builders. Keep the long
 * grass off both the pavement and its links to the gravel walk. */
export function footpath(x: number, z: number): boolean {
  const a = Math.abs(x)
  if (kerb(x, z) <= WALK + .06) return true
  if (fromLoop(x, z) <= LOOP.half + FLAGS + .06) return true
  if (a > LOOP.x && a < 96.1) {
    if (Math.abs(z - CROSS) < 6.64) return true
    if (x > 0 && Math.abs(z - WASH.exit) < WASH.half + 1.6) return true
    if (LINKS.some(v => Math.abs(v - z) < 1.32)) return true
  }
  if (a < LOOP.x && Math.abs(z - YARD) < 5.1) return true
  if (z > YARD && z < LOOP.south && Math.abs(a - SPURS.south) < 5.17) return true
  if (z < SPURS.top && z > LOOP.north && Math.abs(a - SPURS.north) < 5.17) return true
  return false
}

/** Look a short distance ahead, so a pedestrian still on the tactile
 * strip gets priority. A passer-by further back needn't stop a bus. */
export function waitingAt(p: { x: number; y: number; z: number }, v: { x: number; z: number }): RoadPoint | undefined {
  if (p.y > 3.1) return
  for (const mark of ZEBRAS) {
    const dx = p.x - mark.x, dz = p.z - mark.z
    const across = mark.across ? dz : dx, along = mark.across ? dx : dz
    if (Math.abs(along) > 1.64) continue
    const approaching = Math.sign(across) * (mark.across ? v.z : v.x) < -.36
    if (Math.abs(across) < LOOP.half + (approaching ? 2.56 : .99)) return mark
  }
}

/** Stop the bumper just behind the give-way line. Test heading too,
 * so vehicles on a nearby bend or leaving the junction carry on. */
export function approach(mark: RoadPoint, p: { x: number; z: number; yaw: number }, nose: number): number {
  const dx = mark.x - p.x, dz = mark.z - p.z
  if (Math.abs(mark.across ? dz : dx) > LOOP.half) return Infinity
  const dir = mark.across ? Math.sin(p.yaw) : Math.cos(p.yaw)
  const distance = (mark.across ? dx : dz) * Math.sign(dir)
  if (Math.abs(dir) < .77 || distance < nose - .42 || distance > 23) return Infinity
  return Math.sqrt(12 * Math.max(0, distance - nose - 2.48))
}
