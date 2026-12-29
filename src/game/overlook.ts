import type { Collider } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { wrap } from '../core/math.ts'
import { RAPIER, type Physics } from '../physics/physics.ts'
import { reach } from '../world/edge.ts'

/** Sees the town but not the person being followed. */
export const GROUPS = (0x0001 << 16) | 0x0001
const D = new THREE.Vector3(), P = new THREE.Vector3()

/** Follow the vehicle through a crowd without cutting away its bodywork. */
export const besideCar = (physics: Physics) => (c: Collider) => {
  const o = physics.ownerOf(c)
  return o?.kind !== 'thing' || o.thing.cover !== 'people'
}

/** Share of the way from `from` to `to` that nothing solid is in. */
export function clear(physics: Physics, from: THREE.Vector3, to: THREE.Vector3, accept?: (c: Collider) => boolean): number {
  D.copy(to).sub(from)
  const d = D.length()
  if (d < 0.1) return 1
  const hit = physics.world.castRay(new RAPIER.Ray(from, D.divideScalar(d)), d, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, GROUPS, undefined, undefined, accept)
  return hit ? hit.timeOfImpact / d : 1
}

/**
 * Somewhere high up with a clean view of everything in `see`, as if a crane had been waiting there.
 * Looks at forty-odd places and takes the best; the first entry of `see` matters most.
 */
export function overlook(physics: Physics, see: readonly THREE.Vector3[], o: { size: number; yaw: number; from: THREE.Vector3; out: THREE.Vector3 | null }): THREE.Vector3 {
  const centre = see.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(see.length)
  const span = Math.max(...see.map((p) => p.distanceTo(centre))), far = Math.min(72, 15 + o.size + span * 1.7)
  let best = new THREE.Vector3(centre.x, 60, centre.z + 20), top = -Infinity
  for (let i = 0; i < 16; i++) for (const lift of [0.34, 0.6, 0.92]) for (const d of [far, far * 0.7]) {
    const a = (i / 16) * Math.PI * 2
    P.set(Math.sin(a) * Math.cos(lift), Math.sin(lift), Math.cos(a) * Math.cos(lift))
    const front = o.out ? P.dot(o.out) : 0
    P.multiplyScalar(d).add(centre)
    // stay under the painted sky and inside the painted walls
    if (P.y < 4 || P.y > 58 || reach(P.x, P.z) > (P.y > 38 ? 0.72 : 0.88)) continue
    const turn = Math.abs(wrap(o.yaw + a))
    const views = see.map((p) => clear(physics, p, P))
    const score = (views[0] ?? 0) * 4 + (views[1] ?? 1) * 2.4 + (views[0] === 1 ? 2 : 0) + (views[1] === 1 ? 1 : 0) + front * 1.3 - turn * 0.35 - Math.abs(lift - 0.5) * 0.8 + (d === far ? 0.4 : 0) - P.distanceTo(o.from) * 0.006
    if (score > top) {
      top = score
      best = P.clone()
    }
  }
  return best
}
