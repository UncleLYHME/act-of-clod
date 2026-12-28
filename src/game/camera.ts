import * as THREE from 'three'
import { clamp, damp, wrap } from '../core/math.ts'
import { surfaceUniforms } from '../gfx/surface.ts'
import { RAPIER, type Physics } from '../physics/physics.ts'
import { BASIN_Z } from '../world/basin.ts'
import { reach, STUDIO, taper } from '../world/edge.ts'
import { clear, overlook } from './overlook.ts'
import { DriverView } from './driver-view.ts'
import { Shoulder, cabinView, crossing, room, tumbleFade, type FootView } from './shoulder.ts'

/** Whatever stands still and is not made of air. */
const SOLID = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.ONLY_FIXED
const UP = new THREE.Vector3(0, 1, 0)
const T = new THREE.Vector3(), P = new THREE.Vector3(), D = new THREE.Vector3()
const previous = new THREE.Quaternion()

export class Rig {
  readonly driverView = new DriverView()
  yaw = 0
  pitch = -0.2
  private readonly cam: THREE.PerspectiveCamera
  private readonly physics: Physics
  private readonly shoulder: Shoulder
  private readonly focus = new THREE.Vector3()
  private dist = 6
  calm = false
  private shake = 0
  /** Hardest knock since somebody last asked, for whatever can rumble. */
  thump = 0
  private lens = 56
  private idle = 0
  private atDoor = false
  private viewAge = Infinity
  private rear = false
  /** Something big going on elsewhere, and the spot it is being filmed from. */
  private view: { at: () => THREE.Vector3; left: number; out: THREE.Vector3 | null; size: number; spot: THREE.Vector3 | null; age: number } | null = null
  /** How far open the peephole is, 0..1. See `surface.ts`. */
  private peep = 0
  private t = 0
  private cramped = 0
  private indoors = false
  private incline = 0
  private readonly approach = new THREE.Vector3()
  private threshold = 0
  /** There is no room for the boom in a hallway. Keep looking the same way
   * as the view moves forward to eye height. */
  private eyes = false
  reveal = 1

  constructor(cam: THREE.PerspectiveCamera, physics: Physics) {
    this.cam = cam
    this.physics = physics
    this.shoulder = new Shoulder(physics)
  }

  kick(amount: number): void {
    this.thump = Math.max(this.thump, amount)
    if (!this.calm) this.shake = Math.min(1.2, Math.max(this.shake, amount))
  }

  /** Something bigger than the player is happening: cut to a crane shot with both of them in it. `size` is roughly how big, in metres. */
  glance(at: () => THREE.Vector3, seconds: number, out: THREE.Vector3 | null = null, size = 8): void {
    // somebody is steering by this picture: only a whole building is worth taking it away from them
    if (this.walking && size < 20) return
    const v = this.view
    // more of the same is still the same shot
    if (v?.spot && v.at().distanceTo(at()) < 26 && v.size >= size * 0.7) {
      v.at = at
      v.left = Math.max(v.left, seconds)
      return
    }
    this.view = { at, left: seconds, out, size, spot: null, age: 0 }
  }
  /** Following somebody on foot. */
  walking = false
  /** Which way is forwards in the picture, whoever is filming. */
  get heading(): number {
    if (this.driverView.active) {
      this.cam.getWorldDirection(D)
      return Math.atan2(D.x, -D.z)
    }
    if (this.indoors || (this.walking && (this.reveal < 1 || Math.abs(this.shoulder.offset) > .04) && !this.view)) return this.yaw
    D.copy(this.focus).sub(this.cam.position)
    const seen = Math.atan2(D.x, -D.z)
    // a wall can have sent the camera round to another side of them than the one it was asked for
    return this.view || (Math.hypot(D.x, D.z) > 0.25 * D.length() && Math.cos(seen - this.yaw) < 0.88) ? seen : this.yaw
  }
  get filming(): boolean {
    return this.view !== null
  }
  get leavingDoor(): boolean { return !this.atDoor && this.viewAge < .85 }
  /** Keep up with somebody who has just been moved. */
  jump(to: THREE.Vector3): void {
    D.copy(to).sub(this.focus)
    this.focus.add(D)
    this.cam.position.add(D)
    this.view = null
  }
  /** Face down the street before the very first movement input. */
  onFoot(at: THREE.Vector3, yaw: number): void {
    this.forget()
    this.yaw = yaw
    this.pitch = -0.125
    this.walking = true
    this.focus.copy(at)
    this.behind(D)
    this.dist = this.shoulder.distance(at, D, 4.6, 4.6, 0, 0)
    P.copy(at).addScaledVector(D, this.dist)
    P.y += this.dist ? 0.25 : .68
    this.cam.position.copy(P)
    this.finish(58, 0, this.closeUp(at), true)
  }
  forget(): void {
    this.driverView.restore(this.cam)
    this.driverView.reset()
    this.rear = this.atDoor = false
    this.viewAge = Infinity
    this.shoulder.reset()
    this.eyes = this.indoors = false
    this.incline = this.threshold = 0
    this.reveal = 1
    this.view = null
    this.peep = 0
    this.hole(null, 0)
  }

