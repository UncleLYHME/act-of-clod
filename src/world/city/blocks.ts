import { makeRng, type Rng } from '../../core/math.ts'
import { AVENUE, BRIDGES, GARDEN, STREETS, WALK, type Street } from './avenues.ts'
import { district } from './areas.ts'
import { cityLimit } from './extent.ts'
import { PORTLAND } from './portland.ts'

export type Use = 'house' | 'shop' | 'office' | 'shed'
export interface Point { x: number; z: number }
export interface Footprint extends Point {
  /** Local right = (cos, -sin), local front = (sin, cos). */
  cos: number; sin: number; w: number; d: number
  openAir?: boolean
}
export interface Lot extends Footprint {
  use: Use; variant: number; floors: number
  ry: number; street: Street
  /** Distance from the centre to the back of the pavement. */
  path: number
}
export const shops = ['Bakeshop', 'Pharmacy', 'Bookshop', 'Record shop', 'Coffee house', 'Flower shop', 'Art supplies', 'Grocer'] as const
export const offices = ['Excess Mutual', 'Accident & Sons', 'Bank of Clod', 'Late Edition', 'Clod Broadcasting', 'Compensation House'] as const
export const trades = ['Saw works', 'Freight depot', 'Iron foundry', 'Packing house', 'Paint works', 'Machine shop'] as const

export function address(lot: Lot): string {
  const { use, variant } = lot
  if (use === 'house') return (variant % 2 ? 'House' : 'Bungalow') + ' on ' + lot.street.name
  return (use === 'office' ? offices : use === 'shed' ? trades : shops)[variant]!
}

const signNames = [
  ['Rye & Error', 'Late Risers', 'Daily Bread'],
  ['Second Opinion', 'Lozenge & Co', 'Pine Pharmacy'],
  ['Dust Jacket Books', 'Well Read', 'Shelf Life'],
  ['Scuff Records', 'Vinyl Verdict', 'B-Side'],
  ['Spill the Beans', 'Grounds for Appeal', 'Double Shot'],
  ['Stems & Conditions', 'Wild Bunch', 'Late Bloomers'],
  ['Wet Paint', 'Mixed Media', 'Brush Off'],
  ['Small Change', 'Odds & Ends', 'Good Produce'],
] as const

export function tradeName(l: Lot) {
  if (l.use !== 'shop') return address(l)
  const names = signNames[l.variant]!
  return names[Math.abs(Math.round(l.x * 2 + l.z)) % names.length]!
}

export const point = (r: Footprint, right: number, front: number): Point =>
  ({ x: r.x + right * r.cos + front * r.sin, z: r.z - right * r.sin + front * r.cos })

export function gap(r: Footprint, x: number, z: number) {
  const dx = x - r.x, dz = z - r.z
  return Math.max(Math.abs(dx * r.cos - dz * r.sin) - r.w / 2, Math.abs(dx * r.sin + dz * r.cos) - r.d / 2)
}

/** Separating axes keep the full house and its walk clear of every
 * other garden and pavement, including where the grid meets a diagonal. */
export function overlaps(a: Footprint, b: Footprint): boolean {
  const x = 2 * (b.x - a.x), z = 2 * (b.z - a.z)
  if (Math.abs(x) > a.w + b.w + a.d + b.d || Math.abs(z) > a.d + b.d + a.w + b.w) return false
  const c = Math.abs(a.cos * b.cos + a.sin * b.sin), s = Math.abs(a.sin * b.cos - a.cos * b.sin)
  return Math.abs(x * a.cos - z * a.sin) < a.w + b.w * c + b.d * s - .001 &&
    Math.abs(x * a.sin + z * a.cos) < a.d + b.d * c + b.w * s - .001 &&
    Math.abs(x * b.cos - z * b.sin) < b.w + a.w * c + a.d * s - .001 &&
    Math.abs(x * b.sin + z * b.cos) < b.d + a.d * c + a.w * s - .001
}

export function pavement(s: Street): Footprint {
  const d = 2 * (s.half + WALK)
  return { x: (s.x + s.u) / 2, z: (s.z + s.v) / 2, cos: s.dx, sin: -s.dz,
    w: s.length + (s.name === 'Rose Circle' ? 1.52 : d), d }
}
function block(x: number, u: number, z: number, v: number): Footprint {
  return { x: (x + u) / 2, z: (z + v) / 2, w: u - x, d: v - z, cos: 1, sin: 0 }
}

/** Public land. Each entry also keeps its entrances free of private yards. */
export const sites = {
  school: block(872, 936, -80, -48), pitch: block(872, 936, -114, -80),
  park: block(808, 1000, -48, 14), square: block(616, 680, -48, 14),
  garden: block(GARDEN.x - 20, GARDEN.x + 20, GARDEN.z - 20, GARDEN.z + 20),
  market: block(232, 264, -48, -16), docks: block(201, 232, 140, 204),
  station: block(201, 232, -80, -16), plaza: block(328, 360, -16, 14),
  works: block(296, 328, 140, 172),
} as const

