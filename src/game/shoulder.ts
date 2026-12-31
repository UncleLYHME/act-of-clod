import type { Collider } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { clamp, damp, wrap } from '../core/math.ts'
import { FEET, RAPIER, type Physics } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { besideCar, GROUPS } from './overlook.ts'
import { leanToGlass, type Lookout } from './cabin-view.ts'
import { LatchView } from './latch-view.ts'
import { gestureView } from './gesture-view.ts'

const STILL = { x: 0, y: 0, z: 0, w: 1 }, UP = new THREE.Vector3(0, 1, 0)
const LENS = new RAPIER.Ball(.32), EYE = new RAPIER.Ball(.23), BODY = new RAPIER.Ball(.39)
const PASSING = new RAPIER.Ball(.56), TRAFFIC = new RAPIER.Ball(1.64)
const SOLID = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC
const P = new THREE.Vector3(), D = new THREE.Vector3(), proposed = new THREE.Vector3()

export interface FootView {
  at: THREE.Vector3
  slope: number | null
  airborne?: boolean
  falling?: boolean
  recovering?: boolean
  mowing?: boolean
  field?: number
  orbit?: { x: number; z: number; weight: number }
  striker?: number
  railPitch?: number
  pullBack?: number
  lookout?: Lookout
  valve?: number
  sidestep?: number
  seated?: boolean
  nozzle?: boolean
  detail?: number
  inspectPitch?: number
  counterPitch?: number
  gesture?: number
  carrying?: number
  panorama?: boolean
  hand?: THREE.Vector3
  atLatch?: boolean
  counterTurn?: number
  workingHand?: 'L' | 'R'
  turnTo?: number
  gate?: Thing
}

/** A tumble in a small room can start and end inside the usual
 * fade distance. Dissolve across the change in pose, with a hard
 * cut only if the lens is actually about to enter the body. */
export function tumbleFade(previous: number, wanted: number, gap: number, dt: number): number {
  const fade = clamp(wanted, previous - dt * 6, previous + dt * 6)
  return Math.min(fade, THREE.MathUtils.smoothstep(gap, .36, .61))
}

/** Room bounds end on different sides of the wall at the front and rear
 * entrances. Stay at eye level until both shoulders have cleared the jamb. */
export function crossing({ at, gate }: FootView): boolean {
  if (!gate || gate.state !== 'home') return false
  P.copy(at).sub(gate.home.p)
  if (Math.abs(P.y) > 1.8) return false
  const normal = D.set(0, 0, 1).applyQuaternion(gate.home.q)
  const along = P.dot(normal)
  return along > -.75 && along < .48 && Math.abs(P.x * normal.z - P.z * normal.x) < 1.36
}

/** A doorway is wide enough to admit the camera but not to let it swing
 * past the jamb. Treat the threshold as a wall while backing out of it. */
function lintel(at: THREE.Vector3, dir: THREE.Vector3, gate?: Thing): number {
  if (!gate || gate.state !== 'home') return Infinity
  const normal = D.set(0, 0, 1).applyQuaternion(gate.home.q)
  const back = -normal.dot(dir)
  if (back < .05) return Infinity
  const along = normal.dot(at) - normal.dot(gate.home.p)
  if (along < -.65 || Math.abs(at.y - gate.home.p.y) > 1.8) return Infinity
  const far = Math.max(0, along - .46) / back
  const across = (at.x + dir.x * far - gate.home.p.x) * normal.z - (at.z + dir.z * far - gate.home.p.z) * normal.x
  return Math.abs(across) < 1.42 ? far : Infinity
}
// Looking slightly back from the front wing separates the hand on the
// latch from the driver's shirt. Use the side view beside a tree or wall.
const ARCS = [[2.36, 1.07], [2.16, 1.07], [1.97, 1.07], [1.97, 1.4], [1.68, 1], [1.97, 1.67], [1.47, .96],
  [2.27, 1.77], [1.24, .75], [2.45, 2.1], [.93, .51]] as const