  private crane(target: THREE.Vector3, dt: number): boolean {
    const v = this.view
    if (!v) return false
    v.left -= dt
    v.age += dt
    if (v.left <= 0) {
      this.view = null
      // back to the player: walk there if the way is clear, cut if it is not
      this.behind(D)
      this.focus.copy(target)
      this.dist = room(this.physics, target, D, 6)
      P.copy(target).addScaledVector(D, this.dist)
      if (this.cam.position.distanceTo(P) > 26 || clear(this.physics, this.cam.position, P) < 1) this.cam.position.copy(P)
      return false
    }
    const at = v.at(), see = [v.out ? at.clone().addScaledVector(v.out, 1.5) : at.clone().setY(at.y + 1.2), target.clone().setY(target.y + 0.6)]
    // once a second, check that nothing has got in the way
    const check = v.age > 1.1
    if (check) v.age = 0
    const blocked = v.spot !== null && check && clear(this.physics, see[0] ?? at, v.spot) < 1 && clear(this.physics, see[1] ?? at, v.spot) < 1
    if (!v.spot || blocked) {
      v.age = 0
      v.spot = overlook(this.physics, see, { size: v.size, yaw: this.yaw, from: this.cam.position, out: v.out })
      if (blocked || this.cam.position.distanceTo(v.spot) > 14) this.cam.position.copy(v.spot).lerp(at, 0.12)
      this.focus.copy(at).lerp(target, 0.35)
    }
    T.copy(at).lerp(target, 0.35)
    this.focus.lerp(T, 1 - Math.exp(-4 * dt))
    this.cam.position.lerp(v.spot, 1 - Math.exp(-1.6 * dt))
    this.dodge(v.spot, target)
    this.finish(56, dt)
    this.peek(target, dt)
    return true
  }

  /** Open the walls between the camera and somebody, if there are any. Comes last: it has to know which way the camera looks. */
  private peek(target: THREE.Vector3, dt: number): void {
    const shut = clear(this.physics, target, this.cam.position) < 0.97
    this.peep = damp(this.peep, shut ? 1 : 0, shut ? 9 : 5, dt)
    this.hole(target, this.peep)
  }
  private hole(target: THREE.Vector3 | null, open: number): void {
    const u = surfaceUniforms.uPeep.value
    if (!target || open < 0.03) {
      u.set(0, 0, 0, 0)
      return
    }
    this.cam.updateMatrixWorld()
    P.copy(target).applyMatrix4(this.cam.matrixWorldInverse)
    const depth = -P.z
    P.applyMatrix4(this.cam.projectionMatrix)
    // about four metres across, however far away that is, but never a pinprick or the whole picture
    const r = clamp(2.9 / (Math.max(1, depth) * Math.tan((this.cam.fov * Math.PI) / 360)), 0.16, 0.62)
    u.set(P.x * 0.5 + 0.5, P.y * 0.5 + 0.5, r * open, depth - 1.1)
    surfaceUniforms.uFeet.value = target.y - 0.9
  }

  /** Over the shoulder of whoever is about to regret this. */
  aim(pouch: THREE.Vector3, dir: THREE.Vector3, pull: number, dt: number): void {
    this.yaw = Math.atan2(dir.x, -dir.z)
    this.pitch = -0.12
    P.copy(pouch).addScaledVector(dir, -4.3 - pull * 0.9)
    P.y = Math.max(P.y + 1.5, pouch.y + 1.15)
    P.x += Math.cos(this.yaw) * 1.05
    P.z += Math.sin(this.yaw) * 1.05
    const k = 1 - Math.exp(-9 * dt)
    this.cam.position.lerp(P, k)
    T.copy(pouch).addScaledVector(dir, 16)
    T.y += 0.9
    this.focus.lerp(T, k)
    this.finish(56 + pull * 12, dt)
  }

