import { BRIDGES, kerb, RIVER, STREETS, type Street } from './avenues.ts'
import type { Point } from './blocks.ts'
import { longWalk } from './paths.ts'

/** Two pavement edges per road. Corners with the same coordinates
 * share all their exits, including T junctions and bridge landings. */
export interface Corner extends Point { exits: Link[] }
export interface Link {
  from: Corner
  to: Corner
  length: number
  /** Where to look for moving traffic before stepping off the kerb. */
  crossing?: Point
}
export const schoolZebras = [{ x: 904, z: -80 }, { x: 904, z: -48 }] as const

const inset = 1.41
type Way = Pick<Street, 'half'> & { track: number; start: number; end: number }

/** Join adjacent OSM segments before picking the corners. */
function lines(across: boolean) {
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

export function pavements() {
  const nodes = new Map<string, Corner>()
  const stretches: Link[] = []
  function knot(x: number, z: number) {
    const key = Math.round(x * 100) + '/' + Math.round(z * 100)
    let p = nodes.get(key)
    if (!p) nodes.set(key, p = { x, z, exits: [] })
    return p
  }
  function join(a: Corner, b: Corner, crossing?: Point) {
    const length = Math.hypot(a.x - b.x, a.z - b.z)
    if (length < .66 || a.exits.some(e => e.to === b)) return
    const link = { from: a, to: b, length, crossing }
    a.exits.push(link)
    b.exits.push({ from: b, to: a, length, crossing })
    if (!crossing && length > 5) stretches.push(link)
  }

  // A diagonal can cut through a block partway along its pavement.
  // Stop on dry ground either side, never on the centre line.
  function alongRoad(a: Corner, b: Corner) {
    if (kerb(a.x, a.z) < .48 || kerb(b.x, b.z) < .48) return
    const dx = b.x - a.x, dz = b.z - a.z, n = Math.ceil(Math.hypot(dx, dz))
    let first = n, last = 0
    for (let i = 1; i < n; i++) {
      if (kerb(a.x + dx * i / n, a.z + dz * i / n) > 0) continue
      first = Math.min(first, i)
      last = i
    }
    if (first > last) { join(a, b); return }
    const at = (i: number) => knot(a.x + dx * i / n, a.z + dz * i / n)
    const p = first <= 4 ? a : at(first - 3)
    const q = last >= n - 4 ? b : at(last + 3)
    if (a !== p) join(a, p)
    join(p, q, { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 })
    if (q !== b) join(q, b)
  }

  function pavement(way: Way, others: Way[], across: boolean) {
    const { track, start, end, half } = way
    const corner = (t: number, side: number) => across
      ? knot(t, track + side * (half + inset)) : knot(track + side * (half + inset), t)
    const crossings = new Set<number>()
    for (const other of others) {
      if (track < other.start || track > other.end || other.track < start || other.track > end) continue
      crossings.add(other.track - (other.half + inset))
      crossings.add(other.track + (other.half + inset))
    }
    if (!across && track === 1064 && start < -114 && end > -114) crossings.add(-114)
    if (across && track === 268 && start < 712 && end > 712) crossings.add(712)
    if (across && schoolZebras.some(p => p.z === track) && start < 904 && end > 904) {
      crossings.add(904)
      join(corner(904, 1), corner(904, -1), { x: 904, z: track })
    }
    if (across && start < RIVER.x && BRIDGES.some(z => z === track)) {
      for (const x of [110, 136, 198, 224]) crossings.add(x)
    }
    const along = [...crossings].sort((a, b) => a - b)
    if (!along.length || along[0]! > start + 7) along.unshift(start + 1)
    if (along.at(-1)! < end - 7) along.push(end - 1)
    for (const e of [-1, 1]) {
      let a = corner(along[0]!, e)
      for (const t of along.slice(1)) {
        const b = corner(t, e)
        alongRoad(a, b)
        a = b
      }
    }
  }

  const avenue = lines(true), numbered = lines(false)
  for (const s of avenue) pavement(s, numbered, true)
  for (const s of numbered) pavement(s, avenue, false)

  function path(row: readonly (readonly [number, number])[]) {
    let last: Corner | undefined
    for (const [x, z] of row) {
      const p = knot(x, z)
      if (last) {
        // Shorter intervals keep a walker in the local population
        // when the whole path is longer than the visible district.
        const n = Math.ceil(Math.hypot(last.x - x, last.z - z) / 29)
        const start: Corner = last
        for (let j = 1; j <= n; j++) {
          const next = j === n ? p : knot(start.x + (x - start.x) * j / n, start.z + (z - start.z) * j / n)
          join(last, next)
          last = next
        }
      }
      last = p
    }
  }
  const edge: (readonly [number, number])[] = []
  for (const p of longWalk) {
    edge.push(p)
    if (p[0] === 1098 && p[1] < 0) edge.push([1098, -114], [1098, 45])
    if (p[0] === 777) edge.push([712, 296])
  }
  path(edge)
  path([[1069.26, -114], [1098, -114]])
  path([[1069.26, 49.57], [1074, 45], [1098, 45]])
  path([[712, 273.26], [712, 296]])
  path([[819, -16], [819, -29], [826, -36], [865, -36], [904, -36], [926, -36], [969, -36],
    [981, -36], [989, -28], [989, -5], [982, 2], [969, 2], [926, 2], [904, 2], [867, 2], [825, 2],
    [819, -4], [819, -16]])
  path([[867, 2], [869, -9], [869, -27], [865, -36]])
  path([[926, 2], [931, -16], [926, -36]])
  path([[969, 2], [964, -16], [969, -36]])
  path([[904, -43.43], [904, -36], [904, 2]])
  return { corners: [...nodes.values()].filter(p => p.exits.length), stretches }
}

export const walks = pavements()
