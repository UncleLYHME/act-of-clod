import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import type { Figure } from './crowd.ts'

const offset = new THREE.Vector3(), rotation = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ')
const local = new THREE.Vector3()
const UPPER = .24, LOWER = .25

/** The standing figure transform and bent arm in Crowd's vertex shader.
 * Turn the shoulder first, then bend the elbow in its own plane. Return
 * the actual fist so the rope still meets a short worker at full reach. */
export function grip(fig: Figure, side: 1 | -1, target: THREE.Vector3, fist: THREE.Vector3, crossbar = false): void {
  const { limbs: l, look: { tall, wide, belly } } = fig
  offset.set(0, l.up + .85 * (tall - 1), 0).applyQuaternion(fig.q).add(fig.p)
  rotation.setFromEuler(euler.set(l.lean, l.spin + l.waist, l.roll)).premultiply(fig.q)
  local.copy(target).sub(offset).applyQuaternion(rotation.invert())
  const x = side * local.x / wide - .215, y = local.y / tall - .2, z = local.z / wide
  const across = .057 + .045 * belly
  // On a horizontal handle each hand can slide to shoulder width.
  // Keep the elbow outside the coat, even when the wrist is higher.
  const down = crossbar ? -y : Math.sqrt(Math.max(0, x * x + y * y - across * across))
  const out = crossbar ? 0 : Math.atan2(x, -y) - Math.atan2(across, down)
  const elbow = Math.acos(clamp((down * down + z * z - UPPER ** 2 - LOWER ** 2) / (2 * UPPER * LOWER), -1, 1))
  const arm = Math.atan2(z, down) - Math.atan2(LOWER * Math.sin(elbow), UPPER + LOWER * Math.cos(elbow))
  if (side === 1) { l.armL = arm; l.elbowL = elbow; l.outL = out }
  else { l.armR = arm; l.elbowR = elbow; l.outR = out }

  const low = UPPER * Math.cos(arm) + LOWER * Math.cos(arm + elbow)
  fist.set(side * (.215 + across * Math.cos(out) + low * Math.sin(out)) * wide,
    (.2 + across * Math.sin(out) - low * Math.cos(out)) * tall,
    (UPPER * Math.sin(arm) + LOWER * Math.sin(arm + elbow)) * wide)
    .applyQuaternion(rotation.invert()).add(offset)
}