/** How far the camera can back off before a wall touches the edge of the lens. */
export function room(physics: Physics, from: THREE.Vector3, dir: THREE.Vector3, want: number, accept?: (c: Collider) => boolean): number {
  const hit = physics.world.castShape(from, STILL, dir, LENS, 0, want, false, SOLID, GROUPS, undefined, undefined, accept)
  return hit ? Math.max(.7, hit.time_of_impact - .05) : want
}

/** A passer-by can walk through the shot without throwing the lens at the
 * driver's head. Check the whole move once, so a tree near one end cannot
 * keep switching the shoulder we look over. */
export function frameDoor(physics: Physics, start: THREE.Vector3, end: THREE.Vector3, yaw: number, side: number): readonly [number, number] {
  let best: readonly [number, number] = ARCS[0], score = -Infinity
  const scenery = besideCar(physics)
  for (const pair of ARCS) {
    let free = 3.42
    for (let j = 0; j <= 6; j++) {
      const k = j / 6, a = Math.PI - yaw + side * THREE.MathUtils.lerp(pair[0], pair[1], k)
      P.lerpVectors(start, end, k)
      D.set(-Math.sin(a), .216, Math.cos(a)).normalize()
      const hit = physics.world.castShape(P, STILL, D, BODY, 0, free, false, SOLID, GROUPS, undefined, undefined, scenery)
      if (hit) free = Math.min(free, hit.time_of_impact)
    }
    if (free >= 3.42) return pair
    const value = free - .27 * (Math.abs(pair[0] - 1.97) + Math.abs(pair[1] - 1.07))
    if (value > score) { score = value; best = pair }
  }
  return best
}

/** The street camera can look over a car. Test the original sight line to
 * the upper body, so the lift itself cannot make the car disappear and
 * send the camera straight back down. Ignore passers-by and loose debris. */
export class Shoulder {
  private readonly physics: Physics
  lift = 0
  field = 0
  striker = 0
  valve = 0
  railway = 0
  railPitch = 0
  private turn = 0
  private tilt = 0
  dip = 0
  private jambYaw = 0
  private leverYaw = 0
  private readonly latch = new LatchView()
  offset = 0
  private detail = 0
  private manual = false
  private window = 0
  private holdSide = false
  private gesture?: { request: number; angle: number }
  private panning = 0
  private orbitLeft = 0
  private takeoff = Infinity
  private duck = 0
  constructor(physics: Physics) { this.physics = physics }

  reset(): void {
    this.valve = this.railPitch = this.railway = this.striker = this.field = this.lift = this.dip = this.jambYaw = this.leverYaw = this.offset = this.detail = this.panning = 0
    this.takeoff = Infinity
    this.duck = 0
    this.orbitLeft = 0
    this.manual = false
    this.window = 0
    this.holdSide = false
    this.gesture = undefined
  }

