import type { Shape, Thing } from '../physics/thing.ts'
import { DECK, EAST, LIGHT, NORTH, SOUTH, WHARF, shallows } from '../world/harbour/chart.ts'
import { BORDER, CROSS, CUSTOMS, LOOP, PETROL, REPAIRS, SPURS, STUDIO, YARD, fromLoop, newRoad } from '../world/layout.ts'
import { DEPTH, LENGTH, reach } from '../world/city/extent.ts'
import { fromPath, highlands, terrain } from '../world/city/terrain.ts'
import { BRIDGES, crossing, deckAt, inRiver, kerb, RIVER } from '../world/city/avenues.ts'
import { depots } from '../world/fuel/locations.ts'
import { workshops } from '../world/garage/locations.ts'
import { PLANS } from '../world/plans.ts'

/** A one-metre town plan. Leave a band of impassable cells on every
 * side so even diagonal steps have an address in the array. */
const X = Math.ceil(STUDIO.rx) + 2, Z = DEPTH + 2
export const STRIDE = 2 * X + LENGTH + 1, AREA = STRIDE * (2 * Z + 1)
export const cell = (x: number, z: number): number => x + X + (z - STUDIO.z + Z) * STRIDE
export const east = (i: number): number => i % STRIDE - X
export const south = (i: number): number => Math.floor(i / STRIDE) - Z + STUDIO.z
export const STEPS = [-STRIDE, 1, STRIDE, -1, 1 - STRIDE, 1 + STRIDE, -1 + STRIDE, -1 - STRIDE]
export const TIGHT = { walk: 18, drive: 48 }
export interface Point { x: number; z: number }
/** Sweep the uncharted part of the first step from a live walker. */
export type WalkOut = (from: Point & { y?: number }, to: Point) => boolean

const driveways = [...depots, ...workshops]
const STEP = .29, HEAD = 1.86

/** Clip the four edges of a tilted box to the height a person occupies.
 * Its feet can be well away from its centre, and the upper end can
 * project over a perfectly good passage. Depth is along local Z. */
function atStreet(y: number, h: number, d: number, pitch: number) {
  const s = Math.sin(pitch), c = Math.cos(pitch)
  let near = Infinity, far = -Infinity
  const include = (z: number) => { near = Math.min(near, z); far = Math.max(far, z) }
  const edge = (mid: number, z: number, rise: number, run: number) => {
    if (mid + Math.abs(rise) <= STEP || mid - Math.abs(rise) > HEAD) return
    if (!rise) { include(z - run); include(z + run); return }
    for (const cut of [STEP, HEAD]) include(z + run * Math.max(-1, Math.min(1, (cut - mid) / rise)))
  }
  for (const side of [-1, 1]) {
    edge(y - side * d * s, side * d * c, h * c, h * s)
    edge(y + side * h * c, side * h * s, -d * s, d * c)
  }
  return near > far ? null : { shift: (near + far) / 2, half: (far - near) / 2 }
}

/** Keep directions on the quays, the slipways and the lighthouse pier.
 * Feet can wade in the channel, but the piers are too high to climb. */
function pier(x: number, z: number): boolean {
  return (x === -WHARF && z >= LIGHT.z) || (x === WHARF && z >= -190) ||
    (Math.abs(x) === 34 && (z < NORTH + 5 || z > SOUTH - 5)) ||
    (x - LIGHT.x) ** 2 + (z - LIGHT.z) ** 2 < (LIGHT.base - .4) ** 2
}

/** Travel cost on foot or at the wheel. Zero means no route through
 * that square. Buildings are solid on a street map, even with the doors
 * open. A visit hands off to the existing floor plan at the threshold. */
export class Survey {
  readonly foot = new Uint8Array(AREA)
  readonly road = new Uint8Array(AREA)
  readonly walkOut?: WalkOut
  private readonly corner = new Uint8Array(AREA)
  private driveway?: Uint8Array
  private yard?: Point
  private workshop?: Uint8Array
  private forecourt?: Uint8Array
  private pumps?: Uint8Array

