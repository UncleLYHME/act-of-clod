import { NORTH, SOUTH } from '../world/harbour/chart.ts'
import { STUNT, WASH } from '../world/layout.ts'
import { AREA, STEPS, STRIDE, TIGHT, cell, east, south, type Point, type Survey } from './survey.ts'

export type Travel = 'walk' | 'drive' | 'ferry' | 'hall'
interface Threshold extends Point { y: number }
export interface Passage {
  name: string
  number: number
  front: Threshold
  rear: Threshold
  open(): boolean
}
export interface Hall { shop: Passage; entry: Threshold; exit: Threshold; to: number }
export interface Leg extends Point { by: Travel; hall?: Hall }
export type Mode = 'walk' | 'drive' | 'park'
const QUAY = cell(0, SOUTH + 1), MARKET = cell(0, NORTH - 1)

/** Both the wash belt and the jump lane only work northbound. */
function oneWay(x: number, z: number): boolean {
  return Math.abs(x - WASH.x) < WASH.half && z > WASH.exit + WASH.bend && z < WASH.start ||
    Math.abs(x - STUNT.x) < STUNT.lane && z > STUNT.end && z < STUNT.start
}

/** Find the nearest square on the correct side of a doorway. */
function nearest({ x, z }: Point, map: Uint8Array, pullingOut = false, accepts?: (p: Point) => boolean): number {
  const a = Math.round(x), b = Math.round(z)
  let pick = -1, best = Infinity
  for (let u = a - 5; u <= a + 5; ++u) for (let v = b - 5; v <= b + 5; ++v) {
    const i = cell(u, v), price = map[i]
    if (!price || east(i) !== u) continue
    // In a parking bay the kerb can be just as close as the traffic
    // lane. Even small movement on the suspension mustn't flip the pin.
    const d = (x - u) ** 2 + (z - v) ** 2 + (pullingOut ? (price - 10) * .36 : 0)
    if (d < best && (!accepts || accepts({ x: u, z: v }))) { best = d; pick = i }
  }
  return pick
}

/** Two copies of the same plan. A driver can park and continue on foot,
 * but cannot start driving again on the far side of a building. The cost
 * to reach the destination is in tenths of the time to drive one metre. */
export class Itinerary {
  private readonly plan: Survey
  private readonly halls = new Map<number, Hall>()
  private readonly time = new Int32Array(2 * AREA)
  private readonly prev = new Int32Array(2 * AREA)
  private readonly score = new Int32Array(2 * AREA)
  private readonly queue = new Int32Array(2 * AREA)
  private readonly slot = new Int32Array(2 * AREA)
  private count = 0
  private x = 0
  private z = 0
  constructor(plan: Survey, shops: readonly Passage[] = []) {
    this.plan = plan
    for (const shop of shops) {
      const { front, rear } = shop
      const a = nearest(front, plan.foot), b = nearest(rear, plan.foot)
      if (a < 0 || b < 0 || Math.hypot(front.x - east(a), front.z - south(a)) > 2 ||
        Math.hypot(rear.x - east(b), rear.z - south(b)) > 2) continue
      this.halls.set(a, { shop, entry: front, exit: rear, to: b })
      this.halls.set(b, { shop, entry: rear, exit: front, to: a })
    }
  }

  /** A binary heap with a single entry per square. A shortcut only
   * needs to bubble towards the front, never to be inserted twice. */
  private offer(i: number, from: number, time: number): void {
    if (this.slot[i] === -1 || this.slot[i] && this.time[i]! <= time) return
    this.prev[i] = from
    this.time[i] = time
    const k = i % AREA, u = Math.abs(this.x - east(k)), v = Math.abs(this.z - south(k))
    const rank = time + (Math.max(u, v) * 10 + Math.min(u, v) * 4) * (i < AREA ? 3 : 1)
    this.score[i] = rank
    let p = this.slot[i] || ++this.count
    while (p > 1) {
      const j = this.queue[p >> 1]!
      if (this.score[j]! <= rank) break
      this.queue[p] = j
      this.slot[j] = p
      p >>= 1
    }
    this.queue[p] = i
    this.slot[i] = p
  }

  private take(): number {
    const i = this.queue[1]!, end = this.queue[this.count--]!
    this.slot[i] = -1
    if (!this.count) return i
    let p = 1
    while (2 * p <= this.count) {
      let q = p * 2
      if (q < this.count && this.score[this.queue[q + 1]!]! < this.score[this.queue[q]!]!) ++q
      const j = this.queue[q]!
      if (this.score[j]! >= this.score[end]!) break
      this.queue[p] = j
      this.slot[j] = p
      p = q
    }
    this.queue[p] = end
    this.slot[end] = p
    return i
  }

