import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import type { Pose } from './pose.ts'
import type { Stance } from './stance.ts'

export const HAND_DROP = .17
const UPPER = .28, LOWER = .16 + HAND_DROP
const along = new THREE.Vector3(), bend = new THREE.Vector3(), joint = new THREE.Vector3()
const direction = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), turn = new THREE.Quaternion()
const forward = new THREE.Vector3(0, 0, 1), horizontal = new THREE.Quaternion().setFromUnitVectors(down, forward)
const local = new THREE.Quaternion(), pivot = new THREE.Vector3()
const upperBody = ['chest', 'head', 'armL', 'armR', 'foreL', 'foreR'] as const

/** A push follows the hand from the waist, without moving the planted
 * feet. Rotate the torso as a unit rather than stretching either bone. */
function follow(body: Stance, shoulder: THREE.Vector3, at: THREE.Vector3, frame: THREE.Quaternion, k: number): void {
  const gap = at.distanceTo(shoulder)
  if (gap < .515) return
  const hips = body.get('pelvis')!
  pivot.set(0, .11, 0).applyQuaternion(hips.q).add(hips.p)
  along.copy(shoulder).sub(pivot)
  direction.copy(at).sub(pivot)
  bend.crossVectors(along, direction)
  if (bend.lengthSq() < 1e-6) return
  const lean = .235 * THREE.MathUtils.smoothstep(gap, .515, .7) * k
  turn.setFromAxisAngle(bend.normalize(), lean)
  // Stop the lean short of the opening panel. Frame Z points out
  // through the handle, 153 mm from the middle of the leaf.
  const face = body.get('head')!.p
  const normal = direction.set(0, 0, 1).applyQuaternion(frame)
  const before = along.copy(face).sub(at).dot(normal)
  const after = along.copy(face).sub(pivot).applyQuaternion(turn).add(pivot).sub(at).dot(normal)
  if (after < .185 && after < before) turn.setFromAxisAngle(bend, lean * clamp((before - .185) / (before - after)))
  for (const part of upperBody) {
    const bone = body.get(part)!
    bone.p.sub(pivot).applyQuaternion(turn).add(pivot)
    bone.q.premultiply(turn)
  }
  shoulder.sub(pivot).applyQuaternion(turn).add(pivot)
}

/** Pass the case behind the belt. Even nose-to-door there is room here
 * for the case and both hands. Both wrists meet before the weight moves. */
export class Handover {
  private readonly arm = new Reach()
  private tuck = 0
  private phase = 0

  /** After a car exit or a fall, start with the hand that held the
   * case. The first stride can begin before the pass is complete. */
  resume(left: boolean): void {
    this.phase = left ? 1 : 0
    this.tuck = 0
  }

  step(dt: number, carry: boolean, left: boolean): void {
    // Let the arm finish its stride before crossing the back. Keep it
    // tucked until the case is clear of both legs on the return.
    this.tuck = clamp(this.tuck + dt * (carry || this.phase > .11 ? 6.5 : -4.15))
    if ((left && this.tuck < .32) || (this.phase === 1 && this.tuck < .96)) return
    this.phase = clamp(this.phase + dt * (left ? 3.34 : -2.91))
  }

  get left(): boolean { return this.phase >= .5 }
  get moving(): boolean { return this.phase > 0 || this.tuck > 0 }
  get sharing(): number {
    return 1 - THREE.MathUtils.smoothstep(Math.abs(this.phase - .5), .045, .5)
  }
  get turn(): number { return -Math.PI * this.phase }

  solve(body: Stance, reach?: Reach): void {
    if (!this.tuck && !this.phase) return
    const { p, q } = body.get('pelvis')!, arm = this.arm
    const a = this.phase * Math.PI, arc = Math.sin(a)
    arm.handoff = 'pass'
    for (const side of ['L', 'R'] as const) {
      const carrier = (side === 'L') === this.left
      arm.side = side
      const far = carrier ? Math.cos(a) : 0
      const forward = carrier ? arc : 1
      arm.at.set(-.475 * far, .104 + .072 * forward ** 2, -.185 - .235 * forward).applyQuaternion(q).add(p)
      arm.weight = carrier ? Math.max(this.sharing, this.tuck) : this.sharing
      if (!carrier && reach?.side === side) arm.weight *= 1 - (1 - arm.weight) * reach.weight
      arm.curl = arm.weight
      arm.solve(body)
    }
  }
}

