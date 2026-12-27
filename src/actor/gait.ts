import { clamp, lerp, wrap } from '../core/math.ts'
import type { PersonId } from '../rules/people.ts'
import type { Pose } from './pose.ts'

export interface Step {
  /** Where they are in the stride, in radians. Two steps to the turn. */
  phase: number
  /** 0 standing, 1 jogging, 2 running for it. */
  pace: number
  /** Metres per second upwards while nothing is underneath, or null. */
  rise: number | null
  /** Blend out at takeoff and back in as the ground approaches. */
  air: number
  /** Seconds since the game started, for breathing. */
  t: number
  /** 0..1: how far the knees have given way after landing. */
  squat: number
  /** 0..1: how badly the left leg and the right leg are doing. */
  limp: readonly [number, number]
}
type Triple = readonly [number, number, number]
interface Motion {
  pose: Pose
  hips: number
  /** Shoe pitch relative to each shin. */
  ankles: [number, number]
}
interface Manner {
  /** How far the legs go, how high the knees come, and how far the arms swing. */
  legs: number
  knees: number
  arms: number
  elbow: number
  /** Side to side, and how far they lean into it. */
  waddle: number
  lean: number
  /** What the arms do at full speed. */
  flat: 'flail' | 'handbag' | 'hero' | 'zombie'
}

/** Nobody in this family walks like anybody else. */
const MANNERS: Record<PersonId, Manner> = {
  gary: { legs: 0.62, knees: 1.15, arms: 0.55, elbow: -0.55, waddle: 0.07, lean: 0.1, flat: 'flail' },
  nana: { legs: 0.44, knees: 0.9, arms: 0.22, elbow: -1.5, waddle: 0.17, lean: 0.24, flat: 'handbag' },
  dusty: { legs: 0.78, knees: 1.35, arms: 0.8, elbow: -1.05, waddle: 0.05, lean: -0.06, flat: 'hero' },
  unit: { legs: 0.58, knees: 0.12, arms: 0.7, elbow: 0, waddle: 0.12, lean: 0, flat: 'zombie' },
}
/** Pivots match the ragdoll joints and the shoe hanging 20 cm below the shin. */
const THIGH = 0.36, CALF = 0.41, HIP = 0.08, SOLE = 0.071, TURN = 2 * Math.PI
const mix3 = (a: Triple, b: Triple, k: number): Triple => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]

/** Metres covered by one cycle. At a sprint the feet spend less time on the road. */
export function strideOf(who: PersonId, pace: number): number {
  return (1.46 + MANNERS[who].legs * 0.75) * (0.64 + 0.36 * Math.min(1, pace) + 0.91 * clamp(pace - 1)) * clamp(pace * 2, 0.18, 1)
}

interface Foot { forward: number; lift: number; pitch: number }

function foot(phase: number, stride: number, rush: number, bend: number, go: number, sore: number): Foot {
  const u = wrap(phase - Math.PI) / TURN
  const support = Math.min(lerp(0.198, 0.094, rush), 0.337 / stride)
  // While the sole is down, move the ankle back exactly as far as the body advances.
  if (Math.abs(u) <= support) return { forward: -u * stride, lift: 0, pitch: 0 }
  const t = ((u < 0 ? 1 + u : u) - support) / (1 - 2 * support)
  const arc = Math.sin(Math.PI * t), back = Math.cos(Math.PI * t)
  // Match the speed of the pavement at both ends of the swing. Kick the heel
  // up early, then bring the knee through before reaching out for the next step.
  const follow = t * (1 - t) * (1 - 2 * t) * (1 - 0.8 * arc)
  const forward = stride * (support * (2 * t * t * (3 - 2 * t) - 1) - (1 - 2 * support) * follow)
  const spring = go * (1 - 0.45 * sore) * (0.54 + bend * 0.4)
  const lift = arc * (0.19 + 0.16 * rush) * spring * (1 + 0.62 * back)
  const pitch = arc * (0.22 + 0.57 * rush) * spring * (0.4 + back)
  return { forward, lift, pitch }
}

/** Solve from shoe to hip, keeping the joint lengths fixed. */
function leg(at: Foot, height: number): { thigh: number; knee: number; ankle: number } {
  // Extend the leading leg in the air. Pulling the whole pelvis down to meet
  // an outstretched foot makes the head dip twice in a single stride.
  const x = at.forward, y = Math.min(height - at.lift, Math.sqrt(Math.max(0.01, 0.769 ** 2 - x ** 2)))
  const knee = Math.acos(clamp((x * x + y * y - THIGH ** 2 - CALF ** 2) / (2 * THIGH * CALF), Math.cos(2.33), 0.999))
  const thigh = -Math.atan2(x, y) - Math.atan2(CALF * Math.sin(knee), THIGH + CALF * Math.cos(knee))
  return { thigh, knee, ankle: at.pitch - thigh - knee }
}

