import { clamp, type Rng } from '../core/math.ts'
import { ITEMS } from '../world/rooms/items.ts'
import type { Suite } from '../world/shell.ts'

/** A place to stand and a way to face. Across from the middle of the room, back from its front wall. */
export interface Spot { x: number; z: number; yaw: number }
interface Box { x: number; z: number; w: number; d: number }

/** Room taken up by somebody's shoulders, and by the walls. */
const SHOULDERS = 0.27, WALLS = 0.42, LEAN = WALLS + 0.2

/** Where there is room to walk about in a room. */
export class Floor {
  private readonly taken: Box[]
  private readonly open: Spot[] = []
  private readonly suite: Suite

  constructor(s: Suite) {
    this.suite = s
    this.taken = s.goods.map(({ put }) => {
      const [hx, , hz] = ITEMS[put.key].half, c = Math.abs(Math.cos(put.turn)), k = Math.abs(Math.sin(put.turn))
      return { x: put.x, z: put.z, w: c * hx + k * hz + SHOULDERS, d: k * hx + c * hz + SHOULDERS }
    })
    // Visitors need to get through. Keep even the customers queuing to one side.
    if (s.through) {
      this.taken.push({ x: s.doorX, z: s.deep / 2, w: .9, d: s.deep / 2 })
      const side = s.front ? 1 : -1, latch = s.doorX + side * 1.1
      this.taken.push({ x: latch, z: s.front ? 0 : s.deep, w: .63, d: 2.15 })
      // Reaching round the other end puts a shoulder beyond the aisle.
      // Leave standing room there even for a resident at a workstation.
      this.taken.push({ x: s.doorX - side * .47, z: s.front ? 1.91 : s.deep - 1.91, w: .62, d: .62 })
      if (!s.front) this.taken.push({ x: latch, z: 0, w: .5, d: 1.9 })
    } else {
      // A visitor pulling the leaf takes a side step by the lever,
      // then steps back past the open end to pull it shut again.
      const z = s.front ? s.deep : 0
      this.taken.push({ x: s.doorX, z, w: .93, d: 2.26 },
        { x: s.doorX + (s.front ? .8 : -.8), z, w: .61, d: 1.65 })
    }
    for (let x = -s.w / 2 + WALLS + 0.1; x < s.w / 2 - WALLS; x += 0.45) for (let z = WALLS + 0.25; z < s.deep - WALLS; z += 0.45) if (this.empty(x, z)) this.open.push({ x, z, yaw: 0 })
  }
  private empty(x: number, z: number): boolean {
    return this.taken.every((b) => Math.abs(x - b.x) > b.w || Math.abs(z - b.z) > b.d)
  }

  /** Back away from the aisle. Leave the door swing clear and a
   * straight walk back to the job, even if interrupted mid-stride. */
  aside(from: { x: number; z: number }, job: Spot): number | null {
    const { w, doorX, through, shop } = this.suite
    const side = Math.sign(from.x - doorX)
    if (!through || !side || !this.empty(from.x, from.z)) return null
    // No partition between bays on a shop floor. A sweep of the
    // person's whole body checks stock and shoppers in the next bay.
    const edge = shop ? w / 2 - .08 : Math.min(w / 2 - .53, side * doorX + 1.68)
    for (let x = Math.min(edge, side * from.x + .95); x > side * from.x + .13; x -= .08) {
      const to = { x: side * x, z: from.z }
      if (this.empty(to.x, to.z) && this.clear(from, to) && this.clear(to, job)) return to.x
    }
    return null
  }

  /** Room to lean over the work. Clamping to the wall alone can put the
   * worker inside an appliance, with their coat hanging out in the hall. */
  keep(p: { x: number; z: number }): { x: number; z: number } | null {
    const { w, deep } = this.suite, side = w / 2 - LEAN
    const x = clamp(p.x, -side, side), z = clamp(p.z, LEAN, deep - LEAN)
    if (this.empty(x, z)) return { x, z }
    let best: Spot | null = null, distance = Infinity
    for (const q of this.open) {
      if (Math.abs(q.x) > side || q.z > deep - LEAN) continue
      const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2
      if (d < distance) { best = q; distance = d }
    }
    return best && { x: best.x, z: best.z }
  }
  /** Whether somebody could walk straight from one to the other. */
  clear(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2), left = Math.min(a.x, b.x) - 1e-6, right = Math.max(a.x, b.x) + 1e-6, near = Math.min(a.z, b.z) - 1e-6, far = Math.max(a.z, b.z) + 1e-6
    for (const t of this.taken) {
      const w = t.w - 0.1, d = t.d - 0.1
      // most of the furniture is nowhere near, and this is asked thousands of times whenever the town is put back
      if (t.x - w > right || t.x + w < left || t.z - d > far || t.z + d < near) continue
      // the ends may be right up against something: that is usually why they are going there
      for (let i = 1; i < n; i++) {
        const k = i / n
        if (Math.abs(a.x + (b.x - a.x) * k - t.x) < w && Math.abs(a.z + (b.z - a.z) * k - t.z) < d) return false
      }
    }
    return true
  }
  any(r: Rng): Spot | null {
    const p = this.open[r.int(0, this.open.length - 1)]
    return p ? { ...p, yaw: r.range(-Math.PI, Math.PI) } : null
  }
  /** Up to `n` places at arm's length from each other. */
  some(r: Rng, n: number): Spot[] {
    const out: Spot[] = []
    for (let i = 0; i < 30 && out.length < n; i++) {
      const p = this.any(r)
      if (p && out.every((q) => Math.hypot(p.x - q.x, p.z - q.z) > 0.95)) out.push(p)
    }
    return out
  }
  /** Two people, face to face. */
  pair(r: Rng): [Spot, Spot] | null {
    for (let i = 0; i < 20; i++) {
      const a = this.any(r)
      if (!a) return null
      const b = this.open.find((q) => { const d = Math.hypot(q.x - a.x, q.z - a.z); return d > 0.85 && d < 1.35 })
      // z runs away from the street, and the street is what yaw is measured from
      if (b) return [{ ...a, yaw: this.suite.yaw + Math.atan2(b.x - a.x, a.z - b.z) }, { ...b, yaw: this.suite.yaw + Math.atan2(a.x - b.x, b.z - a.z) }]
    }
    return null
  }
  /** At the window, looking out. */
  window(r: Rng): Spot | null {
    if (this.suite.through) return null
    const { front, deep, yaw } = this.suite, z = front ? 0.72 : deep - 0.68
    for (let i = 0; i < 6; i++) {
      const side = Math.min(0.8, this.suite.w / 2 - WALLS), x = r.range(-side, side)
      if (this.empty(x, z)) return { x, z, yaw: front ? yaw : yaw + Math.PI }
    }
    return null
  }
}
