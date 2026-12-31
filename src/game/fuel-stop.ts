import * as THREE from 'three'
import { RAPIER, WALKABLE } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { filler } from '../world/cars/filler.ts'
import { LENGTH } from '../world/fuel/hose.ts'
import type { Pump } from '../world/fuel/pump.ts'
import { carHandle } from './car-handle.ts'
import { handleCost } from './doorway.ts'
import type { FlingWorld } from './fling.ts'

const ray = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion()
const out = new THREE.Vector3(), cap = new THREE.Vector3()

/** Include loose objects and parked cars. Exclude only the intended
 * receiver, whose own collider may cover the last few centimetres. */
export function withinReach(w: FlingWorld, from: THREE.Vector3, to: THREE.Vector3, receiver?: Thing): boolean {
  const d = ray.subVectors(to, from).length()
  if (d < .04) return true
  return !w.physics.world.castRay(new RAPIER.Ray(from, ray.divideScalar(d)), d,
    true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, undefined, receiver?.body)
}

function upright(t: Thing): boolean {
  const r = t.body.rotation()
  return r.x ** 2 + r.z ** 2 < .048
}

export function petrolCar(t: Thing): boolean {
  const a = t.spec.axles
  return t.state === 'home' && !!a?.tank && a.parked && !a.occupied && !a.boarding && !t.spec.burning?.() && upright(t)
}

/** Only the open side of this particular rack accepts its handle. */
export function atRack(w: FlingWorld, p: Pump): boolean {
  const at = w.walker.pos
  return Math.abs(at.y - p.rack.y) <= .68 && (at.x - p.rack.x) * p.side >= -.32 &&
    at.distanceToSquared(p.rack) <= 1.36 ** 2 && withinReach(w, at, p.rack)
}

export function forecourt(w: FlingWorld) {
  const { x, z } = w.walker.pos
  return w.town.stations.find(({ place }) => Math.abs(x - place.x) <= 11 && Math.abs(z - place.z) <= 10)
}

export function besidePump(w: FlingWorld, heading: number): Pump | undefined {
  const at = w.walker.pos
  const station = forecourt(w)
  if (!station || Math.abs(at.x - station.place.x) > 5 || Math.abs(at.z - station.place.z) > 4.2) return
  for (const p of station.pumps) {
    if (!p.ready || !atRack(w, p)) continue
    // In a tight bay a nearby door and nozzle share a key. Let the
    // player choose by looking at one or stepping closer to it.
    if (!carHandle(w, heading, handleCost(at, p.rack, heading))) return p
  }
}

export function inlet(car: Thing, at: THREE.Vector3, normal: THREE.Vector3): void {
  q.copy(car.body.rotation())
  normal.set(-1, 0, 0).applyQuaternion(q).setY(0).normalize()
  at.copy(filler(car.spec.axles!.truck)).applyQuaternion(q).add(car.body.translation())
}

export function stopped(t: Thing): boolean {
  const v = t.body.linvel(), r = t.body.angvel()
  return Math.hypot(v.x, v.y, v.z) < .38 && Math.hypot(r.x, r.y, r.z) < .32
}

/** Use the same side, hose length and line of sight for the directions
 * from the seat and for actually inserting the nozzle. */
function hoseReaches(w: FlingWorld, p: Pump): boolean {
  if (v.subVectors(p.outlet, cap).dot(out) < .26) return false
  const grip = v.copy(cap).addScaledVector(out, .37)
  return grip.distanceToSquared(p.outlet) < LENGTH ** 2 && withinReach(w, p.outlet, grip)
}

export function pumpFor(w: FlingWorld, car: Thing): number | undefined {
  const at = w.walker.pos, tank = car.spec.axles?.tank
  const station = forecourt(w)
  if (!station || !tank?.canTopUp || car.state !== 'home' || Math.abs(at.x - station.place.x) > 6 ||
    Math.abs(at.z - station.place.z) > 8 || at.y > 2 || car.spec.burning?.() || !stopped(car) || !upright(car)) return
  inlet(car, cap, out)
  let best = Infinity, number: number | undefined
  for (const p of station.pumps) {
    const d = p.rack.distanceToSquared(cap)
    if (p.ready && d < best && hoseReaches(w, p)) {
      best = d
      number = p.number
    }
  }
  return number
}

/** Stand on the filler side. The hose cannot reach through the car
 * from the other island, even if the straight-line distance fits. */
export function canFill(w: FlingWorld, p: Pump, t: Thing): boolean {
  if (!petrolCar(t) || !stopped(t)) return false
  inlet(t, cap, out)
  const at = w.walker.pos
  if (Math.abs(at.y - cap.y) > .53 || at.distanceToSquared(cap) > 1.61 ** 2 ||
    v.subVectors(at, cap).dot(out) < .16) return false
  return withinReach(w, at, cap, t) && hoseReaches(w, p)
}

export function besideFiller(w: FlingWorld, p: Pump): Thing | undefined {
  let best = Infinity, car: Thing | undefined
  for (const t of w.town.parked) {
    if (w.walker.pos.distanceToSquared(t.body.translation() as THREE.Vector3) > 3.6 ** 2 || !canFill(w, p, t)) continue
    const d = w.walker.pos.distanceToSquared(cap)
    if (d < best) { car = t; best = d }
  }
  return car
}
