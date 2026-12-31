import { PORTLAND } from './portland.ts'

/** The three approaches come straight off the old loop. One smooth crown
 * across each bank leaves room below the centre for the river launches. */
export const BRIDGES = [-148, 14, 108] as const
export const RIVER = { x: 167, half: 28, span: 31, ramp: 29, high: 2.9, edge: 6.52 } as const
export const AVENUE = 3.85, LANE = 3.16, WALK = 2.14
export const GARDEN = { x: 680, z: 188, radius: 23 }
export type Line = readonly [x: number, z: number, u: number, v: number, name: string]
export interface Street {
  x: number; z: number; u: number; v: number
  dx: number; dz: number; length: number; half: number; name: string
}
export const inRiver = (x: number) => Math.abs(x - RIVER.x) < RIVER.half
export const crossing = (z: number) => BRIDGES.some(b => Math.abs(z - b) <= RIVER.edge)
export function crown(x: number): number {
  const t = Math.min(1, Math.max(0, 1 - (Math.abs(x - RIVER.x) - RIVER.span) / RIVER.ramp))
  return RIVER.high * t * t * (3 - 2 * t)
}
// A point beneath the concrete should stay on the riverbed. Callers
// planning a walk across the span have no height yet and take the top.
export function deckAt(x: number, z: number, y = Infinity): number {
  if (x <= 107 || x >= 227 || !crossing(z)) return 0
  const high = crown(x)
  return y < high - .25 ? 0 : high
}

/** Rise per metre along x, averaged across the contact patch. */
export function grade(x: number, z: number, y: number): number {
  if (!deckAt(x, z, y)) return 0
  return (crown(x + 1) - crown(x - 1)) / 2
}

const main = new Set(['Grand', '12th', '20th', '28th', 'Division', 'Sandy Boulevard'])
/** Close the clipped ends at the edge of the extract, join the divided
 * bridgeheads and leave room for a rose garden at the diagonal crossing. */
function plan(): Street[] {
  const streets: Street[] = []
  function put([x, z, u, v, name]: Line) {
    const length = Math.hypot(u - x, v - z)
    if (!length) return
    const half = main.has(name) || z === v && BRIDGES.some(b => b === z) ? AVENUE : LANE
    streets.push({ x, z, u, v, name, dx: (u - x) / length, dz: (v - z) / length, length, half })
  }
  for (const line of PORTLAND) {
    const [x, z, u, v, name] = line
    if (name === 'Ladd' || name === 'Elliott') {
      const k = GARDEN.radius / Math.hypot(x - GARDEN.x, z - GARDEN.z)
      for (const [a, b] of [[x, z], [u, v]] as const)
        put([a, b, GARDEN.x + (a - GARDEN.x) * k, GARDEN.z + (b - GARDEN.z) * k, name])
    } else if (name === '16th' && x === GARDEN.x) {
      if (z < GARDEN.z) put([x, z, x, GARDEN.z - GARDEN.radius, name])
      else put([x, GARDEN.z + GARDEN.radius, x, v, name])
    } else if (name === 'Harrison' && u === GARDEN.x) {
      put([x, z, 648, z, name])
    } else put(line)
  }
  for (const line of [
    [64, -148, 264, -148, 'Burnside Bridge'], [81, 14, 232, 14, 'Morrison Bridge'],
    [64, 108, 232, 108, 'Hawthorne Bridge'], [296, 108, 328, 108, 'Hawthorne Boulevard'],
    [232, -256, 296, -256, 'Everett'], [296, -292, 392, -292, 'Flanders'],
    [552, -292, 776, -292, 'Flanders'], [1064, 108, 1064, 268, '28th'],
    [232, 140, 232, 268, '2nd'], [232, 268, 456, 268, 'Division'],
    [232, 204, 296, 204, 'Harrison'], [648, 204, 648, 188, 'Harrison'],
    [648, 188, 657, 188, 'Harrison'], [712, 204, 712, 188, 'Harrison'],
    [703, 188, 712, 188, 'Harrison'],
  ] as const) put(line)
  const { x, z, radius } = GARDEN
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, b = (i + 1) * Math.PI / 16
    put([x + Math.cos(a) * radius, z + Math.sin(a) * radius, x + Math.cos(b) * radius, z + Math.sin(b) * radius, 'Rose Circle'])
  }
  return streets
}

export const STREETS = plan()
/** A cheap index for tyres, footprints, path finding and parcel setbacks.
 * Leave an apron beyond each end so a junction doesn't have clipped corners. */
const BINS = 64, STEP = 32, bins: Street[][] = []
const tile = (n: number) => Math.floor(n / STEP)
const key = (x: number, z: number) => x + (z + 16) * BINS
for (const s of STREETS) {
  for (let i = tile(Math.min(s.x, s.u) - 12); i <= tile(Math.max(s.x, s.u) + 12); ++i)
    for (let j = tile(Math.min(s.z, s.v) - 12); j <= tile(Math.max(s.z, s.v) + 12); ++j)
      (bins[key(i, j)] ??= []).push(s)
}

export function offset(s: Street, x: number, z: number): number {
  const a = x - s.x, b = z - s.z
  const t = Math.max(0, Math.min(s.length, a * s.dx + b * s.dz))
  return Math.sqrt((a - t * s.dx) ** 2 + (b - t * s.dz) ** 2) - s.half
}

/** Signed distance from the nearest kerb, accurate within 8 m. */
export function kerb(x: number, z: number, except?: Street): number {
  if (x < 58 || z < -301 || z > 277) return Infinity
  const roads = bins[key(tile(x), tile(z))]
  let near = Infinity
  if (roads) for (const s of roads) if (s !== except) near = Math.min(near, offset(s, x, z))
  return near
}

export type Way = Pick<Street, 'half'> & { track: number; start: number; end: number }

/** Join adjacent OSM segments before picking the corners. */
export function streetRuns(across: boolean) {
  const out: Way[] = []
  for (const s of STREETS) {
    if (across ? s.z !== s.v : s.x !== s.u) continue
    const track = across ? s.z : s.x
    const low = across ? Math.min(s.x, s.u) : Math.min(s.z, s.v)
    const high = across ? Math.max(s.x, s.u) : Math.max(s.z, s.v)
    if (high - low < 17 || (!across && track < 202)) continue
    out.push({ track, start: across ? Math.max(110, low) : low, end: high, half: s.half })
  }
  out.sort((a, b) => a.track - b.track || a.start - b.start)
  const ways: Way[] = []
  for (const s of out) {
    const last = ways.at(-1)
    if (last && last.track === s.track && last.half === s.half && s.start <= last.end)
      last.end = Math.max(s.end, last.end)
    else ways.push(s)
  }
  return ways
}