/** Setbacks include the eaves, stoops, awnings and yard behind each house. */
export function yard(lot: Lot): Footprint {
  const back = lot.d / 2 + .82
  return { ...point(lot, 0, (lot.path - back) / 2), cos: lot.cos, sin: lot.sin, w: lot.w + 1.4, d: lot.path + back }
}

function decide(x: number, z: number, main: boolean, r: Rng): Use {
  const area = district(x, z)
  if (area === 'Port Excess') return main && r.chance(.21) ? 'shop' : 'shed'
  if (area === 'Flanders Heights' || area === 'Ladd’s Gardens') return main && r.chance(.24) ? 'shop' : 'house'
  if (area === 'East Esplanade') return r.chance(.28) ? 'office' : 'shop'
  if (area === 'Civic Square' || area === 'Pine Park') return main ? 'shop' : r.chance(.73) ? 'house' : 'shop'
  if (x > 615 && !main && r.chance(.72)) return 'house'
  if (z < -222 || z > 140) return main ? 'shop' : r.chance(.76) ? 'house' : 'shop'
  return r.chance(main || x < 490 ? .63 : .28) ? 'office' : 'shop'
}

function subdivide(): Lot[] {
  const plots: Lot[] = [], reserved: Footprint[] = [...Object.values(sites), ...STREETS.map(pavement)]
  const r = makeRng(72583)
  function offer(s: Street, along: number, side: number, use: Use): boolean {
    const cos = side * s.dx, sin = -side * s.dz
    const home = use === 'house', works = use === 'shed', office = use === 'office'
    const w = home ? 8 : works || office ? 14 : 12, d = home ? 8 : 12
    if (along < w / 2 || along > s.length - w / 2) return false
    const path = d / 2 + (home ? r.range(4.3, 7.4) : works ? 5.4 : office ? 3.6 : 2.75)
    const distance = s.half + WALK + path
    const x = s.x + along * s.dx - sin * distance, z = s.z + along * s.dz - cos * distance
    if (x < 208 || cityLimit(x, z) > .902) return false
    const lot: Lot = { x, z, w, d, cos, sin, ry: Math.atan2(sin, cos), path, street: s, use, variant: 0, floors: 1 }
    const pad = yard(lot)
    if (reserved.some(b => overlaps(b, pad))) return false
    // Leave the three flared approaches, including the span abutments, clear.
    if (x < 232 && BRIDGES.some(b => gap(pad, x, b) < 7)) return false
    const tall = x > 312 && x < 552 && z > -185 && z < 77
    lot.variant = r.int(0, home || use === 'shop' ? 7 : 5)
    lot.floors = office ? tall ? r.int(7, 14) : r.int(5, 8) : use === 'shop' ? r.int(2, tall ? 6 : 4) : home && lot.variant % 2 ? 2 : 1
    plots.push(lot)
    reserved.push(pad)
    return true
  }

  // Fill both sides of the avenues first, facing the actual diagonal.
  for (const s of STREETS) {
    if (!s.dx || !s.dz || s.name === 'Rose Circle') continue
    const houses = s.name !== 'Sandy Boulevard', count = Math.floor(s.length / (houses ? 11 : 17))
    for (const side of [-1, 1]) for (let i = 0; i < count; i++) {
      offer(s, s.length * (i + .5) / count, side, houses ? 'house' : r.chance(.45) ? 'office' : 'shop')
    }
  }

  // One plot per block, or a pair of homes. Prefer shops facing the busy
  // street and try another side if a boulevard cuts through that frontage.
  const rows: number[] = [...new Set<number>(PORTLAND.filter(a => a[1] === a[3]).map(a => a[1]))].sort((a, b) => a - b)
  rows.unshift(rows[0]! - 32)
  rows.push(rows.at(-1)! + 32)
  for (let i = 1; i < rows.length; i++) for (let x = 216; x <= 1080; x += 32) {
    const z = (rows[i - 1]! + rows[i]!) / 2
    if (Object.values(sites).some(b => gap(b, x, z) < 0)) continue
    const streets = []
    for (const s of STREETS) {
      if (s.dx && s.dz || s.x < 232) continue
      const distance = (s.x - x) * -s.dz + (s.z - z) * s.dx
      const along = (x - s.x) * s.dx + (z - s.z) * s.dz
      if (along < 4 || along > s.length - 4 || Math.abs(distance) < 13 || Math.abs(distance) > 18) continue
      streets.push({ s, along, side: Math.sign(distance), rank: r() + (s.half === AVENUE ? .72 : 0) })
    }
    for (const { s, along, side } of streets.sort((a, b) => b.rank - a.rank)) {
      const use = decide(x, z, s.half === AVENUE, r)
      if (use === 'house' && r.chance(.81)) {
        const left = offer(s, along - 5.1, side, use)
        const right = offer(s, along + 5.1, side, use)
        if (left || right) break
      }
      if (offer(s, along, side, use)) break
    }
  }
  return plots
}

export const lots: readonly Lot[] = subdivide()