  /** Look down at the brass while reaching. An explicit Close brings the
   * latch back into view, unless the player takes over with the mouse. */
  glance(walk: FootView | undefined, yaw: number, pitch: number, idle: number, calm: boolean, dt: number, aspect: number): number {
    if (!walk?.recovering) this.orbitLeft = 0
    if (!walk || walk.slope !== null) {
      this.takeoff = Infinity
      this.duck = 0
    }
    this.field = damp(this.field, walk?.field ?? 0, 5.6, dt)
    this.striker = damp(this.striker, walk?.striker ?? 0, 6.8, dt)
    if (walk?.turnTo === undefined) this.manual = false
    else if (idle === 0) this.manual = true
    const turn = walk?.turnTo !== undefined && !this.manual && !calm && idle > .12
    const ride = walk?.lookout
    const forward = ride && !calm && !walk.recovering ? THREE.MathUtils.smoothstep(Math.cos(yaw), .16, .82) : 0
    this.window = ride ? damp(this.window, ride.weight * forward, 4.6, dt) : 0
    const narrow = 1 - THREE.MathUtils.smoothstep(aspect, .46, .8)
    // Limit the train's portrait pullback as the launch passes between steel legs.
    const pullBack = !calm && !this.holdSide && idle > .21 ? (walk?.pullBack ?? 0) / (1 + 1.12 * narrow) : 0
    this.railway = damp(this.railway, turn && walk.railPitch !== undefined ? 1 : pullBack, 3, dt)
    if (walk?.railPitch !== undefined) {
      this.railPitch = this.railway < .09 ? walk.railPitch : damp(this.railPitch, walk.railPitch, 4.631, dt)
    }
    this.panning = turn ? Math.min(.13, this.panning + dt) : 0
    if (turn) {
      // Ease into the turn while the player is still striding across
      // the threshold. The mouse can take over on any frame.
      const cap = 4.8 * dt * THREE.MathUtils.smoothstep(this.panning, 0, .13)
      yaw += clamp(wrap(walk.turnTo! - yaw) * (1 - Math.exp(-8 * dt)), -cap, cap)
    }
    const hand = walk?.hand
    const angle = hand ? wrap(Math.atan2(hand.x - walk!.at.x, walk!.at.z - hand.z) - yaw) : 0
    const watch = hand && (turn || idle > .24 && !calm && pitch > -.48 && Math.abs(angle) < 1.14)
    // The knob is further down the field of view on the final step
    // than it is on approach. Keep the hall in view during the turn.
    const depression = hand ? Math.atan2(walk!.at.y + .61 - hand.y, Math.hypot(hand.x - walk!.at.x, hand.z - walk!.at.z)) : 0
    const watchHand = watch ? clamp(depression + pitch, 0, .52) * (1 - THREE.MathUtils.smoothstep(Math.abs(angle), 1, 1.8)) : 0
    this.dip = damp(this.dip, walk?.mowing && turn ? clamp(.63 + pitch, 0, .61) : watchHand, watch ? 9 : 6, dt)
    // In portrait, pushing through a doorway at eye level can put the
    // lever past the edge of the screen. Turn the head, never the stride.
    const push = watch && !walk?.workingHand && walk?.turnTo === undefined
    const counter = !calm && idle > .32 ? walk?.counterTurn ?? 0 : 0
    this.leverYaw = damp(this.leverYaw, push ? clamp(angle * .47, -.39, .39) * narrow : counter, 9, dt)
    const close = walk?.workingHand && walk.slope === null && !calm && idle > .12 && !this.manual
    this.detail = damp(this.detail, close ? 1 : 0, close ? 9 : 5, dt)
    // When the pavement is too narrow to back up, look into the
    // opening as the visitor steps to one side of the swinging leaf.
    const jamb = walk?.gate?.stirred && walk.turnTo === undefined && !calm && idle > .18 ? walk.gate.home.p : null
    const glance = jamb && walk && this.detail > .04
      ? wrap(Math.atan2(jamb.x - walk.at.x, walk.at.z - jamb.z) - yaw) : 0
    const lean = clamp(glance, -.72, .72) * THREE.MathUtils.smoothstep(this.detail, .04, .35)
    this.jambYaw = damp(this.jambYaw, lean, 8, dt)
    // A pull puts the body between the hinge and the handle. Look from
    // the hinge side. Keep the player's movement heading independent.
    // Come back round as soon as the latch clears. A wide leaf can
    // otherwise swing through the sight line before the arm lets go.
    const across = turn ? .66 : jamb ? .47 : 1
    // Take over from the current picture. Unwinding the angle here
    // could overpower a small turn, or swing sideways on a tilt.
    if (walk?.gesture === undefined || calm || walk.slope !== null) this.gesture = undefined
    else if (walk.gesture !== this.gesture?.request) {
      // Stay on the same side from pickup to set-down when both sides
      // are clear. Crossing behind the player would hide the passenger.
      const prefer = walk.carrying && this.gesture?.angle
        ? Math.sign(this.gesture.angle) * Math.abs(walk.gesture) : walk.gesture
      const angle = gestureView(this.physics, walk.at, yaw, pitch, prefer, this.scenery)
      this.gesture = { request: walk.gesture, angle }
    }
    const side = walk?.mowing && turn ? .475 : this.sidestep(walk, idle, calm, dt)
    // Rise before swinging past the station canopy. Take over both
    // angles on manual input, or a tiny nudge would level the camera.
    const valve = calm ? undefined : walk?.valve
    if (!this.holdSide || valve === undefined && idle > .21) {
      this.valve = damp(this.valve, idle > .21 ? valve ?? 0 : 0, 6.65, dt)
    }
    const approach = valve !== undefined && !this.holdSide ? .69 * this.valve : 0
    const offset = close && hand ? walk.workingHand === 'R' ? across : -across :
      watch && !jamb && walk?.slope === null && walk.turnTo === undefined ? -clamp(angle * 1.12, -.61, .61) : side + approach + this.field * (.544 - .054 * narrow) + this.striker * (.949 - .155 * narrow)
    this.offset += clamp(damp(this.offset, offset, offset ? 9 : 4, dt) - this.offset, -4.1 * dt, 4.1 * dt)
    return yaw
  }