  constructor(things: readonly Thing[], walkOut?: WalkOut) {
    this.walkOut = walkOut
    for (let z = 1; z < 2 * Z; ++z) {
      const b = z - Z + STUDIO.z
      for (let a = 1 - X; a < LENGTH + X; ++a) {
        if (reach(a, b) >= .99) continue
        const i = cell(a, b), x = Math.abs(a)
        if (a > 107) {
          if (inRiver(a) && !crossing(b)) continue
          if (highlands(a, b)) {
            // Prefer the switchbacks to a scramble. A road route can
            // still lead people back to town from a gentle hillside.
            const dx = terrain(a + .5, b) - terrain(a - .5, b)
            const dz = terrain(a, b + .5) - terrain(a, b - .5)
            const rise = dx * dx + dz * dz
            if (rise > .8) continue
            this.corner[i] = 1
            this.foot[i] = fromPath(a, b) < 1.32 ? 10 : 19
            if (rise < .12) this.road[i] = 55
            continue
          }
          const edge = kerb(a, b)
          this.corner[i] = +(!inRiver(a + .5) || crossing(b + .5))
          this.foot[i] = edge <= 0 ? 14 : 10
          this.road[i] = edge < -1.4 ? 10 : edge <= 0 ? 15 : 45
          continue
        }
        if (shallows(a, b)) {
          if (pier(a, b)) this.foot[i] = 10
          continue
        }
        const main = x < 5 && b > -40 && b < 47
        this.corner[i] = +!shallows(a + .5, b + .5)
        const cross = Math.abs(b - CROSS) < 4.2 && x < BORDER.portal
        const lane = main || cross || newRoad(a, b)
        this.foot[i] = lane ? 14 : 10
        if (lane) {
          // Favour the middle of wide roads over clipping every kerb.
          const ring = fromLoop(a, b)
          const edge = main && x >= 3 || cross && Math.abs(b - CROSS) >= 3 || ring > LOOP.half - 1.5 && ring < LOOP.half
          this.road[i] = edge ? 15 : 10
        } else if (b >= -154) {
          this.road[i] = x < 35 && b < -39 && b > -97 ? 16 : 45
        }
      }
    }
    // This is a map of the upper road. A pier or a towpath wall below
    // the bridge must never cut a lane or its two pavements in half.
    for (const z of BRIDGES) for (const e of [-1, 1])
      this.block(RIVER.x, z + e * 6.3, RIVER.span + RIVER.ramp, .17, 0)
    for (const s of PLANS) if (!s.base) this.block(s.x - Math.sin(s.ry) * s.d / 2, s.z - Math.cos(s.ry) * s.d / 2, s.w / 2, s.d / 2, s.ry)
    // Mark the original parking bays and street furniture. Moving traffic
    // and people aren't obstacles on a printed plan.
    for (const { spec } of things) {
      if (spec.offstage || spec.nature === 'moved') continue
      for (const shape of spec.shapes) this.fixture(shape, spec.at, spec.ry ?? 0)
    }
    this.connected(this.foot)
    this.connected(this.road)
  }

  /** Follow a service lane into the workshop or pumps only for that
   * destination. Other journeys keep the ordinary cost of crossing a
   * forecourt, so you can drive out without sending traffic through it. */
  roadTo(to: Point): Uint8Array {
    if (to.x > RIVER.x) {
      const stop = driveways.find(s => s.x === to.x && s.z === to.z)
      if (!stop) return this.road
      // A search consumes the costs synchronously. Reuse one buffer for
      // every drive on the east bank without changing the through roads.
      const lane = this.driveway ??= new Uint8Array(AREA)
      if (this.yard !== stop) {
        lane.set(this.road)
        const reach = stop.drive ?? 18
        for (let z = Math.ceil(stop.z - reach); z <= stop.z + reach; ++z) {
          const k = cell(stop.x, z)
          if (lane[k] === 45) lane[k] = 10
        }
        this.yard = stop
      }
      return lane
    }
    if (to.x === PETROL.x && to.z === PETROL.z) {
      if (this.pumps) return this.pumps
      const lane = this.road.slice()
      for (let z = PETROL.z; z < CROSS; z++) {
        const i = cell(PETROL.x, z)
        if (lane[i] === 45) lane[i] = 10
      }
      return this.pumps = lane
    }
    if (to.x === CUSTOMS.x && to.z === CUSTOMS.z) {
      if (this.workshop) return this.workshop
      const lane = this.road.slice(), back = Math.round(REPAIRS.z + REPAIRS.turn)
      const paint = (i: number) => { if (lane[i] === 45) lane[i] = 10 }
      for (let z = back; z < LOOP.south; z++) paint(cell(CUSTOMS.x, z))
      for (let x = -SPURS.south; x < CUSTOMS.x; x++) paint(cell(x, back))
      return this.workshop = lane
    }
    if (to.x !== REPAIRS.x || to.z !== REPAIRS.z) return this.road
    if (this.forecourt) return this.forecourt
    const lane = this.road.slice(), back = Math.round(REPAIRS.z + REPAIRS.turn)
    const paint = (i: number) => { if (lane[i] === 45) lane[i] = 10 }
    for (let z = Math.ceil(YARD); z <= back; z++) paint(cell(REPAIRS.x, z))
    for (let x = -SPURS.south; x < REPAIRS.x; x++) paint(cell(x, back))
    return this.forecourt = lane
  }

