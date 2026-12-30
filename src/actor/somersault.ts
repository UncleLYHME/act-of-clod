import { MathUtils, Quaternion, Vector3 } from 'three'
import { lerp, TAU } from '../core/math.ts'
import { BONES, type Pose } from './pose.ts'
import { lowest, stance, type Stance } from './stance.ts'

export interface Turn {
  progress: number
  direction: 1 | -1
  rolling: boolean
  yaw: number
}
const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1)
const ease = MathUtils.smoothstep
const mix = (a: Pose['arm'], b: Pose['arm'], k: number): Pose['arm'] => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]

/** Draw the knees up between the elbows. The free hand reaches out to
 * brace the landing while the case stays outside the right knee. */
function gather(p: Pose, t: number, k: number, roll: boolean): Pose {
  const plant = roll ? ease(t, .03, .19) * (1 - ease(t, .24, .46)) : 0
  const reach = ease(t, .51, .78)
  const thigh = -2.035 + .22 * reach
  return {
    waist: mix(p.waist, [roll ? .82 : .5, roll ? -.26 : .036, roll ? -.27 : .037], k),
    neck: mix(p.neck, [roll ? .82 : .51, roll ? .43 : 0, .05], k),
    arm: mix(p.arm, [-1.56 + .64 * reach + .19 * plant, -.19, .36 + .36 * reach], k),
    elbow: lerp(p.elbow, -1.03 + .76 * plant, k),
    thigh: mix(p.thigh, [thigh, -.12, .24], k),
    knee: lerp(p.knee, 2.28 - .38 * reach, k),
    right: {
      arm: mix(p.right?.arm ?? p.arm, [-.87 + .46 * reach, .12, .61], k),
      elbow: lerp(p.right?.elbow ?? p.elbow, -.94, k),
      thigh: mix(p.right?.thigh ?? p.thigh, [thigh + .16 - .25 * reach, -.09, .23], k),
      knee: lerp(p.right?.knee ?? p.knee, 2.18, k),
    },
  }
}

/** Extend before takeoff and touchdown. The same turn is fastest at the
 * tightest part of the tuck. Keep the camera and the capsule upright. */
export function somersault(turn: Turn, at: Vector3, origin: Vector3, facing: Quaternion, gait: Pose,
  ankles: [number, number], floor: number, sole = 0): Stance {
  const { progress: t, direction, rolling } = turn
  const tuck = ease(t, 0, .215) * (1 - ease(t, .747, 1))
  const phase = TAU * t
  const spin = direction * (phase - (rolling ? .37 : .61) * Math.sin(phase))
  const q = facing.clone()
  // Roll on a shoulder, then let the trailing leg come through.
  if (rolling) q.multiply(new Quaternion().setFromAxisAngle(Z, -.48 * tuck))
  q.multiply(new Quaternion().setFromAxisAngle(X, spin))
  ankles[0] = lerp(ankles[0], .19, tuck)
  ankles[1] = lerp(ankles[1], .23, tuck)
  const body = stance(origin, q, gather(gait, t, tuck, rolling))
  // Rotate about the mass of the whole doll, not the buckle of the belt.
  const centre = new Vector3()
  let total = 0
  for (const b of BONES) {
    centre.addScaledVector(body.get(b.part)!.p, b.mass)
    total += b.mass
  }
  const offset = new Vector3().subVectors(at, centre.multiplyScalar(1 / total))
  offset.y = rolling ? floor - lowest(body, ankles, sole) : offset.y + .13
  for (const bone of body.values()) bone.p.addScaledVector(offset, tuck)
  return body
}

/** Preserve the current angular velocity if a wall interrupts the turn. */
export function spinOf(turn: Turn, duration: number): Vector3 {
  const rate = turn.direction * TAU / duration * (1 - (turn.rolling ? .37 : .61) * Math.cos(TAU * turn.progress))
  return new Vector3(Math.cos(turn.yaw) * rate, 0, -Math.sin(turn.yaw) * rate)
}