/** Somebody on their own two feet. The same angles the ragdoll uses, so they can fall over half way through a step. */
export function gait(who: PersonId, s: Step): Motion {
  const m = MANNERS[who], go = Math.min(1, s.pace * 2), rush = clamp(s.pace - 1)
  const stride = strideOf(who, s.pace) * clamp(s.pace / 0.09)
  const leftFoot = foot(s.phase, stride, rush, m.knees, go, s.limp[0])
  const rightFoot = foot(s.phase + Math.PI, stride, rush, m.knees, go, s.limp[1])
  const bounce = Math.sin(s.phase) ** 2
  const stand = lerp(0.769, lerp(0.748 - 0.077 * bounce, 0.663 + 0.122 * bounce, rush), go)
  const height = stand - s.squat * 0.18
  const l = leg(leftFoot, height), r = leg(rightFoot, height)
  const swing = Math.sin(s.phase) * m.arms * go, breath = Math.sin(s.t * 1.9) * (1 - go), glance = Math.sin(s.t * 0.55) * Math.sin(s.t * 0.23) * (1 - go)
  // the arm goes with the other leg
  let left: Triple = [swing, 0, 0.12 + breath * 0.03], right: Triple = [-swing, 0, 0.12 + breath * 0.03], bendL = m.elbow * lerp(0.35, 1, go), bendR = bendL
  const wild = Math.sin(s.phase * 2)
  switch (m.flat) {
    case 'flail':
      left = mix3(left, [-0.35 + swing * 1.56, 0, 0.28 + wild * 0.08], rush)
      right = mix3(right, [-0.35 - swing * 1.56, 0, 0.28 - wild * 0.08], rush)
      bendL = bendR = lerp(bendL, -1.32, rush)
      break
    case 'handbag':
      // one arm never lets go of it
      right = [-0.55 + wild * 0.05, 0, 0.18]
      left = mix3(left, [-2.5 + wild * 0.5, 0, 0.5], rush)
      bendR = -1.75
      break
    case 'hero':
      bendL = bendR = lerp(bendL, -1.6, rush)
      break
    case 'zombie':
      left = mix3(left, [-1.55 + swing * 0.12, 0, 0.05], rush)
      right = mix3(right, [-1.55 - swing * 0.12, 0, 0.05], rush)
      break
    default: { const never: never = m.flat; throw new Error(String(never)) }
  }
  const hurt = s.limp[0] - s.limp[1]
  const pose: Pose = {
    waist: [m.lean * go + rush * 0.22 + s.squat * 0.5 + breath * 0.015, Math.sin(s.phase) * 0.16 * go, Math.cos(s.phase) * m.waddle * go + hurt * 0.12 * go],
    neck: [-(m.lean * go + rush * 0.2) * 0.8 - s.squat * 0.3, glance * 0.7, -Math.cos(s.phase) * m.waddle * 0.6 * go],
    arm: left, elbow: bendL, thigh: [l.thigh, 0, 0.03], knee: l.knee, right: { arm: right, elbow: bendR, thigh: [r.thigh, 0, 0.03], knee: r.knee },
  }
  const hips = HIP + height + SOLE
  if (s.rise === null || s.air <= 0) return { pose, hips, ankles: [l.ankle, r.ankle] }
  const k = s.air * s.air * (3 - 2 * s.air)
  const jump = aloft(m, s, s.rise)
  const mix = (a: Triple, b: Triple): Triple => mix3(a, b, k)
  const limb = (a: Pose | Pose['right'], b: Pose | Pose['right']) => ({
    arm: mix(a?.arm ?? pose.arm, b?.arm ?? jump.arm),
    elbow: lerp(a?.elbow ?? pose.elbow, b?.elbow ?? jump.elbow, k),
    thigh: mix(a?.thigh ?? pose.thigh, b?.thigh ?? jump.thigh),
    knee: lerp(a?.knee ?? pose.knee, b?.knee ?? jump.knee, k),
  })
  return {
    pose: { waist: mix(pose.waist, jump.waist), neck: mix(pose.neck, jump.neck), ...limb(pose, jump), right: limb(pose.right, jump.right) },
    hips: lerp(hips, 0.88, k), ankles: [l.ankle * (1 - k), r.ankle * (1 - k)],
  }
}

/** Up: knees and hope. Down: windmills. */
function aloft(m: Manner, s: Step, rise: number): Pose {
  const down = clamp((1 - rise) / 8), up = 1 - down, spin = s.t * 17
  const tuck = 1 - clamp(Math.abs(rise) / 7)
  const wheel = (at: number): Triple => mix3([-1.65 - tuck * 0.8, 0, 0.38 + tuck * 0.32], [-1.9 + Math.sin(at) * 1.1, 0, 0.75 + Math.cos(at) * 0.45], down)
  return {
    waist: [0.12 * up - 0.12 * down, 0, 0], neck: [-0.15, 0, 0], arm: wheel(spin), elbow: m.elbow * 0.4,
    thigh: [-(0.78 + tuck * 0.65) * up - 0.35 * down, 0, 0.1], knee: 1.5 * up * Math.min(1, m.knees) + 0.6 * down,
    right: { arm: wheel(spin + Math.PI), elbow: m.elbow * 0.4, thigh: [(0.4 - tuck * 0.7) * up - 0.6 * down, 0, 0.1], knee: 0.7 * up * Math.min(1, m.knees) + 0.85 * down },
  }
}

/** Standing still with somebody else's arms: the poses work on the ground as well. */
export function flaunt(stance: Pose, stunt: Pose): Pose {
  return { ...stance, waist: [stunt.waist[0] * 0.4, stunt.waist[1], stunt.waist[2]], neck: [stunt.neck[0] * 0.5, stunt.neck[1], stunt.neck[2]], arm: stunt.arm, elbow: stunt.elbow, right: { ...stance.right, arm: stunt.right?.arm ?? stunt.arm, elbow: stunt.right?.elbow ?? stunt.elbow } }
}