  /** Look along the stairs when nobody is aiming the camera up or down.
   * Use the capsule rather than the animated head so footsteps cannot rock the view. */
  private walkInside(walk: FootView, chest: THREE.Vector3, dt: number): void {
    const { at, slope, panorama, recovering } = walk
    const cam = this.cam.position
    this.view = null
    this.hole(null, 0)
    this.peep = 0
    const want = this.idle > 0.32 && !this.calm && slope ? slope * (slope > 0 ? 0.37 : 0.56) : 0
    this.incline = damp(this.incline, want, 6, dt)
    if (!this.calm && this.idle > 1.3) this.pitch = damp(this.pitch, -0.16, 2, dt)
    const pitch = clamp(this.pitch + this.incline - this.shoulder.dip, -1.32, 0.87)
    P.copy(at).y += 0.68
    if (!this.indoors) {
      this.approach.copy(cam).sub(P)
      this.shoulder.enter(this.cam, this.yaw, pitch)
      this.threshold = 0
      this.indoors = true
    }
    this.shoulder.frameLatch(walk, P, this.yaw, this.pitch, this.calm, dt)
    if (this.threshold < 1) {
      // Follow the moving eye line all the way through the doorway, without
      // snapping the last metre when the actor leaves the frame.
      // At walking speed the lens used to overtake the doorway at 20 m/s.
      // Calm uses a single cut with the same heading and no zoom.
      this.threshold = this.calm ? 1 : Math.min(1, this.threshold + dt / 0.68)
      const t = this.threshold
      this.approach.clampLength(0, 5)
      cam.copy(P).addScaledVector(this.approach, 1 - t * t * (3 - 2 * t))
      const free = clear(this.physics, P, cam)
      if (free < 1) cam.lerp(P, 1 - Math.max(0, free - 0.09))
      this.eyes = cam.distanceToSquared(P) < 0.9
      const visible = THREE.MathUtils.smoothstep(cam.distanceTo(P), .98, 3.52)
      this.reveal = recovering && t < 1 ? tumbleFade(this.reveal, visible, cam.distanceTo(chest), dt) : visible
    } else {
      cam.x = P.x
      cam.z = P.z
      cam.y = clamp(damp(cam.y, P.y, 45, dt), P.y - 0.075, P.y + 0.075)
    }
    this.dist = 0
    // A cut to the fountain during the peal. Keep the actual input heading
    // untouched, including when the player walks back down the stairs.
    if (panorama && !this.calm) {
      this.focus.set(0, 3.5, BASIN_Z)
      this.finish(49, dt)
      return
    }
    this.shoulder.indoor(this.focus, this.yaw, pitch, this.threshold)
    this.focus.add(cam)
    this.finish(this.calm ? 58 : 74, dt)
  }