function greet(pose: Pose, k: number): void {
  const ease = THREE.MathUtils.lerp
  pose.waist = [pose.waist[0], ease(pose.waist[1], -.14, k), pose.waist[2] + .076 * k]
  pose.neck = [pose.neck[0] - .04 * k, ease(pose.neck[1], .14, k), pose.neck[2] - .126 * k]
}

/** Shorten the case swing on approach, then turn the shoulders into
 * the pull. Leave the other hand clear of the latch. */
export function prepareReach(pose: Pose, hips: THREE.Vector3, yaw: number, tuck: number, reach?: Reach, left = false): void {
  const ease = THREE.MathUtils.lerp
  if (tuck) {
    const a = pose.right?.arm ?? pose.arm, e = pose.right?.elbow ?? pose.elbow
    pose.right = { ...pose.right, arm: [ease(a[0], .38, tuck), a[1], ease(a[2], .09, tuck)], elbow: ease(e, -.24, tuck) }
    if (left) {
      pose.arm = [ease(pose.arm[0], .38, tuck), pose.arm[1], ease(pose.arm[2], .12, tuck)]
      pose.elbow = ease(pose.elbow, -.24, tuck)
    }
  }
  if (!reach) return
  const k = reach.weight, side = reach.side === 'L' ? 1 : -1
  if (reach.waving) return greet(pose, k)
  if (reach.brace) {
    const keep = reach.blendFromOther && reach.other
    if (keep && k < 1) prepareReach(pose, hips, yaw, 0, keep)
    const lean = reach.lean ?? .27
    pose.waist = [ease(pose.waist[0], lean, k), pose.waist[1] * (1 - k), pose.waist[2] * (1 - k)]
    pose.neck = [ease(pose.neck[0], .025 - .67 * (lean - .27), k), keep ? pose.neck[1] * (1 - k) : pose.neck[1], pose.neck[2]]
    return
  }
  if (reach.sweep !== undefined) {
    // Wind the free shoulder back, then bring the chest through with
    // the palm. For something low, bend from the hips above fixed feet.
    const wave = reach.other?.waving ? reach.other.weight : 0
    const lead = reach.sweep * k * (1 - wave), low = clamp((hips.y + .31 - reach.at.y) * 2.2)
    const far = THREE.MathUtils.smoothstep(direction.copy(reach.at).sub(hips).setY(0).length(), .32, .75)
    const tilt = lead * (.27 * far + .39 * low)
    pose.waist = [pose.waist[0] + tilt, pose.waist[1] - lead * (.38 + .43 * far), pose.waist[2] + .085 * lead]
    pose.neck = [pose.neck[0] - .58 * tilt, pose.neck[1] + .48 * lead, pose.neck[2]]
    if (wave) greet(pose, wave)
    return
  }
  const behind = THREE.MathUtils.smoothstep(-direction.copy(reach.at).sub(hips).applyAxisAngle(down, yaw).z, -.2, .08)
  pose.waist = [pose.waist[0] + k * (.068 - .198 * behind), pose.waist[1] + k * side * (.8 * behind - .16), pose.waist[2] - k * side * .11]
  pose.neck = [pose.neck[0] + .14 * k, pose.neck[1] + side * .29 * k, pose.neck[2]]
  if (side < 0) {
    pose.arm = [ease(pose.arm[0], .32, k), pose.arm[1], pose.arm[2]]
    pose.elbow = ease(pose.elbow, -.22, k)
  }
}

/** A grip in world space. X runs along the bar, Z faces the wrist. */
export class Reach {
  side: 'L' | 'R' = 'L'
  readonly at = new THREE.Vector3()
  readonly frame = new THREE.Quaternion()
  weight = 0
  /** How far the fingers have closed over the bar. */
  curl = 0
  /** The wrist lines up before the fingers curl. A transfer can keep the
   * arm fully extended while moving between two grips. */
  align = 0
  /** On a door, the direction along the bar to its spindle and free
   * edge in the hand's own frame. Zero for other kinds of grip. */
  lever = 0
  get alignment(): number { return this.lever ? THREE.MathUtils.smoothstep(this.weight, .025, .735) : this.align }
  /** Draw the elbow back to let the wrist pass around a projecting edge. */
  trail = 0
  /** Signed lead of the striking shoulder, from wind-up to follow-through. */
  sweep?: number
  waving = false
  /** Square both shoulders behind a moving handle. */
  brace = false
  /** Continue the other hand’s existing grip through a change of lead. */
  blendFromOther = false
  lean?: number
  /** A swinging latch can move beyond the span of a straight arm. */
  follow = false
  handoff?: 'pass' | 'lift'
  scale = 1
  /** Solved second. The other hand can meet a briefcase handle, or
   * the same arm can ease out of a wave over a new reach. */
  other?: Reach

