import type { Rng } from '../core/math.ts'
import { ITEMS } from '../world/rooms/items.ts'
import type { Suite } from '../world/shell.ts'

/** A place to stand and a way to face. Across from the middle of the room, back from its front wall. */
export interface Spot { x: number; z: number; yaw: number }
interface Box { x: number; z: number; w: number; d: number }

/** Room taken up by somebody's shoulders, and by the walls. */
const SHOULDERS = 0.27, WALLS = 0.42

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
    for (let x = -s.w / 2 + WALLS + 0.1; x < s.w / 2 - WALLS; x += 0.45) for (let z = WALLS + 0.25; z < s.deep - WALLS; z += 0.45) if (this.empty(x, z)) this.open.push({ x, z, yaw: 0 })
  }
  private empty(x: number, z: number): boolean {
    return this.taken.every((b) => Math.abs(x - b.x) > b.w || Math.abs(z - b.z) > b.d)
  }

  /** Not through the wall. */
  keep(p: { x: number; z: number }): { x: number; z: number } {
    const { w, deep } = this.suite, side = w / 2 - WALLS
    return { x: Math.min(side, Math.max(-side, p.x)), z: Math.min(deep - WALLS, Math.max(WALLS + 0.2, p.z)) }
  }
  /** Whether somebody could walk straight from one to the other. */
  clear(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2)
    // the ends may be right up against something: that is usually why they are going there
    for (let i = 1; i < n; i++) {
      const k = i / n, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k
      if (this.taken.some((t) => Math.abs(x - t.x) < t.w - 0.1 && Math.abs(z - t.z) < t.d - 0.1)) return false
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
    const { front, deep, yaw } = this.suite, z = front ? 0.72 : deep - 0.68
    for (let i = 0; i < 6; i++) {
      const x = r.range(-0.8, 0.8)
      if (this.empty(x, z)) return { x, z, yaw: front ? yaw : yaw + Math.PI }
    }
    return null
  }
}
