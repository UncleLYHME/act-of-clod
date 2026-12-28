import { clamp } from '../core/math.ts'
import type { Vector3 } from 'three'
import type { Thing } from './thing.ts'

/** Resolve the last centimetres of a capsule sweep in the frame of an
 * enclosed, level cabin. Rapier only sees the room's previous pose.
 * A rail can block the passenger's stride but cannot stop the cabin.
 * Return true when their soles are planted on the next deck plane. */
export function carry(cabin: Thing, h: number, soles: number, planted: boolean, jumping: boolean,
  desired: Vector3, move: { x: number; y: number; z: number }): boolean {
  const dx = cabin.before.x * h, dz = cabin.before.z * h
  move.x = clamp(move.x, Math.min(dx, desired.x), Math.max(dx, desired.x))
  move.z = clamp(move.z, Math.min(dz, desired.z), Math.max(dz, desired.z))
  if (jumping) return false
  const lift = cabin.body.translation().y + cabin.before.y * h - soles
  if (move.y > lift && (!planted || lift <= -.1)) return false
  move.y = lift
  return true
}