  /** A walker can pass through a diagonal gap between a post and a
   * crate. Check the space halfway between the four cell centres.
   * A car needs room for both bumpers as it turns. */
  diagonal(map: Uint8Array, i: number, dx: number, dz: number): boolean {
    if (map[i + dx] && map[i + dz]) return true
    return map === this.foot && !!this.corner[i + Math.min(0, dx) + Math.min(0, dz)]
  }

  /** Discard enclosed yards and gaps between fixtures. A pin near a
   * wall should snap to the pavement, never to an unreachable pocket. */
  private connected(map: Uint8Array): void {
    const open = new Int32Array(AREA), seen = new Uint8Array(AREA)
    open[0] = cell(0, CROSS)
    seen[open[0]] = 1
    const steps = map === this.foot ? 8 : 4
    for (let i = 0, n = 1; i < n; i++) for (let s = 0; s < steps; ++s) {
      const k = open[i]!, j = k + STEPS[s]!
      if (!map[j] || seen[j]) continue
      if (s >= 4 && !this.diagonal(map, k, STEPS[s - 4]!, STEPS[(s - 3) % 4]!)) continue
      open[n++] = j
      seen[j] = 1
    }
    for (let i = 0; i < AREA; ++i) if (!seen[i]) map[i] = 0
  }

  private fixture(s: Shape, at: readonly [number, number, number], yaw: number): void {
    if (s.kind === 'mesh') return
    let u = 0, y = 0, v = 0, w: number, h: number, d: number
    if (s.kind === 'hull') {
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
      for (const p of s.points) {
        x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); z0 = Math.min(z0, p.z)
        x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); z1 = Math.max(z1, p.z)
      }
      u = (x1 + x0) / 2; y = (y1 + y0) / 2; v = (z1 + z0) / 2
      w = (x1 - x0) / 2; h = (y1 - y0) / 2; d = (z1 - z0) / 2
    } else {
      if (s.at) [u, y, v] = s.at
      if (s.kind === 'box') {
        if (s.treads || s.rx && s.half[1] <= .13) return
        ;[w, h, d] = s.half
      } else {
        w = h = d = s.r
        if (s.kind === 'post') {
          if (s.axis === 'x') w = s.h / 2
          else if (s.axis === 'z') d = s.h / 2
          else h = s.h / 2
        }
      }
    }
    const sn = Math.sin(yaw), cs = Math.cos(yaw)
    const x = at[0] + u * cs + v * sn, z = at[2] + v * cs - u * sn
    // Allow for the raised stone wharves and the ramps up to them.
    const base = z < SOUTH + 5 && Math.abs(x) < EAST + 5 ? DECK : 0
    y += at[1] - base - terrain(x, z)
    const angle = yaw + (s.kind === 'box' ? s.ry ?? 0 : 0)
    if (s.kind === 'box' && s.rx) {
      const strip = atStreet(y, h, d, s.rx)
      if (strip) this.block(x + strip.shift * Math.sin(angle), z + strip.shift * Math.cos(angle), w, strip.half, angle)
      return
    }
    if (y + h <= STEP || y - h > HEAD + deckAt(x, z)) return
    this.block(x, z, w, d, angle, y + h)
  }

  private block(x: number, z: number, w: number, d: number, yaw: number, top = Infinity): void {
    const s = Math.sin(yaw), c = Math.cos(yaw)
    const dx = Math.abs(w * c) + Math.abs(d * s) + 1.7
    const dz = Math.abs(w * s) + Math.abs(d * c) + 1.7
    const right = Math.min(LENGTH + X, x + dx), bottom = Math.min(Z + STUDIO.z, z + dz)
    for (let b = Math.max(STUDIO.z - Z, Math.ceil(z - dz)); b <= bottom; ++b) {
      for (let a = Math.max(-X, Math.ceil(x - dx)); a <= right; ++a) {
        if (top <= RIVER.high && top < deckAt(a, b)) continue
        const along = (a - x) * c - (b - z) * s, across = (a - x) * s + (b - z) * c
        const u = Math.abs(along) - w, v = Math.abs(across) - d
        const gap = Math.max(u, v), i = cell(a, b)
        if (Math.abs(along + (c - s) / 2) < w + .53 && Math.abs(across + (s + c) / 2) < d + .53) this.corner[i] = 0
        if (gap < .53) this.foot[i] = 0
        else if (gap < 1 && this.foot[i]) this.foot[i] = TIGHT.walk
        if (gap < 1.37) this.road[i] = 0
        else if (gap < 1.63 && this.road[i]) this.road[i] = TIGHT.drive
      }
    }
  }
}
