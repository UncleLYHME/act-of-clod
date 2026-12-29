import { makeRng, TAU } from '../core/math.ts'
import { EAST, SOUTH } from './harbour/chart.ts'
import { footpath } from './streets/plan.ts'
import { CROSS, fromLoop, GARDEN_COWS, LOOP, newRoad, ORCHARD_COWS, PITCH_COWS, reach, SPURS, STUNT, YARD } from './layout.ts'

/** Long grass along the street, meadow flowers on the common, and
 * bleached seed heads at the water. All coordinates are in metres. */
export interface Tuft {
  x: number
  z: number
  size: number
  spin: number
  gold: number
  bloom: number
}

type Bank = readonly [x: number, z: number, width: number, depth: number, angle: number, dry: number]
const banks: Bank[] = [
  // Behind the houses, two well-trodden short cuts across the common.
  [-28, 90, 6.9, 2.8, -.24, .26], [-20, 94, 7.6, 3.4, .4, .15],
  [-12, 99, 7.6, 1.92, .16, .22], [-8, 88.1, 4.1, 1.9, .07, .05],
  [11, 88.4, 9.4, 2.4, -.13, .17], [21, 94.7, 6.8, 3.9, -.49, .12],
  [29, 89, 6.1, 3.6, .16, .28], [31, 77.5, 4.4, 3.1, -.6, .12],
  [6.3, 98.4, 7.3, 1.65, .15, .49], [-32.3, 77.9, 3.2, 4.6, .17, .22],
  // Past the tram. Leave the west jump, the wash and the railway clear.
  [-61, 53, 8.2, 4.1, -.42, .14], [-48.4, 59.21, 6.4, 2.18, .25, .08],
  [-111, -30, 1.36, 9.6, .06, .58], [114, -41, 2.67, 13, -.125, .6],
  [108, -77, 4.3, 6.9, -.72, .61], [102.8, -90, 2.41, 7.3, .12, .49],
]

/** A mown border beside both carriageways, the gravel walk and the
 * two paths at the back of the shops. */
function verge(x: number, z: number): boolean {
  const a = Math.abs(x)
  if (reach(x, z) > .96 || Math.abs(z - CROSS) < 6.5 || newRoad(x, z) || fromLoop(x, z) < LOOP.half + 1.45) return false
  if (Math.abs(a - 94.57) < 3.6 || (a < LOOP.x && Math.abs(z - YARD) < 4.5)) return false
  if (a < 26 && z < 86 || a < SPURS.south + 4.8 && a > SPURS.south - 4.8 && z > YARD && z < LOOP.south) return false
  if (z < -153 && a < 44 || a < 36 && z < -100) return false
  if (x > 44 && x < 74 && z > 33 && z < 105) return false
  if (x < -44 && x > -76 && z > YARD && z < 103) return false
  return true
}