  follow(target: THREE.Vector3, vel: THREE.Vector3, look: { x: number; y: number; rear?: boolean; jump?: number; wash?: number }, dt: number, inside: { out: THREE.Vector3; depth: number } | { cabin: THREE.Vector3Like; ramp?: boolean } | null = null, driver: number | null = null, walk?: FootView): void {
    const speed = vel.length()
    this.idle = look.x || look.y ? 0 : this.idle + dt
    if (this.atDoor && driver !== null) this.shoulder.depart(this.focus, target, this.yaw, driver)
    dt = this.easeView(false, dt, driver === null || !!look.rear || !!(look.x || look.y))
    const was = this.yaw + this.shoulder.offset
    this.yaw += look.x
    this.pitch = clamp(this.pitch - look.y, -1.25, 0.6)
    if (walk?.slope !== null) this.shoulder.lift = 0
    this.yaw = this.shoulder.glance(walk, this.yaw, this.pitch, this.idle, this.calm, dt, this.cam.aspect)
    const leaving = walk?.gate && this.indoors && (this.threshold < 1 || crossing(walk))
    const atEyeLevel = walk?.turnTo !== undefined && walk.railPitch === undefined && !this.calm && (this.indoors || !this.reveal)
    if (walk && (walk.slope !== null || leaving || atEyeLevel)) return this.walkInside(walk, target, dt)
    const calmExit = this.indoors && this.calm
    if (this.indoors) {
      this.focus.copy(target)
      this.indoors = false
      this.incline = 0
      this.threshold = this.eyes && this.walking && !calmExit ? 1 : 0
    }
    if (inside && 'cabin' in inside) {
      this.view = null
      this.peep = 0
      this.hole(null, 0)
      this.focus.lerp(target, 1 - Math.exp(-18 * dt))
      cabinView(this.cam.position, inside.cabin, this.yaw, dt, inside.ramp)
      this.dist = this.cam.position.distanceTo(target)
      this.reveal = tumbleFade(this.reveal, THREE.MathUtils.smoothstep(this.dist, .67, 1.18), this.dist, dt)
      this.threshold = Math.max(0, this.threshold - dt / .46)
      return this.finish(this.calm ? 58 : 72, dt, this.threshold)
    }
    // Cut between two chase views. Orbiting through 180° takes eyes off the road.
    const rear = driver !== null && !!look.rear, flip = rear !== this.rear
    this.rear = rear
    if (rear || flip) {
      this.yaw = driver === null ? wrap(this.yaw + Math.PI) : (rear ? 0 : Math.PI) - driver
      this.pitch = (rear ? -.24 : -.31) + (rear ? .219 : .278) * (look.wash ?? 0)
    } else if (driver !== null && this.idle > 0.28) {
      const cap = this.leavingDoor ? dt * 4.1 : Infinity
      const jump = this.calm ? 0 : look.jump ?? 0
      this.yaw += clamp(wrap(Math.PI - driver + .64 * jump - this.yaw) * (1 - Math.exp(-6 * dt)), -cap, cap)
      this.pitch = damp(this.pitch, -.31 + .186 * jump + .278 * (look.wash ?? 0), 6, dt)
    } else if (walk?.railPitch === undefined && this.idle > 0.7 && Math.hypot(vel.x, vel.z) > 5) {
      const want = Math.atan2(vel.x, -vel.z)
      let turn = want - this.yaw
      turn = wrap(turn)
      // on foot, coming back towards the camera is a way of looking at them, not a request to turn round
      this.yaw += this.walking ? Math.sin(turn) * Math.max(0, 0.45 + Math.cos(turn)) * (1 - Math.exp(-1.5 * dt)) : turn * (1 - Math.exp(-2.4 * dt))
      if (!this.walking) this.pitch = damp(this.pitch, clamp(-0.22 + (vel.y / Math.max(speed, 1)) * 0.22, -0.7, 0.1), 1.8, dt)
    }
    if (rear) this.view = null
    if (this.crane(target, dt)) return
    T.copy(target).addScaledVector(vel, this.walking || inside ? 0.05 : 0.08)
    if (driver !== null) T.y += 0.68
    const field = walk ? this.shoulder.field : 0
    const standBack = walk && (field || this.shoulder.striker > .001 || this.shoulder.railway > .001) ? this.shoulder.pitchView(T, this.cam.aspect, this.yaw, this.dist, walk.orbit) : 0
    // indoors: stand in the street and look in through the window, like the neighbours do
    let across = flip || calmExit
    if (inside && this.idle > 0.4) {
      const turn = wrap(Math.atan2(-inside.out.x, inside.out.z) - this.yaw)
      // from the other side of the building: be there, not on the way there through the neighbours
      across ||= Math.abs(turn) > 2
      this.yaw += across ? turn : turn * (1 - Math.exp(-6 * dt))
      this.pitch = across ? -0.04 : damp(this.pitch, -0.04, 5, dt)
    }
    this.focus.lerp(T, across ? 1 : 1 - Math.exp(-16 * dt))
    this.behind(D)
    if (!inside && !this.walking && this.idle > 0.4) this.sidestep(dt)
    this.behind(D, this.yaw + (walk ? this.shoulder.offset : 0), Math.max(-1.28, THREE.MathUtils.lerp(this.pitch - .334 * field, this.shoulder.railPitch, this.shoulder.railway)))
    const want = driver !== null ? 6.8 + clamp(speed / 22) * 1.8
      : 4.6 + standBack - (walk ? this.shoulder.closer : 0) + clamp(speed / 40) * 2.6 + (this.walking ? 0 : 1.8 * this.shake)
    if (this.leavingDoor) {
      this.dist = this.shoulder.pullAway(this.cam.position, this.focus, D, this.dist, want, this.viewAge, dt)
      return this.finish(58, dt, this.reveal < 1 ? this.backOut(target) : 0)
    }
    const peek = inside && D.dot(inside.out) > 0.8
    // from outside the wall, as far back as the building across the way allows
    let free = walk ? this.shoulder.distance(walk.at, D, want, this.dist, this.yaw + this.shoulder.offset - was, dt, walk)
      : peek ? inside.depth + 0.6 + room(this.physics, T.copy(this.focus).addScaledVector(D, inside.depth + 0.6), D, 4.6) : room(this.physics, this.focus, D, want)
    // A bin or a parked van behind the player should lift the lens, not fill it with a shirt.
    if (this.walking && !walk && !inside && free < 2.6) {
      const raised = T.copy(D).setY(1.35).normalize()
      const high = room(this.physics, this.focus, raised, Math.min(want, 4.7))
      if (high > free + 0.55) { D.copy(raised); free = high }
    }
    const framing = walk && !across && this.shoulder.framing && this.idle > 0
    // Keep an eye-level shot in a narrow alley. The gap that opens
    // beside the visitor's shoulder lasts only as long as the reach.
    if (framing && !this.reveal && this.dist < .5) free = 0
    const rate = free >= this.dist ? 3 : free > 0 ? 18 : 7
    const distance = damp(this.dist, free, rate, dt)
    this.dist = across ? free : walk ? Math.max(distance, this.dist - 15 * dt) : distance
    P.copy(this.focus).addScaledVector(D, this.dist)
    P.y = Math.max(P.y + 0.25, 0.45)
    if (walk) this.shoulder.lower(P, walk.at)
    if (walk && this.dist < 2) {
      T.copy(walk.at).y += .68
      P.lerp(T, 1 - THREE.MathUtils.smoothstep(this.dist, 0, 2))
    }
    const rising = walk?.recovering && !across && walk.railPitch === undefined
    let pan = 0
    if (framing) this.shoulder.approach(this.cam.position, walk.at, P, dt)
    else if (rising) pan = this.shoulder.rise(this.cam.position, P, this.dist, Math.hypot(look.x, look.y), dt)
    else this.cam.position.lerp(P, across ? 1 : 1 - Math.exp(-22 * dt))
    if (!walk && this.dodge(P.copy(this.focus).addScaledVector(D, Math.min(free, this.dist)), target)) this.dist = this.cam.position.distanceTo(this.focus)
    this.eyes &&= this.walking && driver === null && this.cam.position.distanceToSquared(target) < 1.72
    const last = this.reveal
    this.reveal = this.eyes || this.threshold > 0 ? THREE.MathUtils.smoothstep(this.cam.position.distanceTo(target), 1, 2.96) : 1
    const near = walk ? this.closeUp(walk.at) : 0
    if (this.walking && (!walk || walk.recovering) && driver === null && !this.calm) {
      this.reveal = tumbleFade(last, this.reveal, this.cam.position.distanceTo(target), dt)
    }
    this.threshold = Math.max(0, this.threshold - dt / 0.46)
    if (framing || rising) previous.copy(this.cam.quaternion)
    const extra = this.calm ? 0 : clamp((speed - 12) / 32) * 20 + (this.walking ? 0 : 7 * this.shake)
    this.finish(58 + 6 * field + extra, dt, Math.max(near, this.threshold), !!walk)
    // The lens cuts inside a fast turn, so it has to pivot faster than the boom.
    if (framing || rising) this.cam.quaternion.copy(previous.rotateTowards(this.cam.quaternion, dt * 5.4 + 2 * pan))
    // On foot the shoulder sweep already stops short of walls. Someone
    // walking past must not punch a temporary hole through a door or arm.
    if (walk) { this.peep = 0; this.hole(null, 0) }
    else this.peek(target, dt)
  }