  find(at: Point, to: Point, mode: Mode, ferry: boolean): Leg[] {
    const { foot } = this.plan, road = mode === 'drive' ? this.plan.roadTo(to) : this.plan.road
    let start = nearest(at, mode === 'walk' ? foot : road, mode !== 'walk')
    const finish = nearest(to, mode === 'drive' ? road : foot)
    if (start < 0 || finish < 0) return []
    // A one-metre grid can miss a whole alley. The closest pavement
    // can be on the far side of the wall. Try the nearest clear exit
    // before falling back to a bearing when every exit is blocked.
    const { walkOut } = this.plan
    if (mode === 'walk' && walkOut && Math.hypot(east(start) - at.x, south(start) - at.z) > 1.6 &&
      !walkOut(at, { x: east(start), z: south(start) })) {
      const exit = nearest(at, foot, false, p => walkOut(at, p))
      if (exit >= 0) start = exit
    }
    const goal = mode === 'drive' ? finish + AREA : finish
    this.x = east(finish)
    this.z = south(finish)
    this.count = 0
    this.slot.fill(0)
    this.offer(mode === 'walk' ? start : start + AREA, -1, 0)
    // Either door can already be beside a faster footpath. Don't make
    // the driver pull out into the road just to turn around and park.
    if (mode === 'park') {
      for (let x = Math.ceil(at.x - 2.1); x <= at.x + 2.1; ++x) for (let z = Math.ceil(at.z - 2.1); z <= at.z + 2.1; ++z) {
        const i = cell(x, z)
        if (foot[i] && Math.hypot(x - at.x, z - at.z) <= 2.1) this.offer(i, -1, 60)
      }
    }
    while (this.count) {
      const i = this.take()
      if (i === goal) {
        const legs = this.trace(i, road)
        if (mode === 'park' && legs[0]!.by === 'walk') legs.unshift({ x: at.x, z: at.z, by: 'drive' })
        return legs
      }
      const car = i >= AREA, k = car ? i - AREA : i, time = this.time[i]!
      const map = car ? road : foot
      if (car && mode === 'park' && foot[k]) this.offer(k, i, time + 60)
      if (ferry && !car && (k === QUAY || k === MARKET)) this.offer(k === QUAY ? MARKET : QUAY, i, time + (SOUTH - NORTH + 2) * 30)
      // Let a pedestrian cut through a shop. Allow time to open the
      // three doors, so a clear pavement still wins for a short detour.
      const hall = !car && this.halls.get(k)
      if (hall && hall.shop.open()) {
        const length = Math.hypot(east(k) - east(hall.to), south(k) - south(hall.to))
        this.offer(hall.to, i, time + Math.round(30 * (length + 16)))
      }
      const northbound = car && oneWay(east(k), south(k))
      for (let j = 0; j < 8; ++j) {
        const step = STEPS[j]!, cost = map[k + step]
        if (!cost || this.slot[i + step] === -1) continue
        if (j >= 4 && !this.plan.diagonal(map, k, STEPS[j - 4]!, STEPS[(j - 3) % 4]!)) continue
        if (northbound && step > 1) continue
        const price = car ? cost : cost * 3
        this.offer(i + step, i, time + (j < 4 ? price : Math.round(price * 1.4)))
      }
    }
    return []
  }

  /** Cross each square touched by a straight line. Keep the shortcut
   * only if it stays on comparable terrain and clears every corner. */
  private straight(a: number, b: number, road: Uint8Array): boolean {
    const car = a >= AREA, map = car ? road : this.plan.foot
    let k = a % AREA
    const end = b % AREA, x = east(end) - east(k), z = south(end) - south(k)
    const dx = Math.sign(x), dz = Math.sign(z) * STRIDE, w = Math.abs(x), h = Math.abs(z)
    const oblique = w && h && w !== h, tight = car ? TIGHT.drive : TIGHT.walk
    let u = 1, v = 1, cost = 0, at = 0
    while (k !== end) {
      // An oblique shortcut can miss a cell's centre by half a metre.
      // Where we don't have that room, keep the centre-to-centre steps.
      if (oblique && map[k] === tight) return false
      const col = u * h, row = v * w
      const next = col <= row ? u / (2 * w) : v / (2 * h)
      cost += (next - at) * map[k]!
      if (col === row && !this.plan.diagonal(map, k, dx, dz)) return false
      if (car && dz > 0 && col >= row && oneWay(east(k), south(k))) return false
      if (col <= row) { k += dx; u += 2 }
      if (col >= row) { k += dz; v += 2 }
      if (!map[k]) return false
      at = next
    }
    if (oblique && map[end] === tight) return false
    cost += (1 - at) * map[end]!
    return Math.hypot(w, h) * cost * (car ? 1 : 3) <= (this.time[b]! - this.time[a]!) * 1.05
  }

  /** Remove the staircase of grid turns without cutting across water,
   * the parking spot or a closed door at the very end of the path. */
  private trace(i: number, road: Uint8Array): Leg[] {
    const chain: number[] = []
    while (i >= 0) {
      chain.push(i)
      i = this.prev[i]!
    }
    chain.reverse()
    const legs: Leg[] = []
    for (let j = 0; j < chain.length;) {
      const k = chain[j]!, square = k % AREA
      const prior = chain[j - 1]
      const hall = prior !== undefined ? this.halls.get(prior) : undefined
      const sailed = prior === MARKET && k === QUAY || prior === QUAY && k === MARKET
      const by = k >= AREA ? 'drive' : sailed ? 'ferry' : 'walk'
      const leg: Leg = { x: east(square), z: south(square), by }
      if (hall?.to === k) { leg.by = 'hall'; leg.hall = hall }
      legs.push(leg)
      let end = j
      while (end + 1 < chain.length && Math.abs(chain[end + 1]! - chain[end]!) <= STRIDE + 1 &&
        this.halls.get(chain[end]!)?.to !== chain[end + 1]) ++end
      while (end > j + 1 && !this.straight(k, chain[end]!, road)) --end
      j = Math.max(end, j + 1)
    }
    return legs
  }
}