  private sidestep(walk: FootView | undefined, idle: number, calm: boolean, dt: number): number {
    if (!walk || calm || walk.hand || walk.field || walk.striker || walk.slope !== null || walk.carrying && !this.gesture) {
      this.holdSide = false
      return 0
    }
    const angle = this.gesture?.angle ?? walk.sidestep
    if ((angle !== undefined || walk.valve !== undefined) && idle === 0) this.holdSide = true
    if (!this.holdSide) return idle > .21 ? angle ?? 0 : 0
    // Move the actual angle, not a target ahead of it. Any new input
    // can interrupt the pan right up to the frame it reaches centre.
    if (angle === undefined && walk.valve === undefined && idle > .21) {
      this.offset -= clamp(this.offset, -dt * 1.2, dt * 1.2)
      this.holdSide = this.offset !== 0
    }
    return this.offset
  }

  // Carry the same head turn across the threshold. Only the outdoor
  // shoulder view needs the extra lean towards the open jamb.
  get glanceYaw(): number { return this.jambYaw + this.leverYaw }

  // Take over at the actual angle when the player looks around.
  restPitch(pitch: number, view?: Lookout): number {
    if (!view) return -.16
    return this.manual ? pitch : -.16 - view.down * this.window
  }

  frameEye(walk: FootView, eye: THREE.Vector3, yaw: number, pitch: number, calm: boolean, dt: number): void {
    if (walk.lookout) leanToGlass(eye, walk.lookout, this.window)
    this.latch.update(walk, yaw, pitch, calm, dt)
    if (!this.latch.lean.lengthSq()) return
    this.clip(walk.at, eye.add(this.latch.lean))
  }

  /** See both the instep and the goal without rotating the direction
   * of the stick. Back up further in portrait so both posts fit. */
  pitchView(focus: THREE.Vector3, aspect: number, yaw: number, dist: number, orbit?: FootView['orbit']): number {
    const narrow = 1 - THREE.MathUtils.smoothstep(aspect, .46, .82)
    // Look ahead only after the camera has backed out of the net.
    const k = this.field * THREE.MathUtils.smoothstep(dist, 2.45, 4.6)
    // Hold on the hub. Tracking a revolving passenger at the rim
    // can reverse the direction of the camera four times a second.
    if (orbit) {
      const w = orbit.weight ** 4
      focus.x += (orbit.x - focus.x) * w
      focus.z += (orbit.z - focus.z) * w
    } else focus.addScaledVector(D.set(Math.sin(yaw), 0, -Math.cos(yaw)), (1.32 + 2.06 * narrow) * k)
    // The striker pad is at the wrist, the bell five metres up.
    // Keep both in view, including while the weight comes back down.
    focus.y += 2.021 * this.striker - .264 * k
    return (orbit?.weight ?? 0) * 1.5 + this.railway * (4.133 + narrow * 4.7) + this.field * (2.15 + 3.05 * narrow) + this.striker * (3.597 + .276 * narrow)
  }

  get closer(): number {
    return Math.max(Math.min(1.79, Math.abs(this.offset) * 2.48), this.detail * 1.79)
  }

  /** Start unwinding a wider shoulder angle before the camera reaches
   * the player. Otherwise a shed behind the lens can cause a whip pan. */
  eye(gap: number): number {
    return 1 - THREE.MathUtils.smoothstep(gap, .75 - .31 * this.detail, 2.1 + .62 * this.detail)
  }

