import type { Rng } from '../core/math.ts'
import { RAPIER, type Physics } from '../physics/physics.ts'
import { BAKERY_ZEBRA, BORDER, GLASSWORKS, newRoad } from '../world/layout.ts'
import { deckAt } from '../world/city/avenues.ts'
import { terrain } from '../world/city/terrain.ts'
import { apronHeight, KERB, paved } from '../world/ground.ts'
import type { Building } from '../world/building.ts'

/** The street walkers can turn faster than their occasional obstacle rays.
 * Keep their shoulders outside shopfronts while they turn, even in a panic.
 * All blocks in the street plan face one of the four compass directions. */
export class Frontages {
  private readonly blocks: { left: number; right: number; front: number; back: number; structure: { readonly standing: number | boolean } }[]

  constructor(buildings: readonly Building[], shop?: { readonly standing: boolean }) {
    this.blocks = buildings.filter(b => !b.spec.base).map(({ spec, shell, structure }) => {
      const [a, , b] = shell.to(-spec.w / 2, 0, 0)
      const [c, , d] = shell.to(spec.w / 2, 0, -spec.d)
      return { left: Math.min(a, c) - 0.28, right: Math.max(a, c) + 0.28,
        front: Math.min(b, d) - 0.28, back: Math.max(b, d) + 0.28, structure }
    })
    if (shop) {
      const { x, z, halfWidth: w, halfDepth: d } = GLASSWORKS
      this.blocks.push({ left: x - w - .38, right: x + w + .38, front: z - d - .38, back: z + d + .38, structure: shop })
    }
  }

  /** Turn along the kerb before the next stride would carry them through a wall. */
  along(x: number, z: number, yaw: number, facing: number, distance: number): number | null {
    const dx = Math.sin(yaw), dz = Math.cos(yaw), ahead = Math.min(0.8, distance)
    const u = x + ahead * dx, v = z + ahead * dz
    for (const b of this.blocks) {
      if (u < b.left || u > b.right || v < b.front || v > b.back || !b.structure.standing) continue
      // A goal behind the wall can pass from left to right in a single
      // stride. Favour the tangent they're already running along.
      if (x <= b.left || x >= b.right) return dz + Math.cos(facing) * 0.82 < 0 ? Math.PI : 0
      if (z <= b.front || z >= b.back) return dx + Math.sin(facing) * 0.82 < 0 ? -Math.PI / 2 : Math.PI / 2
    }
    return null
  }

  crosses(x: number, z: number, u: number, v: number): boolean {
    for (const b of this.blocks) {
      if (u <= b.left || u >= b.right || v <= b.front || v >= b.back || !b.structure.standing) continue
      if (x <= b.left || x >= b.right || z <= b.front || z >= b.back) return true
    }
    return false
  }
}

interface Corner { x: number; z: number; next: number[] }

/** Look a shoulder's width apart across the avenue pavements. A longer
 * stride along them is fine, but could miss the way between a bench
 * and a lamp post and send the whole street to the opposite kerb. */
type Patch = readonly [x0: number, x1: number, z0: number, z1: number, dx: number, dz: number]
const PATCHES: readonly Patch[] = [
  ...([-1, 1] as const).flatMap((e) => [
    [e * 5.55, e * 8.6, -2, 45, .8, 1.5], [e * 5.55, e * 8.7, -39.5, -12.6, .8, 1.5],
    [e * 9, e * 30, -12.5, -13.9, 1.4, 1.4],
  ] as const),
  [-34, 34, -96, -41, 3.6, 3.6],
]
/** Painted on the road, for all the good it does. */
const ZEBRAS: readonly (readonly [number, number, number, number])[] = [
  [-6.2, BAKERY_ZEBRA, 6.2, BAKERY_ZEBRA], [-6.4, -2, 6.4, -2],
  [-6.4, -3, -6.8, -12.7], [6.4, -3, 6.8, -12.7],
]

export const onRoad = (x: number, z: number): boolean => (Math.abs(x) < 4.95 && z > -40 && z < 47) || (z > -12.05 && z < -3.95 && Math.abs(x) < BORDER.end) || newRoad(x, z)
/** Road, pavement, or grass. */
export const groundAt = (x: number, z: number, y = Infinity): number => apronHeight(x, z) ?? terrain(x, z) + deckAt(x, z, y) + (onRoad(x, z) ? 0.02 : paved(x, z) ? KERB : 0)
const DOWN = { x: 0, y: 0, z: 0, w: 1 }, WAIST = 0.85

