import { BORDER, LOOP } from '../world/layout.ts'
import { clamp } from '../core/math.ts'

export interface Pose { x: number; z: number; yaw: number }
type P = readonly [number, number]
type Turn = { from: number; to: number; side: -1 | 1 }
const ARC_STEPS = 8

/** A line down the middle of a lane, with the corners taken off. */
export class Road {
  readonly length: number
  private readonly pts: { x: number; z: number; s: number }[] = []
  private readonly turns: Turn[] = []

  constructor(way: readonly P[], turn: number | ((i: number) => number) = 3) {
    const out: P[] = [], first = way[0], last = way.at(-1)
    const corners: Turn[] = []
    if (!first || !last) throw new Error('A road to nowhere')
    out.push(first)
    for (let i = 1; i < way.length - 1; i++) {
      const a = way[i - 1], b = way[i], c = way[i + 1]
      if (!a || !b || !c) continue
      const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(typeof turn === 'function' ? turn(i) : turn, la / 2, lc / 2)
      const from: P = [b[0] + ((a[0] - b[0]) / la) * r, b[1] + ((a[1] - b[1]) / la) * r], to: P = [b[0] + ((c[0] - b[0]) / lc) * r, b[1] + ((c[1] - b[1]) / lc) * r]
      // Signal at junctions, not on the sweeping bends of the ring road.
      // Positive local X is the driver's left when looking along +Z.
      const cross = (b[1] - a[1]) * (c[0] - b[0]) - (b[0] - a[0]) * (c[1] - b[1])
      if (r < 7 && Math.abs(cross) > .5 * la * lc) {
        corners.push({ from: out.length, to: out.length + ARC_STEPS, side: cross > 0 ? 1 : -1 })
      }
      for (let k = 0; k <= ARC_STEPS; k++) {
        const t = k / ARC_STEPS, u = 1 - t
        out.push([from[0] * u * u + b[0] * 2 * u * t + to[0] * t * t, from[1] * u * u + b[1] * 2 * u * t + to[1] * t * t])
      }
    }
    out.push(last)
    let s = 0
    const distances = out.map(([x, z], i) => {
      const p = out[i - 1]
      const d = p ? Math.hypot(x - p[0], z - p[1]) : 0
      if (i && d < 0.01) return s
      s += d
      this.pts.push({ x, z, s })
      return s
    })
    for (const corner of corners) this.turns.push({
      from: distances[corner.from]! - 12, to: distances[corner.to]! + .65, side: corner.side,
    })
    this.length = s
  }

  /** A queued car keeps indicating until it has cleared the bend.
   * Consecutive turns in a tight U-turn naturally share one signal. */
  signal(s: number): -1 | 0 | 1 {
    for (const turn of this.turns) {
      if (s < turn.from) return 0
      if (s <= turn.to) return turn.side
    }
    return 0
  }
  at(s: number): Pose {
    const { pts } = this, d = clamp(s, 0, this.length)
    let lo = 0, hi = pts.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if ((pts[mid]?.s ?? 0) <= d) lo = mid
      else hi = mid
    }
    const a = pts[lo], b = pts[hi]
    if (!a || !b) throw new Error('Off the road')
    const k = (d - a.s) / Math.max(0.001, b.s - a.s)
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(b.x - a.x, b.z - a.z) }
  }
}

/** They drive on the left. Most of them. */
const E = -10.7, W = -5.3, L = 1.7, END = BORDER.end, TOP = 42, NORTH = -36.5
const down: readonly P[] = [[L, TOP], [-L, TOP]], up: readonly P[] = [[-L, NORTH], [L, NORTH]]
/** Drive out of one painted tunnel, round the north or south half of
 * the ring and into the opposite tunnel. Leave space for both lanes. */
function circuit(east: boolean, north: boolean): Road {
  const d = east ? 1 : -1, ahead = east ? E : W, outside = east === north ? LOOP.lane : -LOOP.lane
  const x = d * (LOOP.x + outside)
  const z = north ? LOOP.north - outside : LOOP.south + outside
  return new Road([[-d * END, ahead], [-x, ahead], [-x, z], [x, z], [x, ahead], [d * END, ahead]],
    i => i === 1 || i === 4 ? 5.35 : (LOOP.bend + outside) * 1.1)
}

export const ROADS = {
  east: new Road([[-END, E], [END, E]]), west: new Road([[END, W], [-END, W]]),
  avenueFromWest: new Road([[-END, E], [L, E], ...down, [-L, W], [-END, W]]),
  avenueFromEast: new Road([[END, W], [L, W], ...down, [-L, E - 3], ...up, [L, E], [END, E]]),
  northFromWest: new Road([[-END, E], [-L, E], ...up, [L, E], [END, E]]),
  northFromEast: new Road([[END, W], [-L + 0.1, W], [-L, W - 3], ...up, [L, W], ...down, [-L, W], [-END, W]]),
  harbourFromWest: circuit(true, true), harbourFromEast: circuit(false, true),
  fairFromWest: circuit(true, false), fairFromEast: circuit(false, false),
} as const satisfies Record<string, Road>
export type RoadId = keyof typeof ROADS
export const ROAD_IDS = Object.keys(ROADS) as [RoadId, ...RoadId[]]

/** A place `s` metres along, `side` metres off the middle of the lane, and which way the road goes there. */
export const beside = (road: Road, s: number, side: number): [x: number, z: number, yaw: number] => { const p = road.at(s); return [p.x + Math.cos(p.yaw) * side, p.z - Math.sin(p.yaw) * side, p.yaw] }
