import type { Part } from '../rules/claim.ts'

/** Joint angles: [x, y, z] for ball joints, one number for elbows and knees. The doll faces +z, its left is +x. */
export interface Pose {
  waist: readonly [number, number, number]
  neck: readonly [number, number, number]
  arm: readonly [number, number, number]
  elbow: number
  thigh: readonly [number, number, number]
  knee: number
  /** Right side, when it differs from the mirrored left. */
  right?: { arm?: readonly [number, number, number]; elbow?: number; thigh?: readonly [number, number, number]; knee?: number }
}
export type PoseName = 'fly' | 'sit' | 'swan' | 'desk' | 'star' | 'ball' | 'think' | 'limp'

export const POSES: Record<PoseName, Pose> = {
  fly: { waist: [-0.1, 0, 0], neck: [-0.55, 0, 0], arm: [-2.75, 0, 0.18], elbow: -0.08, thigh: [0.08, 0, 0.06], knee: 0.12 },
  sit: { waist: [0.12, 0, 0], neck: [-0.1, 0, 0], arm: [-0.75, 0, 0.3], elbow: -1.05, thigh: [-1.45, 0, 0.14], knee: 1.25 },
  swan: { waist: [-0.35, 0, 0], neck: [-0.45, 0, 0], arm: [0.15, 0, 1.55], elbow: -0.05, thigh: [0.3, 0, 0.05], knee: 0.05 },
  desk: { waist: [0.1, 0, 0], neck: [0.15, 0, 0], arm: [-1.05, 0, 0.08], elbow: -0.75, thigh: [-1.5, 0, 0.08], knee: 1.5 },
  star: { waist: [0, 0, 0], neck: [-0.1, 0, 0], arm: [0, 0, 2.3], elbow: 0, thigh: [0, 0, 0.75], knee: 0 },
  ball: { waist: [0.65, 0, 0], neck: [0.5, 0, 0], arm: [-1, 0, 0.1], elbow: -1.35, thigh: [-2.1, 0, 0.05], knee: 2.2 },
  think: { waist: [0.25, 0, 0], neck: [0.3, 0.2, 0], arm: [-0.9, 0, -0.1], elbow: -2.2, thigh: [-1.5, 0, 0.1], knee: 1.3, right: { arm: [0.3, 0, -0.5], elbow: -1.2, thigh: [-1.75, 0, 0.25], knee: 1.6 } },
  limp: { waist: [0, 0, 0], neck: [0, 0, 0], arm: [-0.2, 0, 0.35], elbow: -0.35, thigh: [-0.15, 0, 0.1], knee: 0.35 },
}

/** The poses a player can strike, in key order. */
export const STUNTS = [
  { key: '1', pose: 'swan', name: 'The Swan' },
  { key: '2', pose: 'desk', name: 'Working From Home' },
  { key: '3', pose: 'star', name: 'Star Employee' },
  { key: '4', pose: 'think', name: 'Deep in Thought' },
] as const satisfies readonly { key: string; pose: PoseName; name: string }[]

interface BoneSpec {
  part: Part
  mass: number
  at: readonly [number, number, number]
  shape: { kind: 'ball'; r: number } | { kind: 'box'; half: readonly [number, number, number] } | { kind: 'capsule'; half: number; r: number }
}
interface JointSpec {
  parent: Part
  child: Part
  at: readonly [number, number, number]
  hinge?: readonly [number, number]
}

export const BONES: readonly BoneSpec[] = [
  { part: 'pelvis', mass: 11, at: [0, 0.92, 0], shape: { kind: 'box', half: [0.15, 0.1, 0.11] } },
  { part: 'chest', mass: 17, at: [0, 1.24, 0], shape: { kind: 'box', half: [0.18, 0.19, 0.13] } },
  { part: 'head', mass: 6, at: [0, 1.74, 0], shape: { kind: 'ball', r: 0.25 } },
  { part: 'armL', mass: 2.6, at: [0.25, 1.24, 0], shape: { kind: 'capsule', half: 0.075, r: 0.065 } },
  { part: 'armR', mass: 2.6, at: [-0.25, 1.24, 0], shape: { kind: 'capsule', half: 0.075, r: 0.065 } },
  { part: 'foreL', mass: 2.4, at: [0.25, 0.94, 0], shape: { kind: 'capsule', half: 0.1, r: 0.07 } },
  { part: 'foreR', mass: 2.4, at: [-0.25, 0.94, 0], shape: { kind: 'capsule', half: 0.1, r: 0.07 } },
  { part: 'thighL', mass: 6.5, at: [0.1, 0.66, 0], shape: { kind: 'capsule', half: 0.1, r: 0.085 } },
  { part: 'thighR', mass: 6.5, at: [-0.1, 0.66, 0], shape: { kind: 'capsule', half: 0.1, r: 0.085 } },
  { part: 'shinL', mass: 4.5, at: [0.1, 0.27, 0], shape: { kind: 'capsule', half: 0.15, r: 0.08 } },
  { part: 'shinR', mass: 4.5, at: [-0.1, 0.27, 0], shape: { kind: 'capsule', half: 0.15, r: 0.08 } },
]

export const JOINTS: readonly JointSpec[] = [
  { parent: 'pelvis', child: 'chest', at: [0, 1.03, 0] },
  { parent: 'chest', child: 'head', at: [0, 1.47, 0] },
  { parent: 'chest', child: 'armL', at: [0.25, 1.38, 0] },
  { parent: 'chest', child: 'armR', at: [-0.25, 1.38, 0] },
  { parent: 'armL', child: 'foreL', at: [0.25, 1.1, 0], hinge: [-2.4, 0.05] },
  { parent: 'armR', child: 'foreR', at: [-0.25, 1.1, 0], hinge: [-2.4, 0.05] },
  { parent: 'pelvis', child: 'thighL', at: [0.1, 0.84, 0] },
  { parent: 'pelvis', child: 'thighR', at: [-0.1, 0.84, 0] },
  { parent: 'thighL', child: 'shinL', at: [0.1, 0.48, 0], hinge: [-0.05, 2.35] },
  { parent: 'thighR', child: 'shinR', at: [-0.1, 0.48, 0], hinge: [-0.05, 2.35] },
]

/** Target angles of a joint, named by its child part. Mirrors the left side for the right. */
export function target(p: Pose, child: Part): readonly [number, number, number] {
  const flip = (v: readonly [number, number, number]): readonly [number, number, number] => [v[0], -v[1], -v[2]]
  switch (child) {
    case 'chest': return p.waist
    case 'head': return p.neck
    case 'armL': return p.arm
    case 'armR': return flip(p.right?.arm ?? p.arm)
    case 'foreL': return [p.elbow, 0, 0]
    case 'foreR': return [p.right?.elbow ?? p.elbow, 0, 0]
    case 'thighL': return p.thigh
    case 'thighR': return flip(p.right?.thigh ?? p.thigh)
    case 'shinL': return [p.knee, 0, 0]
    case 'shinR': return [p.right?.knee ?? p.knee, 0, 0]
    default: return [0, 0, 0]
  }
}
