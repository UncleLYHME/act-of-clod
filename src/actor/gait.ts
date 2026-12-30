import { clamp, lerp, wrap } from '../core/math.ts'
import { frontKick, type FrontKick } from './front-kick.ts'
import { bend, plant, type Grade, type Foot } from './grade.ts'
import type { PersonId } from '../rules/people.ts'
import type { Soles } from './soles.ts'
import type { Pose } from './pose.ts'

export interface Step {
  boot?: Boot
  grade?: Grade
  brace?: { x: number; z: number; turn: number; stress: number }
  soles?: Soles
  /** Travel in the actor's frame when facing a handle during a side step. */
  travel?: { x: number; z: number }
  /** Where they are in the stride, in radians. Two steps to the turn. */
  phase: number
  /** 0 standing, 1 jogging, 2 running for it. */
  pace: number
  /** Metres per second upwards while nothing is underneath, or null. */
  rise: number | null
  /** Blend out at takeoff and back in as the ground approaches. */
  air: number
  /** The leading knee at takeoff, held until both feet return. */
  leftLead?: boolean
  /** How hard the mat threw them up. */
  rebound?: number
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
const THIGH = 0.36, CALF = 0.41, REACH = THIGH + CALF - .001, HIP = 0.08, SOLE = 0.071, TURN = 2 * Math.PI
const mix3 = (a: Triple, b: Triple, k: number): Triple => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]

/** Metres covered by one cycle. At a sprint the feet spend less time on the road. */
export function strideOf(who: PersonId, pace: number, across = 0): number {
  const stride = (1.46 + MANNERS[who].legs * 0.75) * (0.64 + 0.36 * Math.min(1, pace) + 0.91 * clamp(pace - 1)) * clamp(pace * 2, 0.18, 1)
  return stride * (1 - .36 * Math.abs(across))
}

function foot(phase: number, stride: number, support: number, rush: number, bend: number, go: number, sore: number): Foot {
  const u = wrap(phase - Math.PI) / TURN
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
  return { forward, lift, pitch, swing: t }
}

/** Solve from shoe to hip, keeping the joint lengths fixed. */
function leg(at: Foot, height: number, across = 0, forward = 1, lateral?: number) {
  // Lead sideways with the outside foot. The other comes up beside it
  // without crossing at the ankle. Allow for the tilted edge of the sole.
  const side = lateral ?? ((at.out ?? 0) + .14 * Math.abs(across) + clamp(at.forward, -.144, .144) * across)
  const x = at.forward * forward, drop = height - at.lift
  const edge = .0825 * side * (1 - (at.flat ?? 0)) / Math.max(.36, drop)
  // Extend the leading leg in the air. Pulling the whole pelvis down to meet
  // an outstretched foot makes the head dip twice in a single stride.
  const y = Math.min(drop - edge, Math.sqrt(Math.max(0.01, REACH ** 2 - x ** 2 - side ** 2)))
  const knee = Math.acos(clamp((x * x + y * y + side * side - THIGH ** 2 - CALF ** 2) / (2 * THIGH * CALF), Math.cos(2.33), 0.999))
  const span = THIGH + CALF * Math.cos(knee)
  const tilt = Math.asin(clamp(side / Math.max(.2, span), -.58, .58))
  const thigh = -Math.atan2(x, y) - Math.atan2(CALF * Math.sin(knee), span * Math.cos(tilt))
  const pitch = tilt ? Math.atan2(Math.sin(thigh), Math.cos(thigh) * Math.cos(tilt)) : thigh
  return { thigh, knee, ankle: at.pitch - pitch - knee, roll: .03 + tilt, planted: at.swing === undefined && y >= drop - edge }
}

const ease = (u: number): number => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u)

/** A planted foot and one instep swing. Everything is in the frame of
 * the hips, in metres. Contact happens 175 ms after the wind-up starts. */
export interface Instep { kind?: 'ball'; time: number; left: boolean; ahead: number; side: number; height: number }
export type Boot = Instep | FrontKick
export const STRIKE = .175
export const windUp = (t: number): number => ease(t / .088) * (1 - ease((t - .258) / .194))