  /** Blend away the offset from looking over a shoulder. Input continues
   * to turn the view even during the move to eye height. */
  enter(cam: THREE.PerspectiveCamera, yaw: number, pitch: number): void {
    this.latch.lean.setScalar(0)
    cam.getWorldDirection(D)
    this.turn = wrap(Math.atan2(D.x, -D.z) - yaw)
    this.tilt = Math.asin(clamp(D.y, -1, 1)) - pitch
  }

  indoor(out: THREE.Vector3, yaw: number, pitch: number, fraction: number): void {
    const k = 1 - THREE.MathUtils.smoothstep(fraction, 0, .65)
    yaw += this.turn * k + this.leverYaw * (1 - k)
    pitch += this.tilt * k
    out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
  }

  // Windows are sensors because a running player can smash them. The
  // lens should stay on the pavement even while panning past the frame.
  private readonly scenery = (c: Collider): boolean => {
    const o = this.physics.ownerOf(c)
    return o ? o.kind === 'thing' && o.thing.cover !== 'people' : !c.isSensor()
  }
  private readonly vehicle = (c: Collider): boolean => {
    const o = this.physics.ownerOf(c)
    return o?.kind === 'thing' && !!o.thing.spec.axles
  }
  private readonly passing = (c: Collider): boolean => {
    const o = this.physics.ownerOf(c)
    return o?.kind === 'thing' && o.thing.cover === 'motor' && o.thing.before.lengthSq() > 1
  }
  private free(dir: THREE.Vector3, want: number): number {
    const hit = this.physics.world.castShape(P, STILL, dir, LENS, 0, want, false,
      RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, FEET, undefined, undefined, this.scenery)
    return hit ? Math.max(0, hit.time_of_impact - .05) : want
  }

  private boom = 3.36

  /** Check the arc back to the road before beginning the move. A cart
   * beside the rear wing can sit between two perfectly clear views. */
  depart(from: THREE.Vector3, seat: THREE.Vector3, yaw: number, driver: number): void {
    const arc = wrap(Math.PI - driver - yaw)
    this.boom = 3.36
    for (let j = 1; j <= 10; j++) {
      const k = j / 10, a = yaw + k * arc
      P.lerpVectors(from, seat, Math.min(1, k * 2))
      P.y += .68 * Math.min(1, k * 2)
      D.set(-Math.sin(a), .12, Math.cos(a)).normalize()
      this.boom = Math.min(this.boom, Math.max(1.5, this.free(D, this.boom)))
    }
  }

  /** Round the rear wing below the shopfronts before raising the lens
   * to its driving height. Take the same path on either side of the car. */
  pullAway(lens: THREE.Vector3, at: THREE.Vector3, dir: THREE.Vector3, last: number, want: number, age: number, dt: number): number {
    const out = THREE.MathUtils.smoothstep(age, .245, .63)
    const y = THREE.MathUtils.lerp(Math.min(dir.y, .073), dir.y, out)
    tilt(dir, Math.asin(y))
    const span = THREE.MathUtils.lerp(this.boom, want, out)
    return this.boarding(lens, at, dir, Math.min(last, span + .36), span, dt)
  }

  /** Resolve the whole move, including clearance, within one frame's
   * travel. A post on the arc can be two metres closer than the car
   * behind it. Slide inside that post before continuing the orbit. */
  boarding(lens: THREE.Vector3, at: THREE.Vector3, dir: THREE.Vector3, last: number, want: number, dt: number): number {
    P.copy(at)
    const step = 18 * dt
    const span = damp(last, Math.max(.7, this.free(dir, want)), last > want ? 8 : 5, dt)
    proposed.copy(at).addScaledVector(dir, span)
    // Start descending under the awnings while the lens is still well
    // back from the car.
    proposed.y = Math.max(at.y + Math.min(span, want) * dir.y + .19, .42)
    proposed.sub(lens).multiplyScalar(1 - Math.exp(-16 * dt)).clampLength(0, step).add(lens)
    const distance = D.copy(proposed).sub(at).length()
    if (distance > .7) {
      const gap = Math.max(.7, this.free(D.normalize(), distance)) + .09
      if (gap < distance) {
        proposed.copy(at).addScaledVector(D, gap).sub(lens).clampLength(0, step).add(lens)
        // Don't cut the corner while retracting. The previous view
        // still has the player in sight.
        const remaining = D.copy(proposed).sub(at).length()
        if (remaining > gap && this.free(D.normalize(), remaining) < remaining - .21) {
          proposed.copy(at).sub(lens).clampLength(0, step).add(lens)
        }
        lens.copy(proposed)
        return Math.max(.7, Math.min(last, lens.distanceTo(at)))
      }
    }
    lens.copy(proposed)
    return span
  }

