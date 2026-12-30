import * as THREE from 'three'
import { BOARD_UP } from '../actor/car-doorway.ts'
import { RAPIER, WALKABLE } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { handleCost } from './doorway.ts'
import type { FlingWorld } from './fling.ts'
import { clear } from './overlook.ts'

const centre = new THREE.Vector3(), bar = new THREE.Vector3(), q = new THREE.Quaternion()
const local = new THREE.Vector3(), direction = new THREE.Vector3()

/** Behind a bumper either side is reachable. Beside a window only
 * offer this door, and never climb across a seated passenger. */
export function canEnter(x: number, side: number, passenger: boolean): boolean {
  return (side < 0 || !passenger) && (Math.abs(x) <= .65 || side === Math.sign(x))
}

/** A parked car can be approached round the bumper. With somebody
 * behind the wheel, stand beside their actual handle and within reach. */
export function carHandle(w: FlingWorld, heading: number, best: number): Thing | null {
  const { walker, town, physics } = w
  if (!walker.grounded || best <= 0) return null
  const { traffic } = town.life, from = walker.pos
  let selected: Thing | null = null
  for (const t of town.parked) {
    if (t.state !== 'home' || t.body.linvel().y > 1) continue
    centre.copy(t.body.translation())
    if (centre.distanceToSquared(from) >= 2.55 ** 2 || Math.abs(centre.y - from.y) > 1 || clear(physics, from, centre) < 1) continue
    q.copy(t.body.rotation())
    if (bar.set(0, 1, 0).applyQuaternion(q).y < BOARD_UP || t.before.lengthSq() > 4) continue
    const side = local.copy(from).sub(centre).dot(bar.set(1, 0, 0).applyQuaternion(q))
    const passenger = traffic.passenger(t) || town.districts.taxi.hired === t
    for (const door of t.spec.axles!.doors.slice(0, 2)) {
      if (!canEnter(side, door.side, passenger)) continue
      bar.copy(door.outer).applyQuaternion(q).add(centre)
      const cost = handleCost(from, bar, heading)
      if (cost < best) { selected = t; best = cost }
    }
  }
  for (const d of traffic.drivers) {
    if (!d.car.driving || d.car.v !== 0) continue
    const t = d.car.thing
    centre.copy(t.body.translation())
    if (centre.distanceToSquared(from) > 3.4 ** 2 || Math.abs(from.y - centre.y) > .72 || !traffic.stopped(d)) continue
    const door = t.spec.axles!.doors.find(d => d.side === -1)
    if (!door) continue
    q.copy(t.body.rotation())
    bar.copy(door.outer).applyQuaternion(q).add(centre)
    const distance = from.distanceTo(bar)
    if (distance > 1.45) continue
    local.copy(from).sub(centre).applyQuaternion(q.invert())
    if (local.x > door.outer.x || Math.abs(local.z - door.outer.z) > 1.12) continue
    const cost = handleCost(from, bar, heading, distance)
    if (cost >= best) continue
    const ray = new RAPIER.Ray(from, direction.copy(bar).sub(from).normalize())
    if (physics.world.castRay(ray, distance, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, undefined, t.body)) continue
    selected = t
    best = cost
  }
  return selected
}