function driveBall(boot: Instep) {
  const t = boot.time
  const through = ease((t - .078) / (STRIKE - .078)), follow = ease((t - STRIKE) / .107)
  const k = windUp(t)
  const forward = clamp(boot.ahead - .357, .028, .526)
  const lift = clamp(boot.height - .089, .046, .395)
  const shoe = {
    forward: lerp(-.342, forward, through) + follow * (.62 - forward),
    lift: lerp(.198, lift, through) + follow * (.485 - lift),
    pitch: lerp(.69, -.12, through) - .21 * follow,
  }
  return { k, drive: through, shoe, side: lerp(.063, clamp(boot.side - .118, -.083, .22), through), follow }
}

function swingLeg(m: Motion, boot: Boot, l: Foot, rFoot: Foot, across: number, along: number, sole: number): void {
  const { time: t, left } = boot, { pose: p } = m
  const high = boot.kind === 'kick'
  const { k, drive: through, shoe, side: reach, follow } = high
    ? { ...frontKick(boot), side: 0, follow: 0 } : driveBall(boot)
  // Leave room for the front wheel or spring pad as the shoe
  // rolls from toe-down to heel-down through the strike.
  const clearance = sole ? sole + .017 + .097 * Math.abs(Math.sin(shoe.pitch)) : 0
  // Blending knee angles shortens the leg non-linearly. Solve both feet
  // at the blended hip height so neither sole dips on entry or recovery.
  m.hips = lerp(m.hips, HIP + SOLE + (high ? .686 + .011 * through : .682 - .034 * Math.sin(t * Math.PI / .448)), k)
  const place = (f: Foot, kicking: boolean, dir: number) => {
    const out = (f.out ?? 0) + .14 * Math.abs(dir) + clamp(f.forward, -.144, .144) * dir
    const side = kicking ? reach : 0
    return leg({
      forward: lerp(f.forward * along, kicking ? shoe.forward : .008, k),
      lift: lerp(f.lift, kicking ? Math.max(clearance, shoe.lift) : sole, k),
      pitch: lerp(f.pitch, kicking ? shoe.pitch : 0, k),
    }, m.hips - HIP - SOLE, 0, 1, lerp(out, side, k))
  }
  const a = place(l, left, across), b = place(rFoot, !left, -across), e = left ? 1 : -1
  const r = p.right!
  p.thigh = [a.thigh, 0, a.roll]
  p.knee = a.knee
  r.thigh = [b.thigh, 0, b.roll]
  r.knee = b.knee
  m.ankles = [a.ankle, b.ankle]
  p.waist = mix3(p.waist, [high ? -.105 - .18 * through : .136 - .189 * through, e * (.39 - .69 * through), e * .215], k)
  p.neck = mix3(p.neck, [high ? .34 : .426 - .37 * follow, -p.waist[1], -e * .153], k)
  p.arm = mix3(p.arm, [e * (.58 * through - .26), 0, left ? .49 : 1.12], k)
  r.arm = mix3(r.arm!, [-e * (.58 * through - .26), 0, .4], k)
}

/** Draw the knees under the body first. Once the feet are down, solve
 * both legs from the soles up as the hips rise and the shoulders follow. */
export function getUp(to: Motion, progress: number, sole = 0): Motion & { roll: number } {
  const roll = ease(progress / 0.62), stand = ease((progress - 0.32) / 0.68)
  const hips = lerp(0.52 + sole, to.hips, stand), height = hips - HIP - SOLE - sole, { pose } = to
  // Leave one foot under the centre of mass. The other steps in from behind.
  const step = ease((progress - 0.54) / 0.38), arc = Math.sin(step * Math.PI)
  const l = leg({ forward: 0, lift: 0, pitch: 0 }, height)
  const r = leg({ forward: -0.18 * (1 - step), lift: 0.068 * arc, pitch: 0.33 * arc }, height)
  return {
    hips, roll, ankles: [l.ankle * roll, r.ankle * roll],
    pose: {
      waist: mix3([0.69, -0.08, 0.09], pose.waist, stand),
      neck: mix3([-0.4, 0, -0.08], pose.neck, stand),
      arm: mix3([-0.87, 0, 0.32], pose.arm, stand), elbow: lerp(-0.78, pose.elbow, stand),
      thigh: [l.thigh, 0, pose.thigh[2]], knee: l.knee,
      right: {
        arm: mix3([-0.34, 0, 0.72], pose.right?.arm ?? pose.arm, stand),
        elbow: lerp(-0.81, pose.right?.elbow ?? pose.elbow, stand),
        thigh: [r.thigh, 0, lerp(0.2, pose.right?.thigh?.[2] ?? pose.thigh[2], step)], knee: r.knee,
      },
    },
  }
}

