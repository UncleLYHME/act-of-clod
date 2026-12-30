import { Vector3 } from 'three'
import type { Collider } from '@dimforge/rapier3d-compat'
import { FEET, RAPIER, type Physics } from '../physics/physics.ts'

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
