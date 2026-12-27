import * as THREE from 'three'
import { clamp } from '../core/math.ts'

const UP = new THREE.Vector3(0, 1, 0), sky = new THREE.Vector3(), side = new THREE.Vector3()
const turn = new THREE.Quaternion(), rest = new THREE.Quaternion(), swing = new THREE.Euler()

/** Keep the handle in the hand. On foot the weight of the case pulls it
 * down even when the elbow bends. Once airborne it can tumble with the arm. */
export function carry(bag: THREE.Object3D, wrist: THREE.Object3D, drop: number, floor: number, dt: number, facing?: THREE.Quaternion, handover?: number): void {
  bag.position.set(0, -drop, 0)
  sky.copy(UP).applyQuaternion(turn.copy(wrist.quaternion).invert())
  if (facing && handover !== undefined) {
    rest.copy(turn).multiply(facing).multiply(turn.setFromAxisAngle(UP, handover))
    bag.quaternion.copy(rest)
  } else if (facing) {
    // A little swing with the arm and a tilt out past the right knee.
    rest.copy(turn).multiply(facing).multiply(turn.setFromEuler(swing.set(-.22 * sky.z, 0, -.1)))
  } else rest.identity()
  const q = bag.quaternion.slerp(rest, 1 - Math.exp(-(facing ? 25 : 32) * dt))
  if (wrist.position.y > floor + drop + .65) return
  // Roll onto a broad face when there isn't space to hang vertically.
  const height = wrist.position.y - drop * sky.y - floor
  const width = 0.067
  // The palm itself can be pinned between the forearm and the ground.
  if (height < width) bag.position.addScaledVector(sky, Math.min(0.1, width - height))
  sky.applyQuaternion(turn.copy(q).invert())
  const edge = (sky.y > 0 ? 0.435 : 0.105) * sky.y + 0.23 * Math.abs(sky.z)
  if (width * Math.abs(sky.x) + edge <= height) return
  const angle = Math.acos(clamp(Math.abs(sky.x)))
  if (angle < 0.0001) return
  const length = edge / Math.sin(angle)
  const tilt = Math.max(0, Math.asin(clamp(height / Math.hypot(width, length))) - Math.atan2(width, length))
  side.set(sky.x > 0 ? 1 : -1, 0, 0)
  q.multiply(turn.setFromUnitVectors(side, sky).slerp(rest.identity(), clamp(tilt / angle)))
}
