import { clamp } from '../core/math.ts'
import * as THREE from 'three'
import type { Stance } from '../actor/stance.ts'
import type { Thing } from './thing.ts'

/** A closed, level cabin whose walls travel together. Clip a passenger
 * against the inside in local metres, reporting contact with the floor. */
export interface Carrier {
  body: Thing
  /** A running collision with a fitting counts like one in the street. */
  hard?: boolean
  enclose?(p: THREE.Vector3, radius: number, half: number, planted: boolean, rise: number): boolean
}
const local = new THREE.Vector3(), base = new THREE.Vector3()

/** Other obstacles still go through Rapier. The cabin is already one
 * physics tick ahead of the colliders in that query. Resolve its rails,
 * roof and floor against the next pose, including while airborne. */
export function carry(cabin: Carrier, h: number, pos: THREE.Vector3, vel: THREE.Vector3,
  radius: number, half: number, planted: boolean, move: { x: number; y: number; z: number },
  hit?: (into: number) => void): boolean {
  const { body } = cabin
  base.copy(body.body.translation()).addScaledVector(body.before, h)
  if (!cabin.enclose) {
    // The unlocked car still has a level floor. A moving guard can
    // deflect a stride but shouldn't press the soles into that floor.
    move.x = clamp(move.x, Math.min(0, vel.x * h), Math.max(0, vel.x * h))
    move.z = clamp(move.z, Math.min(0, vel.z * h), Math.max(0, vel.z * h))
    const lift = base.y + half - pos.y
    if (vel.y > 0 || move.y > lift && (!planted || lift <= -.1)) return false
    move.y = lift
    return true
  }
  local.set(pos.x + move.x, pos.y + move.y, pos.z + move.z).sub(base)
  const { x, y, z } = local
  const landed = cabin.enclose(local, radius, half, planted, vel.y)
  // The correction points out of the fitting. Measure approach in
  // passenger coordinates, without any of the vehicle's own speed.
  if (hit) {
    const dx = x - local.x, dz = z - local.z, length = Math.hypot(dx, dz)
    if (length > 1e-7) hit(Math.max(0, (vel.x * dx + vel.z * dz) / length))
  }
  // Cancel only the blocked component. Don't build up a running
  // start against the guard or carry an upward speed through the roof.
  if ((x - local.x) * vel.x > 0) vel.x = 0
  if (local.y < y && vel.y > 0) vel.y = 0
  if ((z - local.z) * vel.z > 0) vel.z = 0
  local.add(base).sub(pos)
  move.x = local.x
  move.y = local.y
  move.z = local.z
  return landed
}

const delta = new THREE.Quaternion(), next = new THREE.Quaternion()

/** Kinematic queries see a pivoting floor one physics step behind.
 * Move the centre of the lower hemisphere into its next frame, so
 * the seat can't drop out from under a standing player. */
export function pivot(pos: THREE.Vector3, half: number, t: Thing, rising?: Stance | null): number {
  delta.copy(t.body.rotation() as THREE.Quaternion).invert()
    .premultiply(next.copy(t.body.nextRotation() as THREE.Quaternion))
  local.copy(pos).sub(t.home.p)
  local.y -= half
  pos.copy(local.applyQuaternion(delta)).add(t.home.p)
  pos.y += half
  // Blend out of the fallen pose in the moving frame. Leaving it
  // behind would drag the pelvis across the floor during recovery.
  if (rising) for (const bone of rising.values()) {
    bone.p.sub(t.home.p).applyQuaternion(delta).add(t.home.p)
    bone.q.premultiply(delta).normalize()
  }
  // Rapier may return the opposite sign of the same quaternion.
  return 2 * Math.atan(delta.y / delta.w)
}