/** Somebody on their own two feet. The same angles the ragdoll uses, so they can fall over half way through a step. */
export function gait(who: PersonId, s: Step): Motion & { heel: number } {
  const m = MANNERS[who], go = Math.min(1, s.pace * 2), rush = clamp(s.pace - 1)
  const across = s.travel?.x ?? 0, forward = s.travel?.z ?? 1
  const grade = s.grade
  const stride = strideOf(who, s.pace, across) * clamp(s.pace / 0.09) * (grade?.stride ?? 1)
  const support = Math.min(lerp(.198, .094, rush), .337 / stride)
  const leftFoot = foot(s.phase, stride, support, rush, m.knees, go, s.limp[0])
  const rightFoot = foot(s.phase + Math.PI, stride, support, rush, m.knees, go, s.limp[1])
  if (s.soles) {
    s.soles.roll(leftFoot, s.phase)
    s.soles.roll(rightFoot, s.phase + Math.PI)
  }
  const bounce = Math.sin(s.phase) ** 2
  const stand = lerp(REACH, lerp(0.748 - 0.077 * bounce, 0.663 + 0.122 * bounce, rush), go)
  const glide = s.soles?.glide ?? 0
  const height = lerp(stand, .741 - rush * .058 - .015 * bounce, glide) - s.squat * 0.18 - (grade ? bend(grade, go) : 0)
  if (grade) {
    plant(grade, leftFoot, 1, across * go, forward, stride, support)
    plant(grade, rightFoot, -1, across * go, forward, stride, support)
  }
  if (s.soles) {
    s.soles.fit(leftFoot, 0, s)
    s.soles.fit(rightFoot, 1, s)
  }
  if (grade || s.soles) {
    // Leave enough space to fold the knee before an uphill swing
    // reaches the hip. Crossing that point would invert the shin.
    const space = (f: Foot) => Math.sqrt(Math.max(.029, .1 - (f.forward * forward) ** 2))
    leftFoot.lift = Math.min(leftFoot.lift, height - space(leftFoot))
    rightFoot.lift = Math.min(rightFoot.lift, height - space(rightFoot))
  }
  // A straight leg can still be above the road. Delay the heel strike
  // until the ankle can reach the floor at this hip height. Odd = left.
  const l = leg(leftFoot, height, across * go, forward), r = leg(rightFoot, height, -across * go, forward)
  const half = Math.floor(s.phase / Math.PI), leading = half % 2 ? r : l
  const heel = half + (leading.planted ? 1 : 0)
  const swing = Math.sin(s.phase) * m.arms * go * forward, breath = Math.sin(s.t * 1.9) * (1 - go), glance = Math.sin(s.t * 0.55) * Math.sin(s.t * 0.23) * (1 - go)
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
      right = [0.08 + wild * 0.11, 0, 0.23]
      left = mix3(left, [-2.5 + wild * 0.5, 0, 0.5], rush)
      bendR = -1.23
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
    arm: left, elbow: bendL, thigh: [l.thigh, 0, l.roll], knee: l.knee, right: { arm: right, elbow: bendR, thigh: [r.thigh, 0, r.roll], knee: r.knee },
  }
  if (glide) {
    pose.waist = mix3(pose.waist, [.18 + .206 * rush, Math.sin(s.phase) * .214, Math.cos(s.phase) * .156], glide)
    pose.arm = mix3(pose.arm, [-.052 + swing * 1.16, 0, .33 + .2 * rush], glide)
    pose.right!.arm = mix3(right, [-.043 - swing, 0, .26], glide)
  }
  if (s.brace) {
    const { x, z, turn, stress } = s.brace
    pose.waist = [pose.waist[0] + .23 * z - .16 * stress, pose.waist[1] - .123 * turn, pose.waist[2] - .32 * x]
    pose.neck = [pose.neck[0] - .135 * z, lerp(pose.neck[1], 0, stress) - .32 * turn, pose.neck[2] + .14 * x]
    pose.arm = mix3(pose.arm, [-.478, 0, .786 - .131 * turn], stress)
    pose.elbow = lerp(pose.elbow, -.898, stress)
    pose.right!.arm = mix3(pose.right!.arm!, [.34, 0, .512 + .17 * turn], stress)
    pose.right!.elbow = lerp(bendR, -.486, stress)
  }
  const hips = HIP + height + SOLE + (grade?.y ?? 0)
  if (s.rise === null || s.air <= 0) {
    const step = { pose, hips, heel, ankles: [l.ankle, r.ankle] as [number, number] }
    if (s.boot) swingLeg(step, s.boot, leftFoot, rightFoot, across * go, forward, s.soles?.sole ?? 0)
    return step
  }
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
    hips: lerp(hips, 0.88, k), heel,
    ankles: [lerp(l.ankle, jump.ankles[0], k), lerp(r.ankle, jump.ankles[1], k)],
  }
}