  /** Rotate at the shoulder and elbow, keeping both bone lengths even if
   * the moving handle leaves the hand before the arm has dropped. */
  solve(body: Stance): void {
    if (!this.weight) return
    const side = this.side === 'L' ? 1 : -1
    const upper = body.get(`arm${this.side}`)!, lower = body.get(`fore${this.side}`)!
    const shoulder = joint.set(0, .14, 0).applyQuaternion(upper.q).add(upper.p)
    if (this.follow) {
      // Let the torso straighten as the fingers open. Once the grip is
      // gone the door should not keep pulling the face along behind it.
      follow(body, shoulder, this.at, this.frame, this.weight * this.curl)
      this.curl = Math.min(this.curl, 1 - THREE.MathUtils.smoothstep(shoulder.distanceTo(this.at), .609, .664))
    }
    const { p: pelvis, q: facing } = body.get('pelvis')!
    along.copy(this.at).sub(pelvis).divideScalar(this.scale).add(pelvis).sub(shoulder)
    const distance = along.length()
    if (distance < 1e-5) return
    along.divideScalar(distance)
    // The elbow hangs below the line of pull, slightly out from the ribs.
    // Behind the belt a downward pole can line up with the target.
    // Keep the elbow pointing out as the wrist passes the hip.
    // A case going through a car door leads with the elbow to clear
    // the rear pillar, then comes back in to rest against the hip.
    if (this.waving) bend.set(.92, -.49, -.32).applyQuaternion(facing)
    else if (this.handoff) bend.set((.94 - .96 * this.trail) * side, -.18 - .48 * this.trail, -.95 + 1.76 * this.trail)
      .applyQuaternion(facing)
    else bend.set(side * (.52 - .37 * this.trail), -1 + .52 * this.trail, -.48 - 1.02 * this.trail)
      .applyQuaternion(body.get('chest')!.q)
    bend.addScaledVector(along, -bend.dot(along))
    if (bend.lengthSq() < 1e-6) bend.set(side, 0, 0).addScaledVector(along, -side * along.x)
    bend.normalize()
    // A released elbow softens before full extension. A closed hand must
    // still meet the real handle all the way out to the arm's full length.
    const pad = .105 * (1 - (this.sweep === undefined ? this.curl : clamp(this.sweep)))
    const start = UPPER + LOWER - pad
    const d = distance > start && pad ? start + pad * (1 - Math.exp((start - distance) / pad)) : clamp(distance, .22, UPPER + LOWER)
    const projection = (d * d + UPPER ** 2 - LOWER ** 2) / (2 * d)
    const offset = Math.sqrt(Math.max(0, UPPER ** 2 - projection ** 2))
    // Solve in the actor's frame. A world-space aim can cross a half
    // turn mid-blend and send the wrist around the other side of the elbow.
    local.copy(facing).invert()
    const aim = (q: THREE.Quaternion, length: number, out: number) => {
      direction.copy(along).multiplyScalar(length).addScaledVector(bend, out).normalize().applyQuaternion(local)
      // The carrying forearm can point straight up. Aim from horizontal
      // here to keep a half turn out of the cuff and wrist.
      if ((this.handoff === 'lift' || this.waving) && q === lower.q) turn.setFromUnitVectors(forward, direction).multiply(horizontal)
      else turn.setFromUnitVectors(down, direction)
      q.slerp(turn.premultiply(facing), this.weight)
    }
    aim(upper.q, projection, offset)
    aim(lower.q, d - projection, -offset)
    upper.p.set(0, -.14, 0).applyQuaternion(upper.q).add(shoulder)
    joint.set(0, -.14, 0).applyQuaternion(upper.q).add(upper.p)
    lower.p.set(0, -.16, 0).applyQuaternion(lower.q).add(joint)
  }
}