export function verges(roots: readonly { x: number; z: number }[]): Tuft[] {
  const r = makeRng(71125), tufts: Tuft[] = []
  function sow([x, z, w, d, a, dry]: Bank, pasture = false) {
    const phase = r() * TAU, twist = r() * TAU, ca = Math.cos(a), sa = Math.sin(a)
    const n = Math.round(w * d * Math.PI * 10.3)
    const trees = roots.filter(root => Math.hypot(root.x - x, root.z - z) < Math.max(w, d) * 1.37 + 1.15)
    for (let i = 0; i < n; i++) {
      const angle = r() * TAU, t = Math.sqrt(r())
      const edge = 1 + .16 * Math.sin(3 * angle + phase) + .13 * Math.sin(5 * angle + twist) + .075 * Math.sin(9 * angle)
      const u = w * t * edge * Math.cos(angle), v = d * t * edge * Math.sin(angle)
      const px = x + u * ca - v * sa, pz = z + u * sa + v * ca
      if (pasture) {
        // Short, well trodden ground under the animal herself.
        if (v < -.42 && Math.abs(u) < .63) continue
      } else if (!verge(px, pz)) continue
      const drift = Math.sin(px * 1.72 + pz * .8) + Math.sin(pz * 1.46 - px * .16 + twist)
      if (!pasture && drift + r() < -.68) continue
      const growth = (1.19 - .74 * t * t + .13 * drift) * r.range(.57, 1.34) * (pasture ? .698 : 1)
      const gold = Math.max(0, Math.min(1, dry + drift * .085 + r.range(-.29, .19)))
      const bloom = r.chance(.18 + .091 * drift) ? (gold > .54 ? 3 : Math.cos(.81 * px - .64 * pz) > .65 ? 2 : 1) : 0
      const spin = r() * TAU
      if (!trees.some(tree => (tree.x - px) ** 2 + (tree.z - pz) ** 2 < 1.15 ** 2))
        tufts.push({ x: px, z: pz, size: growth, spin, gold, bloom })
    }
  }
  for (const bank of banks) sow(bank)
  for (const e of [-1, 1]) {
    // Rows of fruit trees slope down to the pitches and the slipways.
    for (const [x, z, w, d, a, dry] of [
      [44, -133, 7.7, 4.1, -.24, .47], [53, -137, 8.2, 2.96, .17, .62],
      [62, -127, 8.8, 3.6, .67, .72], [47, -118, 8.9, 2.87, .13, .39],
      [68, -112, 4.7, 9.4, -.16, .64], [56, -107, 3.4, 2.63, .21, .26],
      [68, -87, 4.2, 8.8, .29, .41], [63.7, -75, 2.7, 5.63, -.18, .24],
      [70.43, -58.4, 2.97, 12.2, .09, .32], [66.2, -46.3, 3.56, 3.13, -.08, .18],
      [63, 7.6, 7.22, 2.75, -.27, .23], [69.6, 17.9, 3.79, 7.34, .16, .21],
      [63, 27, 6.58, 2.55, .18, .19], [72.12, 35.7, 1.28, 7.48, -.047, .34],
      [103, 10, 4.8, 8.1, -.13, .33], [108.62, 23.6, 4.1, 7.43, .26, .48],
      [102.55, 47.4, 3.34, 10.7, .21, .62], [100.45, 69, 1.66, 7.32, .055, .23],
      [89, 26, 1.09, 10, .018, .32], [89.1, -40, 1.22, 11, -.045, .35],
      [89.1, -83, 1.13, 12.4, .04, .54], [88.99, -112, 1.11, 8.71, -.017, .58],
      [51, -159.1, 5.87, 2.2, .12, .78], [47.7, -169, 2.83, 6.1, .22, .78],
      [40, 125.1, 6.8, 3.5, .145, .29], [49.32, 137.4, 6.9, 3.7, 1, .38],
      [34.71, 152.3, 3.12, 8.74, .19, .51], [22.4, 171.5, 9.31, 2.48, -.12, .65],
    ] as const) sow([x * e, z + e * r.range(-1.13, 1.13), w, d, a * e, dry])
  }
  // A ring of clover under each dipping muzzle. Sow last, so it
  // doesn't move a single tuft in the two marked mowing strips.
  const graze = (x: number, z: number, yaw: number) => {
    sow([x + 1.39 * Math.sin(yaw), z + 1.39 * Math.cos(yaw), 1.58, 1.163, -yaw, .062], true)
    const u = x + 1.26 * Math.sin(yaw), v = z + 1.26 * Math.cos(yaw)
    if (!tufts.some(t => (t.x - u) ** 2 + (t.z - v) ** 2 < .135 ** 2) &&
      !roots.some(t => (t.x - u) ** 2 + (t.z - v) ** 2 < 1.15 ** 2)) {
      tufts.push({ x: u, z: v, size: .83, spin: yaw, bloom: 0, gold: .05 })
    }
  }
  for (const [x, z, yaw] of [...GARDEN_COWS, ...PITCH_COWS]) graze(x, z, yaw)
  for (const [x, z, yaw] of ORCHARD_COWS) for (const e of [-1, 1]) graze(e * x, z, e * yaw)
  // Trim the edges after sowing so moving a path won't reseed the
  // rest of the town. Include the low end of the quay's sloping apron.
  return tufts.filter(({ x, z }) => {
    const a = Math.abs(x)
    if (footpath(x, z)) return false
    if (z < SOUTH + 6 && a < EAST + 6) return false
    if (z < STUNT.start && z > STUNT.end && Math.abs(x - STUNT.x) < STUNT.lane + .65) return false
    return true
  })
}