  /** Retract to a steady eye point and keep looking along the street. */
  private closeUp(at: THREE.Vector3): number {
    const cam = this.onset(true), clipped = this.shoulder.clip(at, cam)
    T.copy(at).y += .68
    const gap = cam.distanceTo(T)
    if (clipped) this.dist = Math.min(this.dist, gap)
    this.reveal = Math.min(this.reveal, THREE.MathUtils.smoothstep(gap, 1, 2.1))
    return this.shoulder.eye(gap)
  }

  /** When an approach starts at eye height, fade in against the moving
   * head. A clear chase shot needs no fade as it passes the car roof. */
  private backOut(at: THREE.Vector3): number {
    T.copy(at).y += .68
    const gap = this.cam.position.distanceTo(T)
    this.reveal = THREE.MathUtils.smoothstep(gap, 1, 2.1)
    return this.shoulder.eye(gap)
  }

  /** Ease into the orbit from rest at a vehicle door and back into
   * the chase view. Input and the rear-view cut always take priority. */
  private easeView(door: boolean, dt: number, immediate: boolean): number {
    if (door !== this.atDoor) this.viewAge = 0
    this.atDoor = door
    this.viewAge = immediate ? Infinity : this.viewAge + dt
    return dt * THREE.MathUtils.smoothstep(this.viewAge - dt * .5, 0, .15)
  }

