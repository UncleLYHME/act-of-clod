import type { Collider } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { type Physics, RAPIER, RESIDENTS, WALKABLE } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Building } from '../world/building.ts'
import type { Site } from '../world/context.ts'
import type { Leaf } from '../world/panels.ts'
import { approach, clear, errand, gap, type Point, sidesteps } from './errand.ts'
import type { Streets } from './streets.ts'

type Face = -1 | 1
export interface Crossing { door: Thing; face: Face; outside: boolean }
export interface Waypoint extends Point { via?: Crossing }
interface Link { near: Point; far: Waypoint }

const origin = new THREE.Vector3(), down = new RAPIER.Ray(origin, { x: 0, y: -1, z: 0 })
// A standing resident is fixed too. Look past their ankles to the floor.
const surface = (c: Collider) => c.collisionGroups() !== RESIDENTS

/** Sample the actual slab or stone step, even when a stride straddles
 * the two. Leave the street to its usual kerb and slope calculation. */
export function slabAt(physics: Physics, x: number, z: number): number | undefined {
  origin.set(x, .23, z)
  const hit = physics.world.castRay(down, .23, false,
    RAPIER.QueryFilterFlags.ONLY_FIXED | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, undefined, undefined, surface)
  if (!hit) return
  const owner = physics.ownerOf(hit.collider)
  if (owner?.kind !== 'thing') return
  // Glazed & Confused insures the whole building as food.
  const { cover, spec } = owner.thing
  if (cover === 'building' || cover === 'food' && spec.nature === 'fixed') return origin.y - hit.timeOfImpact
}

/** The hinge is on the left in the door's frame. Stand a little towards
 * the latch, then cross the opening on its centre line. */
function link({ thing: door, outside }: Leaf, face: Face): Link {
  const { p, q } = door.home, shape = door.spec.shapes[0]!
  const half = shape.kind === 'box' ? shape.half[0] : .6
  const point = (x: number, z: number) => new THREE.Vector3(x, 0, z).applyQuaternion(q).add(p)
  // A reversed hinge beside a staircase opens into the room. Stay
  // outside the whole arc until the panel has swung out of the way.
  const pull = door.spec.inward && face > 0
  const near = point(half - .51, face * (pull ? half * 2 + .41 : .57))
  const end = point(0, -face * .96)
  return { near, far: { x: end.x, z: end.z, via: { door, face, outside } } }
}

/** Room and hall doors face into their rooms. The other side of each
 * gives us a turning point in the corridor, even if the door is shut. */
function links(site: Site, building: Building, avoid: ReadonlyMap<Thing, number>): Link[] {
  const ways: Link[] = []
  for (const leaf of building.shell.doors) {
    const door = leaf.thing
    if (door.home.p.y > 3) continue
    for (const face of [-1, 1] as const) {
      if (leaf.outside && face === 1) continue
      const way = link(leaf, face)
      if (face === 1) {
        const turn = { x: way.far.x, z: way.far.z }
        ways.push({ near: turn, far: turn })
      }
      if ((avoid.get(door) ?? 0) > site.time) continue
      // The door can move. Furniture, rubble and fallen panels still count.
      if (clear(site, way.near, way.far, false, door.state === 'home' ? door : undefined)) ways.push(way)
    }
  }
  return ways
}

/** A carrier thrown through a window must get back out first. Search
 * only their ground floor and hand off to the street at a real exit. */
export function toStreet(site: Site, streets: Streets, start: THREE.Vector3, end: Point, avoid: ReadonlyMap<Thing, number>): Waypoint[] | null {
  const building = streets.groundFloor(start)
  if (!building) return errand(site, streets.map, start, end)
  const ways = links(site, building, avoid)
  // Head for the open passage from the lobby to the hall. A bearing
  // to the workshop across town can lead right round a shop display.
  const lobby = [...building.shell.rooms.values()].find(room => room.through && room.front)?.at ?? start
  const visible = (at: Point) => ways.findIndex(w => gap(at, w.near) < 9 && clear(site, at, w.near))
  const entry = approach(site, start, lobby, .3, visible, sidesteps(site, start))
  if (!entry) return errand(site, streets.map, start, end)
  const { path: prefix } = entry
  const queue: { at: Waypoint; path: Waypoint[]; cost: number }[] = [
    { at: prefix.at(-1) ?? start, path: prefix, cost: 0 },
  ]
  const costs = new Map<Point, number>()
  while (queue.length) {
    queue.sort((a, b) => b.cost - a.cost)
    const { at, path, cost } = queue.pop()!
    if (cost > (costs.get(at) ?? Infinity)) continue
    if (at.via?.outside) {
      const route = errand(site, streets.map, at, end)
      if (route) return path.concat(route)
      continue
    }
    for (const way of ways) {
      const { near, far } = way
      const next = cost + gap(at, near) + gap(near, far) + (far.via ? 1 : 0)
      if (next >= (costs.get(far) ?? Infinity) || !clear(site, at, near)) continue
      costs.set(far, next)
      queue.push({ at: far, path: near === far ? [...path, far] : [...path, near, far], cost: next })
    }
  }
  // A missing wall can be a perfectly good way home.
  return errand(site, streets.map, start, end)
}

/** Leave the swing clear of the player's shoulders on both sides. */
export function roomToOpen(site: Site, door: Thing, fold = false): boolean {
  const p = site.events.pedestrian()?.pos, shape = door.spec.shapes[0]
  if (!p || shape?.kind !== 'box' || Math.abs(p.y - door.home.p.y) > 2.1) return true
  const { x, z } = p.clone().sub(door.home.p).applyQuaternion(door.home.q.clone().invert())
  const width = shape.half[0]
  // Hall doors fold back beyond the hinge, against the corridor wall.
  return x < -(fold ? 3 : 1) * width - .38 || x > width + .38 || Math.abs(z) > 2 * width + .38
}
