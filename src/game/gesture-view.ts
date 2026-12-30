import { Vector3 } from 'three'
import type { Collider } from '@dimforge/rapier3d-compat'
import { wrap } from '../core/math.ts'
import { FEET, RAPIER, WALKABLE, type Physics } from '../physics/physics.ts'

const lens = new RAPIER.Ball(.44), at = new Vector3(), dir = new Vector3()
const still = { x: 0, y: 0, z: 0, w: 1 }

/** Find the widest clear angle once. A window is a sensor but the
 * camera has to stay outside it, even halfway through the move. */
export function gestureView(physics: Physics, pos: Vector3, yaw: number, pitch: number, preferred: number, scenery: (c: Collider) => boolean): number {
  at.copy(pos).y += .68
  const span = Math.abs(preferred)
  const steps = Math.ceil(span / .15)
  let best = 0
  for (const side of [preferred, -preferred]) {
    for (let i = 1; i <= steps; i++) {
      const offset = side * i / steps, a = yaw + offset
      dir.set(-Math.sin(a), -Math.tan(pitch), Math.cos(a)).normalize()
      const hit = physics.world.castShape(at, still, dir, lens, 0, 2.64, false,
        RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, FEET, undefined, undefined, scenery)
      if (hit) break
      if (Math.abs(offset) > Math.abs(best) + .01) best = offset
    }
    if (Math.abs(best) >= span - .01) break
  }
  return best
}

/** A crouch can start with a parked car immediately behind the
 * player. Look for the lighter from the open side of that gap. */
export function pocketView(physics: Physics, spot: Vector3, bearing: number, facing: number, yaw: number, right: boolean): number {
  const flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
  at.set(spot.x - .597 * Math.sin(bearing), spot.y + .85, spot.z - .597 * Math.cos(bearing))
  const near = spot.clone()
  near.y += .18
  const ray = new RAPIER.Ray(near, dir)
  const eye = new Vector3()
  // Try the working side first. The camera can also see past the
  // forearm from the front if the elbow is right against a car.
  for (const side of [1.23, .86, 1.67, .5, -.55, -1, -1.57, 2.04, -1.98]) {
    const a = (right ? side : -side) - facing
    dir.set(-Math.sin(a), .28, Math.cos(a)).normalize()
    if (physics.world.castShape(at, still, dir, lens, 0, 2.82, false, flags, WALKABLE)) continue
    eye.copy(at).addScaledVector(dir, 2.82)
    dir.subVectors(eye, near)
    if (!physics.world.castRay(ray, 1, true, flags, WALKABLE)) return wrap(a - yaw)
  }
  return 0
}
