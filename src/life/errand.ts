import * as THREE from 'three'
import { damp } from '../core/math.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import { reach } from '../world/layout.ts'
import { onRoad, type Pavement } from './pavement.ts'
import type { Post } from './post.ts'

export interface Point { x: number; z: number }
export const gap = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z)
const upright = { x: 0, y: 0, z: 0, w: 1 }, shoulders = new RAPIER.Capsule(.478, .282)
const from = new THREE.Vector3(), dir = new THREE.Vector3()

/** Join a real position to the pavement network, including when a fall
 * has left somebody on the wrong side of a car or a row of stalls. */
export function clear(site: Site, a: Point, b: Point, stepping = false, opening?: Thing): boolean {
  const d = gap(a, b)
  if (d < .0001) return true
  from.set(a.x, .995, a.z)
  dir.set((b.x - a.x) / d, 0, (b.z - a.z) / d)
  // Plan around a spectator as well as stopping short on the next
  // stride. Check the whole shortcut, even if both ends are clear.
  const visitor = site.events.pedestrian()?.pos
  if (visitor && Math.abs(visitor.y - from.y) < 1.38) {
    const x = visitor.x - a.x, z = visitor.z - a.z
    const along = Math.min(d, x * dir.x + z * dir.z)
    // Someone getting up close to Gary can still step away.
    if (along > 0 && Math.hypot(x - along * dir.x, z - along * dir.z) < .73) return false
  }
  const flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
  // Plan around fixtures. A driver can arrive between two strides.
  if (!stepping) return !site.physics.world.castShape(from, upright, dir, shoulders, 0, d, false,
    flags | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC, undefined, undefined, opening?.body)
  return !site.physics.world.castShape(from, upright, dir, shoulders, 0, d, false, flags, undefined, undefined, undefined,
    c => {
      const owner = site.physics.ownerOf(c)
      return owner?.kind === 'thing' && owner.thing.cover !== 'people'
    })
}

function join(site: Site, map: Pavement, p: Point): number {
  let best = -1, d2 = 16 ** 2
  map.corners.forEach((c, i) => {
    const next = (c.x - p.x) ** 2 + (c.z - p.z) ** 2
    if (next < d2 && clear(site, p, c)) { best = i; d2 = next }
  })
  return best
}

/** When the errand is interrupted in traffic, look for a clear stretch
 * of pavement nearby. Include cars and keep the two workers apart. */
export function kerb(site: Site, map: Pavement, at: Point, partner: Point): Point | undefined {
  let best: Point | undefined, limit = 12 ** 2
  for (const c of map.corners) {
    const d = (at.x - c.x) ** 2 + (at.z - c.z) ** 2
    if (d >= limit || onRoad(c.x, c.z) || gap(c, partner) < .78 || !clear(site, at, c, true)) continue
    best = c
    limit = d
  }
  if (best) return best
  // The ring road has verges but no pavement network. Leave room for
  // both shoes, even on a bend. Don't step beyond the town boundary.
  for (let d = 1; d <= 12; d++) for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8
    const x = at.x + d * Math.cos(angle), z = at.z + d * Math.sin(angle)
    if (onRoad(x, z) || reach(x, z) >= .99 || gap({ x, z }, partner) < .78) continue
    if (onRoad(x + .4, z) || onRoad(x - .4, z) || onRoad(x, z + .4) || onRoad(x, z - .4)) continue
    if (clear(site, at, { x, z }, true)) return { x, z }
  }
}

/** A passage beside a cabinet can be just wide enough for a person
 * but fall between two grid lines. Line a shoulder up with the wall
 * and try walking along it. Never step through a spectator to do it. */
export function* sidesteps(site: Site, start: Point): Generator<Point> {
  const flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    from.set(start.x, .995, start.z)
    dir.set(x, 0, z)
    const hit = site.physics.world.castShape(from, upright, dir, shoulders, 0, 1.6, false, flags)
    if (!hit || hit.time_of_impact < .06) continue
    const d = hit.time_of_impact - .02
    const edge = { x: start.x + x * d, z: start.z + z * d }
    if (clear(site, start, edge)) yield edge
  }
}

