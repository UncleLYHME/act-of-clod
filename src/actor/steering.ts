import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { POSES, type Pose } from './pose.ts'
import { HAND_DROP } from './ragdoll.ts'
import { STROKE, type HornPress } from './horn.ts'

export const DRIVER_SIZE = 0.72, SEAT_DROP = 0.15
// The column rises towards the driver. Leave enough bend in the
// elbow to reach the high, forward part of the rim at full lock.
export const RIM = 0.125, TILT = .41
const VAN = [-0.42, .819, 1.36] as const, CAR = [-0.36, .475, .268] as const
export const column = (van: boolean): readonly [number, number, number] => van ? VAN : CAR
export const steering = (angle: number): number => -angle * 1.83

const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3()
const WAIST = POSES.sit.waist[0], UPPER = 0.28, LOWER = 0.16 + HAND_DROP

/** Meet the rim at nine and three. Aim the elbow plane at each hand
 * before solving the two bone lengths within that plane. */
function reach(turn: number, side: number, up: number, ahead: number, horn?: HornPress): Pick<Pose, 'arm' | 'elbow'> {
  const press = horn?.reach ?? 0
  const grip = RIM * side * (1 - press)
  const lift = Math.sin(turn) * grip + .04 * press
  const depth = (-.05 + STROKE * (horn?.down ?? 0)) * press - .048 * Math.sin(press * Math.PI)
  V.set(Math.cos(turn) * grip - .025 * press, up + lift * Math.cos(TILT) - depth * Math.sin(TILT),
    ahead + lift * Math.sin(TILT) + depth * Math.cos(TILT))
    .divideScalar(DRIVER_SIZE)
  V.y -= 0.11
  V.applyEuler(E.set(-WAIST, 0, 0))
  V.x -= 0.25 * side
  V.y -= 0.35
  const bend = Math.acos(clamp((V.lengthSq() - UPPER ** 2 - LOWER ** 2) / (2 * UPPER * LOWER), -1, 1))
  const pitch = Math.atan2(Math.hypot(V.x, V.z), -V.y) - Math.atan2(LOWER * Math.sin(bend), UPPER + LOWER * Math.cos(bend))
  Q.setFromEuler(E.set(-pitch, Math.atan2(V.x * side, V.z), 0, 'YXZ'))
  E.setFromQuaternion(Q, 'XYZ')
  return { arm: [E.x, E.y, E.z], elbow: -bend }
}

export function driving(angle: number, seat: readonly [number, number, number], van: boolean, horn?: HornPress): Pose {
  const [, y, z] = column(van), up = y - seat[1] + SEAT_DROP, ahead = z - seat[2], turn = steering(angle)
  return {
    ...POSES.sit, neck: [-0.1, angle * 0.47, -angle * 0.085],
    thigh: [-1.64, 0, 0.13], knee: 0.83,
    ...reach(turn, 1, up, ahead), right: reach(turn, -1, up, ahead, horn),
  }
}