  distance(at: THREE.Vector3, dir: THREE.Vector3, want: number, last: number, turn: number, dt: number, walk?: FootView): number {
    const { physics } = this
    P.copy(at).y += .36
    const vehicle = physics.world.castShape(P, STILL, dir, BODY, 0, want, true,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, GROUPS, undefined, undefined, this.vehicle)
    const car = vehicle ??
      // Traffic can cross the shot in less time than it takes to lift
      // above the roof. Leave a little extra room for a moving car.
      (walk?.gate && physics.world.castShape(P, STILL, dir, TRAFFIC, 0, want, true,
        RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, GROUPS, undefined, undefined, this.passing))
    P.y = at.y + .68
    const pitch = Math.asin(dir.y)
    let rise = 0
    if (car) {
      const o = physics.ownerOf(car.collider)
      if (o?.kind === 'thing' && !o.thing.spec.axles) {
        // A tram is too tall to see over. Draw in before its leading
        // edge crosses the pavement behind a customer.
        want = Math.min(want, car.time_of_impact + .48)
      } else {
        const van = o?.kind === 'thing' && o.thing.spec.axles?.truck
        const elevation = Math.atan2(van ? 1.2 : .66, Math.max(.95, car.time_of_impact))
        rise = Math.max(0, elevation - pitch)
        // Under an awning there may be no room to rise above a car.
        // Use the wider traffic sweep to draw in before its roof arrives.
        if (rise > 0 && this.free(tilt(D.copy(dir), elevation), want) < Math.min(want, 3.1)) {
          rise = 0
          if (walk?.gate && this.passing(car.collider)) {
            const margin = vehicle ? 0 : TRAFFIC.radius - BODY.radius
            want = Math.min(want, Math.max(2.45, car.time_of_impact + margin - .36))
          }
        }
      }
    }
    this.lift = dt ? damp(this.lift, rise, rise > this.lift ? 9 : 5, dt) : rise
    if (this.lift > .001) tilt(dir, Math.min(1.25, pitch + this.lift))
    const space = this.overhang(at.y, dir, want, last, dt, !!walk?.airborne)
    let free = Math.min(space, lintel(at, dir, walk?.gate))
    // In a straight chase view the lens is still above the roof as the
    // player passes the edge. Start drawing in before it hits the lip.
    const descent = walk?.falling && at.y < this.takeoff + .48
    if (descent) {
      const height = P.y
      P.y = Math.max(1.5, at.y - 2)
      free = Math.min(free, Math.max(2, this.free(dir, want)))
      P.y = height
    }
    // No useful third-person view in a narrow gap. Require extra space
    // to pull back out so a small change cannot toggle the shot.
    if (free < (descent ? 1.46 : last < 2 ? 2.75 : 2.3)) return 0
    // The gesture has a fixed stopping point. Looking past it could
    // retract the lens all the way to a first-person view for no reason.
    if (!turn || !dt || this.gesture !== undefined && !this.holdSide) return free
    // On a pan, start folding the boom just before it meets a corner.
    D.copy(dir).applyAxisAngle(UP, clamp(-turn * .24 / dt, -.55, .55))
    // Any lift left over from a car will be mostly gone by then.
    if (this.lift > .001 && !car) tilt(D, pitch + this.lift * .3)
    const next = this.free(D, want)
    return Math.min(free, next < 2.3 ? 0 : next)
  }

