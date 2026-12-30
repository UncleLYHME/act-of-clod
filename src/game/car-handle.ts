import * as THREE from 'three'
import { BOARD_UP } from '../actor/car-doorway.ts'
import { RAPIER, WALKABLE } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { CarDoor } from '../world/car-door.ts'
import { seatAt, taken } from './seat-change.ts'
import { handleCost } from './doorway.ts'
import type { FlingWorld } from './fling.ts'
import { clear } from './overlook.ts'

const centre = new THREE.Vector3(), bar = new THREE.Vector3(), q = new THREE.Quaternion()
const local = new THREE.Vector3(), direction = new THREE.Vector3()

interface Offer { car: Thing; seat: number }

/** A parked car can be approached round the bumper. With somebody
 * behind the wheel, stand beside their actual handle and within reach. */
export function carHandle(w: FlingWorld, heading: number, best: number, preferred?: CarDoor): Offer | null {
  const { walker, town, physics } = w
  if (!walker.grounded || best <= 0) return null
  const { traffic } = town.life, from = walker.pos
  let selected: Offer | null = null
  for (const t of town.parked) {
    if (t.state !== 'home' || t.body.linvel().y > 1) continue
    centre.copy(t.body.translation())
    if (centre.distanceToSquared(from) >= 2.55 ** 2 || Math.abs(centre.y - from.y) > 1 || clear(physics, from, centre) < 1) continue
    q.copy(t.body.rotation())
    if (bar.set(0, 1, 0).applyQuaternion(q).y < BOARD_UP || t.before.lengthSq() > 4) continue
    local.copy(from).sub(centre).applyQuaternion(q.invert())
    const a = t.spec.axles!
    const seat = preferred && a.doors[preferred.seat] === preferred ? preferred.seat : seatAt(a, local.x, local.z)
    const door = a.doors[seat]
    if (!door || taken(w, t, seat)) continue
    bar.copy(door.outer).applyQuaternion(q.invert()).add(centre)
    const cost = handleCost(from, bar, heading)
    if (cost < best) { selected = { car: t, seat }; best = cost }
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
    selected = { car: t, seat: 0 }
    best = cost
  }
  return selected
}
