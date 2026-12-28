import * as THREE from 'three'
import { clamp, lerp } from '../core/math.ts'
import type { Part } from '../rules/claim.ts'
import { BONES, JOINTS, target, type Pose } from './pose.ts'

export type Stance = Map<Part, { p: THREE.Vector3; q: THREE.Quaternion }>
export interface Rise {
  from: Stance
  /** How far the roll to a crouch has progressed. */
  k: number
  floor: number
  sole?: number
  /** Adjusted in place as the soles come down on the road. */
  ankles: [number, number]
}

const rest = new Map(BONES.map(b => [b.part, new THREE.Vector3(...b.at)]))
const LINKS = JOINTS.map(({ parent, child, at }) => ({
  parent, child,
  hinge: new THREE.Vector3(...at).sub(rest.get(parent)!),
  limb: rest.get(child)!.clone().sub(new THREE.Vector3(...at)),
}))
const V = new THREE.Vector3(), E = new THREE.Euler()
const X = new THREE.Vector3(1, 0, 0), UP = new THREE.Vector3(0, 1, 0)

/** Fold at the hips when sitting up, at the knees when pushing off the ground.
 * Lead with the case on the way up from the back, trail it from the front. */
function bend(child: Part, k: number, faceUp: boolean): number {
  if (child === 'armR' || child === 'foreR') return faceUp ? 1 - (1 - k) ** 2 : k ** 3
  if (faceUp ? child.startsWith('thigh') : child.startsWith('shin')) return 1 - (1 - k) ** 3
  return k
}

export function levelFoot(shin: THREE.Quaternion): number {
  const up = V.copy(UP).applyQuaternion(shin.clone().invert())
  return clamp(Math.atan2(up.z, Math.max(0.35, up.y)), -1.18, 1.18)
}

/** Turn about each joint in its parent's frame. Blending positions of the
 * limbs separately would shorten them as the body rolls through a half turn. */
export function stance(origin: THREE.Vector3, facing: THREE.Quaternion, pose: Pose, rise?: Rise): Stance {
  const at: Stance = new Map(), root = rise?.from.get('pelvis')
  const faceUp = !!root && V.set(0, 0, 1).applyQuaternion(root.q).y > 0
  const base = root && rise ? { p: root.p.clone().lerp(origin, rise.k), q: root.q.clone().slerp(facing, rise.k) } :
    { p: origin.clone(), q: facing.clone() }
  at.set('pelvis', base)
  for (const { parent, child, hinge, limb } of LINKS) {
    const a = at.get(parent)!, before = rise?.from.get(parent), was = rise?.from.get(child)
    const end = new THREE.Quaternion().setFromEuler(E.set(...target(pose, child)))
    const local = rise && before && was ? before.q.clone().invert().multiply(was.q).normalize().slerp(end, bend(child, rise.k, faceUp)) : end
    if (rise && faceUp && child.startsWith('thigh')) {
      const tuck = 0.44 * Math.sin(Math.PI * rise.k ** 1.6)
      local.multiply(new THREE.Quaternion().setFromAxisAngle(X, -tuck))
    }
    const q = local.premultiply(a.q)
    const p = hinge.clone().applyQuaternion(a.q).add(a.p).add(V.copy(limb).applyQuaternion(q))
    at.set(child, { p, q })
  }
  if (rise) {
    // The capsule is upright already. Keep the rolling body on top of its
    // support until the legs can take its weight.
    const weight = clamp((1 - rise.k) * 8)
    rise.ankles[0] = lerp(rise.ankles[0], levelFoot(at.get('shinL')!.q), weight)
    rise.ankles[1] = lerp(rise.ankles[1], levelFoot(at.get('shinR')!.q), weight)
    const lift = Math.max(-0.05, rise.floor - lowest(at, rise.ankles, rise.sole)) * Math.min(1, rise.k * 18)
    if (lift) for (const t of at.values()) t.p.y += lift
  }
  return at
}

/** Lowest point of each collider and the heel and toe of each shoe. */
export function lowest(at: Stance, ankles: readonly [number, number], sole = 0): number {
  let low = Infinity
  for (const { part, shape } of BONES) {
    const { p, q } = at.get(part)!
    const up = V.set(0, 1, 0).applyQuaternion(q.clone().invert())
    const depth = shape.kind === 'box' ? Math.abs(up.x) * shape.half[0] + Math.abs(up.y) * shape.half[1] + Math.abs(up.z) * shape.half[2] :
      shape.kind === 'ball' ? shape.r : shape.r + Math.abs(up.y) * shape.half
    low = Math.min(low, p.y - depth)
    if (part !== 'shinL' && part !== 'shinR') continue
    const ankle = ankles[part === 'shinL' ? 0 : 1], pivot = p.y - 0.2 * up.y
    up.applyEuler(E.set(-ankle, 0, 0))
    low = Math.min(low, pivot - (0.071 + sole) * up.y + Math.min(-0.11 * up.z, 0.21 * up.z) - 0.0825 * Math.abs(up.x))
  }
  return low
}
