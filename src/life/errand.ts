import * as THREE from 'three'
import { damp } from '../core/math.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Site } from '../world/context.ts'
import { FEET } from './actor.ts'
import { groundAt, type Pavement } from './pavement.ts'
import type { Post } from './post.ts'

export interface Point { x: number; z: number }
export const gap = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z)
const upright = { x: 0, y: 0, z: 0, w: 1 }, shoulders = new RAPIER.Capsule(.478, .282)
const from = new THREE.Vector3(), dir = new THREE.Vector3()

/** Join a real position to the pavement network, including when a fall
 * has left somebody on the wrong side of a car or a row of stalls. */
export function clear(site: Site, a: Point, b: Point, stepping = false): boolean {
  const d = gap(a, b)
  if (d < .0001) return true
  from.set(a.x, .995, a.z)
  dir.set((b.x - a.x) / d, 0, (b.z - a.z) / d)
  const flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
  // Plan around fixtures. A driver can arrive between two strides.
  if (!stepping) return !site.physics.world.castShape(from, upright, dir, shoulders, 0, d, false,
    flags | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC)
  const person = site.events.pedestrian()
  if (person && Math.abs(person.pos.y - from.y) < 1.38 && gap(person.pos, b) < .73 && gap(person.pos, a) > gap(person.pos, b)) return false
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

/** A blast can leave a worker in the gardens or behind a whole block.
 * Search only until we can see a pavement again. Bound the work if
 * rubble has actually walled them in. Every link must fit their body. */
function wayBack(site: Site, map: Pavement, start: Point, end: Point, path: Point[]): number {
  interface Step extends Point { i: number; j: number; cost: number; rank: number; prev?: Step }
  const open: Step[] = [{ x: start.x, z: start.z, i: 0, j: 0, cost: 0, rank: 0 }]
  const seen = new Set(['0,0'])
  for (let n = 0; n < 160 && open.length; n++) {
    const p = open.pop()!
    const corner = n ? join(site, map, p) : -1
    if (corner >= 0) {
      for (let q = p; q.prev; q = q.prev) path.unshift({ x: q.x, z: q.z })
      return corner
    }
    for (let i = p.i - 1; i <= p.i + 1; i++) for (let j = p.j - 1; j <= p.j + 1; j++) {
      const key = i + ',' + j
      if (seen.has(key)) continue
      const at = { x: start.x + 3 * i, z: start.z + 3 * j }
      if (!clear(site, p, at)) continue
      seen.add(key)
      const cost = p.cost + gap(p, at)
      // Favour going round the block towards the shop over repeatedly
      // trying to get to a nearer corner through the back of a building.
      open.push({ ...at, i, j, cost, rank: cost + 1.5 * gap(at, end), prev: p })
    }
    open.sort((a, b) => b.rank - a.rank)
  }
  return -1
}

export function errand(site: Site, map: Pavement, start: Point, end: Point): Point[] | null {
  if (gap(start, end) < 14 && clear(site, start, end)) return [end]
  const points: Point[] = []
  const b = join(site, map, end)
  let a = join(site, map, start)
  if (a < 0 && b >= 0) a = wayBack(site, map, start, end, points)
  if (a < 0 || b < 0) return null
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
  at.y = damp(at.y, groundAt(at.x, at.z) + FEET + .01, 14, h)
  actor.thing.before.set(dx / h, 0, dz / h)
  actor.do('walk')
  actor.paces(d)
  actor.place(h)
  return d === left ? 'there' : 'walking'
}