  /** A jump under an awning needs a low shot. Check the takeoff height
   * too, so the boom cannot extend over an obstacle at the apex and
   * snap to eye level on the way down. P starts at eye height. */
  private overhang(y: number, dir: THREE.Vector3, want: number, last: number, dt: number, airborne: boolean): number {
    if (!airborne && !this.duck) this.takeoff = y
    const space = this.free(dir, want), drop = y - this.takeoff
    if (drop <= .001) {
      this.duck = 0
      return space
    }
    P.y -= drop
    const low = this.free(dir, want)
    if (low <= 2.3 || (!this.duck && space >= 2.3 && low - space <= .16)) {
      this.duck = 0
      P.y += drop
      return Math.min(space, low, last)
    }
    // Landing on a parked car can still leave the lens under the
    // canopy. Rise only as far as the gap above it allows.
    if (!airborne && space >= low - .16) {
      const up = Math.min(drop, 3 * dt)
      P.y += up
      if (this.free(dir, want) >= Math.max(2.31, low - .01)) this.takeoff += up
      else P.y -= up
    }
    this.duck = Math.min(Math.max(0, y - this.takeoff), this.duck + dt * 12)
    // Draw closer on high jumps to keep their head below the hem.
    return Math.min(low, Math.max(2.36, 4.52 - 1.03 * drop))
  }

  lower(lens: THREE.Vector3, at: THREE.Vector3): void {
    if (this.duck) lens.y = Math.max(.45, at.y - this.duck - .57, lens.y - 1.96 * this.duck)
  }

  get framing(): boolean { return this.detail > .02 || (this.field < .02 && Math.abs(this.offset) > .04) }

  /** Keep a get-up from jerking the view towards the standing pose. A
   * deliberate turn must carry through the same damping as the lens,
   * even if all the mouse travel arrived in one frame. As in normal
   * walking, closeUp sweeps the resulting sight line at eye radius. */
  rise(lens: THREE.Vector3, to: THREE.Vector3, dist: number, look: number, dt: number): number {
    const blend = 1 - Math.exp(-22 * dt)
    this.orbitLeft += look
    const pan = this.orbitLeft * blend
    this.orbitLeft -= pan
    proposed.copy(to).sub(lens).multiplyScalar(blend).clampLength(0, 13 * dt + dist * pan)
    lens.add(proposed)
    return pan
  }

  /** Draw in before swinging past a tree or shop window. If a corner
   * blocks the new sight line, approach along the old one first. */
  approach(lens: THREE.Vector3, at: THREE.Vector3, to: THREE.Vector3, dt: number, nearEntrance: boolean): void {
    const step = 13 * dt
    proposed.copy(to).sub(lens).multiplyScalar(1 - Math.exp(-22 * dt)).clampLength(0, step).add(lens)
    // At a shop door a passing roof can reach the lens while it is still rising.
    const clipped = this.clip(at, proposed, BODY)
    const traffic = nearEntrance && this.clip(at, proposed, PASSING, this.passing)
    if ((clipped || traffic) && proposed.distanceTo(lens) > step) {
      proposed.copy(at).y += .68
      proposed.sub(lens).clampLength(0, step).add(lens)
    }
    lens.copy(proposed)
  }

  /** Sweep the actual sight line after smoothing. The requested shot and the
   * lens can be on opposite sides of a thin panel while backing into it. */
  clip(at: THREE.Vector3, lens: THREE.Vector3, radius = EYE, accept = this.scenery): boolean {
    P.copy(at).y += .68 - this.duck
    D.copy(lens).sub(P)
    const hit = this.physics.world.castShape(P, STILL, D, radius, 0, 1, false,
      RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, FEET, undefined, undefined, accept)
    if (hit) lens.copy(P).addScaledVector(D, hit.time_of_impact)
    return !!hit
  }
}

function tilt(dir: THREE.Vector3, elevation: number): THREE.Vector3 {
  dir.setY(0).setLength(Math.cos(elevation))
  return dir.setY(Math.sin(elevation))
}
