import type { PersonId } from '../rules/people.ts'
import type { Pose } from './pose.ts'

export interface Step {
  /** Where they are in the stride, in radians. Two steps to the turn. */
  phase: number
  /** 0 standing, 1 jogging, 2 running for it. */
  pace: number
  /** Metres per second upwards while nothing is underneath, or null. */
  rise: number | null
  /** Seconds since the game started, for breathing. */
  t: number
  /** 0..1: how far the knees have given way after landing. */
  squat: number
  /** 0..1: how badly the left leg and the right leg are doing. */
  limp: readonly [number, number]
}
type Triple = [number, number, number]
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
/** Hip to knee, knee to sole, and how far the hips are under the middle of the pelvis. */
const THIGH = 0.36, SHIN = 0.48, HIP = 0.08
const mix = (a: number, b: number, k: number): number => a + (b - a) * k
const mix3 = (a: Triple, b: Triple, k: number): Triple => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]

/** Metres covered by one full turn of `phase`: feet that slide look like skating. */
export function strideOf(who: PersonId, pace: number): number {
  return 4 * (THIGH + SHIN) * Math.sin(reach(MANNERS[who], pace))
}
const reach = (m: Manner, pace: number): number => m.legs * (pace < 1 ? 0.55 + 0.45 * pace : 1 + 0.4 * (pace - 1))

/** Somebody on their own two feet. The same angles the ragdoll uses, so they can fall over half way through a step. */
export function gait(who: PersonId, s: Step): Pose {
  const m = MANNERS[who], go = Math.min(1, s.pace * 2), rush = Math.max(0, Math.min(1, s.pace - 1))
  if (s.rise !== null) return aloft(m, s, s.rise)
  const leg = (at: number, sore: number): { thigh: number; knee: number } => {
    const swing = Math.sin(at), lift = Math.max(0, Math.cos(at))
    return { thigh: -swing * reach(m, s.pace) * go * (1 - sore * 0.55) - s.squat * 0.95, knee: 0.05 + lift * m.knees * go * (1 - sore * 0.8) * (0.75 + rush * 0.35) + s.squat * 1.7 }
  }
  const l = leg(s.phase, s.limp[0]), r = leg(s.phase + Math.PI, s.limp[1])
  const swing = Math.sin(s.phase) * m.arms * go, breath = Math.sin(s.t * 1.9) * (1 - go), glance = Math.sin(s.t * 0.55) * Math.sin(s.t * 0.23) * (1 - go)
  // the arm goes with the other leg
  let left: Triple = [swing, 0, 0.12 + breath * 0.03], right: Triple = [-swing, 0, 0.12 + breath * 0.03], bendL = m.elbow * mix(0.35, 1, go), bendR = bendL
  const wild = Math.sin(s.phase * 2)
  switch (m.flat) {
    case 'flail':
      left = mix3(left, [-2.75 + wild * 0.35, 0, 0.45 + swing * 0.7], rush)
      right = mix3(right, [-2.75 - wild * 0.35, 0, 0.45 - swing * 0.7], rush)
      bendL = bendR = mix(bendL, -0.35, rush)
      break
    case 'handbag':
      // one arm never lets go of it
      right = [-0.55 + wild * 0.05, 0, 0.18]
      left = mix3(left, [-2.5 + wild * 0.5, 0, 0.5], rush)
      bendR = -1.75
      break
    case 'hero':
      bendL = bendR = mix(bendL, -1.6, rush)
      break
    case 'zombie':
      left = mix3(left, [-1.55 + swing * 0.12, 0, 0.05], rush)
      right = mix3(right, [-1.55 - swing * 0.12, 0, 0.05], rush)
      break
    default: { const never: never = m.flat; throw new Error(String(never)) }
  }
  const hurt = s.limp[0] - s.limp[1]
  return {
    waist: [m.lean * go + rush * 0.22 + s.squat * 0.5 + breath * 0.015, Math.sin(s.phase) * 0.16 * go, Math.cos(s.phase) * m.waddle * go + hurt * 0.12 * go],
    neck: [-(m.lean * go + rush * 0.2) * 0.8 - s.squat * 0.3, glance * 0.7, -Math.cos(s.phase) * m.waddle * 0.6 * go],
    arm: left, elbow: bendL, thigh: [l.thigh, 0, 0.03], knee: l.knee, right: { arm: right, elbow: bendR, thigh: [r.thigh, 0, 0.03], knee: r.knee },
  }
}

/** Up: knees and hope. Down: windmills. */
function aloft(m: Manner, s: Step, rise: number): Pose {
  const down = Math.max(0, Math.min(1, -rise / 7)), up = 1 - down, spin = s.t * 17
  const wheel = (at: number): Triple => mix3([-2.2, 0, 0.5], [-1.9 + Math.sin(at) * 1.1, 0, 0.75 + Math.cos(at) * 0.45], down)
  return {
    waist: [0.12 * up - 0.12 * down, 0, 0], neck: [-0.15, 0, 0], arm: wheel(spin), elbow: m.elbow * 0.4,
    thigh: [-1.15 * up - 0.35 * down, 0, 0.1], knee: 1.5 * up * Math.min(1, m.knees) + 0.6 * down,
    right: { arm: wheel(spin + Math.PI), elbow: m.elbow * 0.4, thigh: [0.25 * up - 0.6 * down, 0, 0.1], knee: 0.7 * up * Math.min(1, m.knees) + 0.85 * down },
  }
}

/** How high the pelvis is when the lower foot is on the ground. */
export function standing(p: Pose): number {
  const drop = (thigh: number, knee: number): number => THIGH * Math.cos(thigh) + SHIN * Math.cos(thigh + knee)
  return HIP + Math.max(drop(p.thigh[0], p.knee), drop(p.right?.thigh?.[0] ?? p.thigh[0], p.right?.knee ?? p.knee))
}

/** Standing still with somebody else's arms: the poses work on the ground as well. */
export function flaunt(stance: Pose, stunt: Pose): Pose {
  return { ...stance, waist: [stunt.waist[0] * 0.4, stunt.waist[1], stunt.waist[2]], neck: [stunt.neck[0] * 0.5, stunt.neck[1], stunt.neck[2]], arm: stunt.arm, elbow: stunt.elbow, right: { ...stance.right, arm: stunt.right?.arm ?? stunt.arm, elbow: stunt.right?.elbow ?? stunt.elbow } }
}