/** One knee leads, with the opposite arm. Reach for the ground on the
 * way down. The case has weight, so its arm stays lower than the free one. */
function aloft(m: Manner, s: Step, rise: number): Pose & { ankles: [number, number] } {
  const left = s.leftLead ?? true, run = ease(s.pace / 1.5)
  const tuck = 1 - ease(Math.abs(rise) / 6.5), land = ease((1.6 - rise) / 6)
  const lift = 0.64 + 0.36 * run, bend = Math.min(1, m.knees + 0.24)
  const side = (lead: boolean, loaded: boolean) => {
    const thigh = lead
      ? lerp(-lift * (1.06 + 0.41 * tuck), -0.62, land)
      : lerp(0.3 * run - 0.22 * tuck, -0.32, land)
    const knee = lead
      ? lerp(1.1 * bend, 0.48, land)
      : lerp((0.88 + 0.48 * tuck) * bend, 0.76, land)
    const pitch = lead ? lerp(0.12, -0.19, land) : lerp(0.86, 0.24, land)
    const reach = loaded ? -1.22 : -1.83
    const arm = lead
      ? lerp(0.42 * run + 0.26 + 0.11 * tuck, -0.22, land)
      : lerp(reach * lift - 0.14 * tuck, -0.74, land)
    const elbow = m.flat === 'zombie' ? -0.14 : loaded ? -0.56 : -0.92
    // Springing vertically, both feet leave at once. Throw the arms
    // out, tuck the knees at the top, then open up for the landing.
    const spring = (s.rebound ?? 0) * (1 - .66 * run)
    const hip = lerp(thigh, -.22 - 1.08 * tuck - (lead ? .14 : 0), spring)
    const fold = lerp(knee, (.48 + 1.17 * tuck) * bend, spring)
    return {
      thigh: [hip, 0, .065 + spring * .11] as const, knee: fold,
      ankle: lerp(pitch, .18 + .31 * (1 - land), spring) - hip - fold,
      arm: [lerp(arm, -.36 - .56 * tuck, spring), 0, lerp(.29 + .16 * tuck + .48 * land, (loaded ? .76 : 1.25) + .55 * tuck, spring)] as const,
      elbow: lerp(elbow, -.35, spring),
    }
  }
  const l = side(left, false), r = side(!left, true)
  const twist = (left ? -1 : 1) * 0.16 * run * (1 - land)
  return {
    waist: [lerp(0.1 + 0.15 * run, -0.08, land), twist, -0.45 * twist],
    neck: [lerp(-0.23, 0.15, land), -twist, 0.45 * twist],
    arm: l.arm, elbow: l.elbow, thigh: l.thigh, knee: l.knee, right: r, ankles: [l.ankle, r.ankle],
  }
}

/** Standing still with somebody else's arms: the poses work on the ground as well. */
export function flaunt(stance: Pose, stunt: Pose): Pose {
  return { ...stance, waist: [stunt.waist[0] * 0.4, stunt.waist[1], stunt.waist[2]], neck: [stunt.neck[0] * 0.5, stunt.neck[1], stunt.neck[2]], arm: stunt.arm, elbow: stunt.elbow, right: { ...stance.right, arm: stunt.right?.arm ?? stunt.arm, elbow: stunt.right?.elbow ?? stunt.elbow } }
}