/** Works out for itself where people can walk, by trying. */
export class Pavement {
  readonly corners: Corner[] = []
  private readonly physics: Physics
  private readonly ball = new RAPIER.Ball(0.34)

  constructor(physics: Physics) {
    this.physics = physics
    const all: Corner[] = [], add = (x: number, z: number): number => all.push({ x, z, next: [] }) - 1
    const join = (i: number, j: number): void => { all[i]?.next.push(j); all[j]?.next.push(i) }
    for (const [x0, x1, z0, z1, dx, dz] of PATCHES) {
      const nx = Math.max(1, Math.round(Math.abs(x1 - x0) / dx)), nz = Math.max(1, Math.round(Math.abs(z1 - z0) / dz))
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
        const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz
        if (!physics.world.intersectionWithShape({ x, y: WAIST, z }, DOWN, this.ball, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS)) add(x, z)
      }
    }
    const zebras = ZEBRAS.map(([x0, z0, x1, z1]) => [add(x0, z0), add(x1, z1)] as const)
    all.forEach((a, i) => {
      for (let j = i + 1; j < all.length; j++) {
        const b = all[j]
        if (b && Math.hypot(b.x - a.x, b.z - a.z) < (a.z < -41 ? 5.3 : 2.3) && this.clear(a, b)) join(i, j)
      }
    })
    for (const [i, j] of zebras) join(i, j)
    // only the part of town that hangs together
    const seen = new Set<number>()
    let most: number[] = []
    all.forEach((_, i) => {
      if (seen.has(i)) return
      const part = [i]
      seen.add(i)
      for (let k = 0; k < part.length; k++) for (const n of all[part[k] ?? 0]?.next ?? []) if (!seen.has(n)) {
        seen.add(n)
        part.push(n)
      }
      if (part.length > most.length) most = part
    })
    const now = new Map(most.map((old, i) => [old, i]))
    for (const old of most) {
      const c = all[old]
      if (c) this.corners.push({ x: c.x, z: c.z, next: c.next.map((n) => now.get(n) ?? 0) })
    }
  }

  /** Nothing in the way, apart from other people. */
  clear(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
    for (let i = 0; i <= 8; i++) if (onRoad(a.x + ((b.x - a.x) * i) / 8, a.z + ((b.z - a.z) * i) / 8)) return false
    const d = Math.hypot(b.x - a.x, b.z - a.z)
    if (d < 0.01) return true
    return this.physics.world.castShape({ x: a.x, y: WAIST, z: a.z }, DOWN, { x: (b.x - a.x) / d, y: 0, z: (b.z - a.z) / d }, this.ball, 0, d, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS) === null
  }

  corner(i: number): Corner {
    const c = this.corners[i]
    if (!c) throw new Error('No such corner')
    return c
  }
  any(r: Rng): number {
    return r.int(0, this.corners.length - 1)
  }
  /** Somewhere worth walking to from here, but not all day. */
  near(r: Rng, from: number, far: number): number {
    const a = this.corner(from)
    let to = from
    for (let i = 0; i < 12; i++) {
      to = this.any(r)
      const b = this.corner(to), d = Math.hypot(b.x - a.x, b.z - a.z)
      if (d < far && d > 5) break
    }
    return to
  }
  nearest(x: number, z: number): number {
    let best = 0, near = Infinity
    this.corners.forEach((c, i) => {
      const d = Math.hypot(c.x - x, c.z - z)
      if (d < near) [best, near] = [i, d]
    })
    return best
  }
  /** Shortest way, in corners, cutting off as many of them as can be cut. */
  route(from: number, to: number, pass?: (a: Corner, b: Corner) => boolean): number[] {
    const back = new Map<number, number>([[from, -1]]), queue = [from]
    for (let k = 0; k < queue.length && !back.has(to); k++) {
      const at = queue[k] ?? 0
      for (const n of this.corner(at).next) if (!back.has(n)) {
        if (pass && !pass(this.corner(at), this.corner(n))) continue
        back.set(n, at)
        queue.push(n)
      }
    }
    if (!back.has(to)) return []
    const way: number[] = []
    for (let i = to; i !== from && i >= 0; i = back.get(i) ?? -1) way.unshift(i)
    const out: number[] = []
    let at = from
    while (way.length) {
      let k = Math.min(9, way.length - 1)
      while (k > 0) {
        const a = this.corner(at), b = this.corner(way[k] ?? to)
        if (this.clear(a, b) && (!pass || pass(a, b))) break
        k--
      }
      at = way[k] ?? to
      out.push(at)
      way.splice(0, k + 1)
    }
    return out
  }
}