/** Join the network from behind a building, or get round furniture
 * to a room's door. Share the search budget across all starting points. */
export function approach(site: Site, start: Point, end: Point, spacing: number, connect: (at: Point) => number,
  alternatives?: Iterator<Point>): { path: Point[]; index: number } | null {
  interface Step extends Point { i: number; j: number; cost: number; rank: number; prev?: Step }
  let base = start
  const first: Step = { x: start.x, z: start.z, i: 0, j: 0, cost: 0, rank: 0 }
  const open = [first]
  const seen = new Set(['0,0'])
  for (let n = 0; n < 160; n++) {
    if (!open.length) {
      const side = alternatives?.next()
      if (!side || side.done) break
      base = side.value
      seen.clear()
      seen.add('0,0')
      open.push({ ...first, x: base.x, z: base.z, prev: first })
    }
    const p = open.pop()!
    const index = connect(p)
    if (index >= 0) {
      const path: Point[] = []
      for (let q = p; q.prev; q = q.prev) path.unshift({ x: q.x, z: q.z })
      while (path[1] && clear(site, start, path[1])) path.shift()
      return { path, index }
    }
    for (let i = p.i - 1; i <= p.i + 1; i++) for (let j = p.j - 1; j <= p.j + 1; j++) {
      const key = i + ',' + j
      if (seen.has(key)) continue
      const at = { x: base.x + spacing * i, z: base.z + spacing * j }
      if (!clear(site, p, at)) continue
      seen.add(key)
      const cost = p.cost + gap(p, at)
      // Favour going round the block towards the shop over repeatedly
      // trying to get to a nearer corner through the back of a building.
      open.push({ ...at, i, j, cost, rank: cost + 1.5 * gap(at, end), prev: p })
    }
    open.sort((a, b) => b.rank - a.rank)
  }
  return null
}

export function errand(site: Site, map: Pavement, start: Point, end: Point, spacing = 3): Point[] | null {
  if (gap(start, end) < 14 && clear(site, start, end)) return [end]
  const b = join(site, map, end)
  if (b < 0) return null
  const entry = approach(site, start, end, spacing, p => join(site, map, p))
  if (!entry) return null
  const { path: points, index: a } = entry
  // Check the next few corners against the street as it is now. A
  // blocked edge on the far side of town can clear before we get there.
  const route = map.route(a, b, (p, q) => gap(p, start) > 9 && gap(q, end) > 6 || clear(site, p, q))
  if (!route.length && a !== b) return null
  for (const i of [a, ...route]) points.push(map.corner(i))
  // Avoid walking backwards to a corner already passed.
  while (points[1] && gap(start, points[1]) < 9 && clear(site, start, points[1])) points.shift()
  points.push(end)
  return points
}

/** Finish the last stride exactly at a handle. If a route closes, stay
 * on this side until there is space or the caller chooses a new path. */
export function towards(site: Site, walker: Post, goal: Point, h: number, speed: number): 'there' | 'blocked' | 'walking' {
  const { actor, feet } = walker, { at } = actor
  const left = gap(at, goal)
  if (left < .0001) return 'there'
  const yaw = Math.atan2(goal.x - at.x, goal.z - at.z)
  actor.turn(yaw, 11, h)
  feet.speed = damp(feet.speed, speed, 7, h)
  const d = Math.min(left, h * feet.speed * Math.max(0, Math.cos(yaw - actor.yaw)))
  const dx = (goal.x - at.x) * d / left, dz = (goal.z - at.z) * d / left
  if (!clear(site, at, { x: at.x + dx, z: at.z + dz }, true)) {
    walker.wait('lookout', h)
    return 'blocked'
  }
  at.x += dx
  at.z += dz
  actor.thing.before.set(dx / h, 0, dz / h)
  actor.do('walk')
  actor.paces(d)
  feet.settle(h)
  return d === left ? 'there' : 'walking'
}