  /** Keep the door, sill and both shoes in view until the latch clicks.
   * A deliberate turn of the camera still takes priority. */
  boarding(at: THREE.Vector3, yaw: number, offset: number, x: number, y: number, dt: number, walker: THREE.Vector3): void {
    const close = this.reveal < 1
    this.idle = x || y ? 0 : this.idle + dt
    if (!this.atDoor) this.forget()
    dt = this.easeView(true, dt, !!(x || y))
    this.yaw += x
    this.pitch = clamp(this.pitch - y, -1.21, .5)
    if (!this.calm && this.idle > .16) {
      const turn = wrap(Math.PI - yaw + offset - this.yaw)
      // Bring the long chase camera in before sweeping it under the shops.
      const cap = dt * (4.76 - 3.85 * THREE.MathUtils.smoothstep(this.dist, 3.8, 6.3))
      this.yaw += clamp(turn * (1 - Math.exp(-8 * dt)), -cap, cap)
      this.pitch = damp(this.pitch, -.166, this.dist > 4.6 ? 12 : 5, dt)
    }
    this.focus.lerp(at, 1 - Math.exp(-8 * dt))
    this.behind(D)
    this.dist = this.shoulder.boarding(this.cam.position, this.focus, D, this.dist, this.calm ? 4.6 : 3.55, dt)
    this.finish(this.calm ? 58 : clamp(48 + (3.34 - this.dist) * 16, 48, 74), dt, close ? this.backOut(walker) : 0)
  }

  /** Slow circle round a point: menus and paperwork. */
  orbit(centre: THREE.Vector3, radius: number, height: number, angle: number, dt: number, stiff = 2.5, fov = 52): void {
    P.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius)
    const want = P.length()
    D.copy(P).divideScalar(want)
    P.copy(centre).addScaledVector(D, room(this.physics, centre, D, want))
    this.hole(null, 0)
    const k = 1 - Math.exp(-stiff * dt)
    this.cam.position.lerp(P, k)
    this.dodge(P, centre)
    this.focus.lerp(centre, k)
    this.finish(fov, dt)
  }

  /** Which way the camera is from whoever it looks at. */
  private behind(out: THREE.Vector3, yaw = this.yaw, pitch = this.pitch): void {
    out.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  }
  /** Backed into a corner: walk round until there is something to see. */
  private sidestep(dt: number): void {
    this.cramped = damp(this.cramped, room(this.physics, this.focus, D, 4) < 2.8 ? 1 : 0, 6, dt)
    if (this.cramped < 0.3) return
    let best = 0, most = -1
    for (let i = 1; i <= 12; i++) {
      const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.52
      this.behind(P, this.yaw + turn)
      const free = room(this.physics, this.focus, P, 5) - Math.abs(turn) * 0.5
      if (free > most) {
        most = free
        best = turn
      }
    }
    this.yaw += best * (1 - Math.exp(-3.5 * dt))
  }

  /** Moving smoothly takes the camera through whatever has come in between. Cut to `goal` instead of filming the inside of a wall, or to somewhere else round `who` if that is in one as well. */
  private dodge(goal: THREE.Vector3, who: THREE.Vector3): boolean {
    const p = this.onset()
    if (!this.walled(p)) return false
    p.copy(goal)
    if (!this.walled(this.onset())) return true
    // nearer first, then further round, and from higher up if need be: the first with a clear view of them, or else the first that is not in a wall
    // `goal` can be right behind them, with a wall in between: that says which way to look, not how far
    const spare = new THREE.Vector3(), back = Math.max(4, goal.distanceTo(who))
    let found = false
    for (const lift of [0, 2.5]) for (let i = 0; i < 12; i++) for (const share of [0.75, 0.5, 0.35, 1]) {
      const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.52
      p.copy(goal).sub(who).applyAxisAngle(UP, turn).setLength(back * share).add(who)
      p.y += lift
      if (this.walled(this.onset()) || p.distanceTo(who) < 1.2) continue
      if (clear(this.physics, who, p) === 1) return true
      if (!found) spare.copy(p)
      found = true
    }
    p.copy(found ? spare : goal)
    if (!found) this.onset()
    return true
  }
  /** Whatever else happens, the camera stays on the set. */
  private onset(onFoot = false): THREE.Vector3 {
    // The outer alley can be closer to the wall than the chase camera's margin.
    const p = this.cam.position, out = reach(p.x, p.z), most = (onFoot ? .996 : .965) * taper(p.y)
    if (out > most) p.set((p.x / out) * most, p.y, STUDIO.z + ((p.z - STUDIO.z) / out) * most)
    p.y = clamp(p.y, 0.4, STUDIO.top - 4)
    return p
  }
  private walled(p: THREE.Vector3): boolean {
    let inside = false
    this.physics.world.intersectionsWithPoint(p, () => !(inside = true), SOLID)
    return inside
  }

  cut(at: THREE.Vector3, look: THREE.Vector3): void {
    this.cam.position.copy(at)
    this.focus.copy(look)
    this.dist = 6
  }

  /** Put this shot aside, whatever it was of. Call what comes back to return to it. */
  bookmark(): () => void {
    const { cam, yaw, pitch, dist, lens, view, share, idle, rear, cramped, peep, shake, atDoor, viewAge } = this
    const { eyes, indoors, threshold, incline, reveal } = this, lift = this.shoulder.lift
    const at = cam.position.clone(), look = this.focus.clone(), q = cam.quaternion.clone(), fov = cam.fov
    const hole = surfaceUniforms.uPeep.value.clone(), feet = surfaceUniforms.uFeet.value
    this.view = null
    return () => {
      this.cut(at, look)
      this.shoulder.lift = lift
      Object.assign(this, { yaw, pitch, dist, lens, view, idle, rear, cramped, peep, shake, atDoor, viewAge, eyes, indoors, threshold, incline, reveal })
      // Resume can draw once before simulating another frame. Restore the
      // lens, rotation and cutaway now, including after a window resize.
      cam.quaternion.copy(q)
      cam.fov = fov
      this.aside(share)
      cam.updateMatrixWorld()
      surfaceUniforms.uPeep.value.copy(hole)
      surfaceUniforms.uFeet.value = feet
    }
  }

  /** Slide the picture sideways (share of the screen), or up on a tall one, to keep somebody clear of the paperwork. */
  aside(share: number): void {
    this.share = share
    this.reframe()
  }
  share = 0
  /** After the window has changed shape, or the phone has been turned. */
  reframe(): void {
    const { share } = this, w = innerWidth, h = innerHeight
    if (share && w > 700 && w > h) this.cam.setViewOffset(w, h, w * share, 0, w, h)
    else if (share && h > w) this.cam.setViewOffset(w, h, 0, h * 0.24, w, h)
    else this.cam.clearViewOffset()
  }

  private finish(fov: number, dt: number, leaving = 0, onFoot = false): void {
    this.t += dt
    this.onset(onFoot)
    this.shake = this.calm ? 0 : damp(this.shake, 0, 5, dt)
    if (leaving > 0) {
      // At eye level the pelvis is straight down. Keep looking ahead while
      // the camera backs up far enough for the over-shoulder view.
      this.behind(D, this.yaw + (onFoot ? this.shoulder.glanceYaw : 0), this.pitch - (onFoot ? this.shoulder.dip : 0))
      T.copy(this.cam.position).addScaledVector(D, -2)
      this.cam.lookAt(T.lerp(this.focus, 1 - leaving))
    } else this.cam.lookAt(this.focus)
    const s = this.shake * this.shake * 0.09
    this.cam.rotateZ(Math.sin(this.t * 61) * s)
    this.cam.rotateX(Math.sin(this.t * 73 + 2) * s)
    this.cam.rotateY(Math.sin(this.t * 53 + 4) * s)
    this.lens = damp(this.lens, fov, 6, dt)
    // a phone held upright sees as far to the sides as a phone on its side does up and down
    this.cam.fov = (Math.atan(Math.tan((this.lens * Math.PI) / 360) * clamp(1.25 / this.cam.aspect, 1, 1.8)) * 360) / Math.PI
    this.cam.updateProjectionMatrix()
  }
}
