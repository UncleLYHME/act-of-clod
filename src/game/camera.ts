import * as THREE from 'three'
import { clamp, damp } from '../core/math.ts'
import { surfaceUniforms } from '../gfx/surface.ts'
import { RAPIER, type Physics } from '../physics/physics.ts'
import { reach, STUDIO, taper } from '../world/edge.ts'
import { GROUPS, clear, overlook } from './overlook.ts'

/** Whatever stands still and is not made of air. */
const SOLID = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.ONLY_FIXED
const LENS = new RAPIER.Ball(0.32), STILL = { x: 0, y: 0, z: 0, w: 1 }, UP = new THREE.Vector3(0, 1, 0)
const T = new THREE.Vector3(), P = new THREE.Vector3(), D = new THREE.Vector3()

export class Rig {
  yaw = 0
  pitch = -0.2
  private readonly cam: THREE.PerspectiveCamera
  private readonly physics: Physics
  private readonly focus = new THREE.Vector3()
  private dist = 6
  private shake = 0
  /** Hardest knock since somebody last asked, for whatever can rumble. */
  thump = 0
  private lens = 56
  private idle = 0
  /** Something big going on elsewhere, and the spot it is being filmed from. */
  private view: { at: () => THREE.Vector3; left: number; out: THREE.Vector3 | null; size: number; spot: THREE.Vector3 | null; age: number } | null = null
  /** How far open the peephole is, 0..1. See `surface.ts`. */
  private peep = 0
  private t = 0
  private cramped = 0

  constructor(cam: THREE.PerspectiveCamera, physics: Physics) {
    this.cam = cam
    this.physics = physics
  }

  kick(amount: number): void {
    this.thump = Math.max(this.thump, amount)
    this.shake = Math.min(1.2, Math.max(this.shake, amount))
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
    D.copy(this.focus).sub(this.cam.position)
    const seen = Math.atan2(D.x, -D.z)
    // a wall can have sent the camera round to another side of them than the one it was asked for
    return this.view || (Math.hypot(D.x, D.z) > 0.25 * D.length() && Math.cos(seen - this.yaw) < 0.88) ? seen : this.yaw
  }
  get filming(): boolean {
    return this.view !== null
  }
  /** Keep up with somebody who has just been moved. */
  jump(to: THREE.Vector3): void {
    D.copy(to).sub(this.focus)
    this.focus.add(D)
    this.cam.position.add(D)
    this.view = null
  }
  forget(): void {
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
      D.set(-Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch))
      this.focus.copy(target)
      this.dist = this.room(target, D, 6)
      P.copy(target).addScaledVector(D, this.dist)
      if (this.cam.position.distanceTo(P) > 26 || clear(this.physics, this.cam.position, P) < 1) this.cam.position.copy(P)
      return false
    }
    const at = v.at(), see = [v.out ? at.clone().addScaledVector(v.out, 1.5) : at.clone().setY(at.y + 1.2), target.clone().setY(target.y + 0.6)]
    // once a second, check that nothing has got in the way
    const blocked = v.spot !== null && v.age > 1.1 && clear(this.physics, see[0] ?? at, v.spot) < 1 && clear(this.physics, see[1] ?? at, v.spot) < 1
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
    const r = Math.min(0.62, Math.max(0.16, 2.9 / (Math.max(1, depth) * Math.tan((this.cam.fov * Math.PI) / 360))))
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

  follow(target: THREE.Vector3, vel: THREE.Vector3, look: { x: number; y: number }, dt: number, inside: { out: THREE.Vector3; depth: number } | null = null): void {
    const speed = vel.length()
    this.idle = look.x || look.y ? 0 : this.idle + dt
    this.yaw += look.x
    this.pitch = clamp(this.pitch - look.y, -1.25, 0.6)
    if (this.idle > 0.7 && Math.hypot(vel.x, vel.z) > 5) {
      const want = Math.atan2(vel.x, -vel.z)
      let turn = want - this.yaw
      turn = Math.atan2(Math.sin(turn), Math.cos(turn))
      // on foot, coming back towards the camera is a way of looking at them, not a request to turn round
      this.yaw += this.walking ? Math.sin(turn) * Math.max(0, 0.45 + Math.cos(turn)) * (1 - Math.exp(-1.5 * dt)) : turn * (1 - Math.exp(-2.4 * dt))
      if (!this.walking) this.pitch = damp(this.pitch, clamp(-0.22 + (vel.y / Math.max(speed, 1)) * 0.22, -0.7, 0.1), 1.8, dt)
    }
    if (this.crane(target, dt)) return
    T.copy(target).addScaledVector(vel, 0.05)
    // indoors: stand in the street and look in through the window, like the neighbours do
    let across = false
    if (inside && this.idle > 0.4) {
      const side = Math.atan2(-inside.out.x, inside.out.z) - this.yaw, turn = Math.atan2(Math.sin(side), Math.cos(side))
      // from the other side of the building: be there, not on the way there through the neighbours
      across = Math.abs(turn) > 2
      this.yaw += across ? turn : turn * (1 - Math.exp(-6 * dt))
      this.pitch = across ? -0.04 : damp(this.pitch, -0.04, 5, dt)
    }
    this.focus.lerp(T, across ? 1 : 1 - Math.exp(-16 * dt))
    D.set(-Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch))
    if (!inside && !this.walking && this.idle > 0.4) this.sidestep(dt)
    D.set(-Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch))
    const want = 4.6 + clamp(speed / 40) * 2.6
    const peek = inside && D.dot(inside.out) > 0.8
    // from outside the wall, as far back as the building across the way allows
    const free = peek ? inside.depth + 0.6 + this.room(T.copy(this.focus).addScaledVector(D, inside.depth + 0.6), D, 4.6) : this.room(this.focus, D, want)
    this.dist = across ? free : free < this.dist ? damp(this.dist, free, 18, dt) : damp(this.dist, free, 3, dt)
    P.copy(this.focus).addScaledVector(D, this.dist)
    P.y = Math.max(P.y + 0.25, 0.45)
    this.cam.position.lerp(P, across ? 1 : 1 - Math.exp(-22 * dt))
    if (this.dodge(P.copy(this.focus).addScaledVector(D, Math.min(free, this.dist)), target)) this.dist = this.cam.position.distanceTo(this.focus)
    this.finish(58 + clamp((speed - 12) / 32) * 20, dt)
    this.peek(target, dt)
  }

  /** Slow circle round a point: menus and paperwork. */
  orbit(centre: THREE.Vector3, radius: number, height: number, angle: number, dt: number, stiff = 2.5, fov = 52): void {
    P.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius)
    const want = P.length()
    D.copy(P).divideScalar(want)
    P.copy(centre).addScaledVector(D, this.room(centre, D, want))
    this.hole(null, 0)
    const k = 1 - Math.exp(-stiff * dt)
    this.cam.position.lerp(P, k)
    this.dodge(P, centre)
    this.focus.lerp(centre, k)
    this.finish(fov, dt)
  }

  /** Backed into a corner: walk round until there is something to see. */
  private sidestep(dt: number): void {
    this.cramped = damp(this.cramped, this.room(this.focus, D, 4) < 2.8 ? 1 : 0, 6, dt)
    if (this.cramped < 0.3) return
    let best = 0, most = -1
    for (let i = 1; i <= 12; i++) {
      const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.52
      P.set(-Math.sin(this.yaw + turn) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw + turn) * Math.cos(this.pitch))
      const free = this.room(this.focus, P, 5) - Math.abs(turn) * 0.5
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
  private onset(): THREE.Vector3 {
    const p = this.cam.position, out = reach(p.x, p.z), most = 0.965 * taper(p.y)
    if (out > most) p.set((p.x / out) * most, p.y, STUDIO.z + ((p.z - STUDIO.z) / out) * most)
    p.y = Math.min(STUDIO.top - 4, Math.max(0.4, p.y))
    return p
  }
  private walled(p: THREE.Vector3): boolean {
    let inside = false
    this.physics.world.intersectionsWithPoint(p, () => !(inside = true), SOLID)
    return inside
  }

  /** How far the camera can back off from a point before it hits something. */
  private room(from: THREE.Vector3, dir: THREE.Vector3, want: number): number {
    // a ball, not a line: the lens has a width, and walls are often met at a slant
    const hit = this.physics.world.castShape(from, STILL, dir, LENS, 0, want, false, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, GROUPS)
    return hit ? Math.max(0.7, hit.time_of_impact - 0.05) : want
  }

  cut(at: THREE.Vector3, look: THREE.Vector3): void {
    this.cam.position.copy(at)
    this.focus.copy(look)
    this.dist = 6
  }

  /** Remember this shot. Call what comes back to return to it. */
  bookmark(): () => void {
    const at = this.cam.position.clone(), look = this.focus.clone(), { yaw, pitch, dist, lens } = this
    return () => {
      this.cut(at, look)
      Object.assign(this, { yaw, pitch, dist, lens })
      this.aside(0)
    }
  }

  /** Slide the picture sideways (share of the screen), or up on a tall one, to keep somebody clear of the paperwork. */
  aside(share: number): void {
    this.share = share
    this.reframe()
  }
  private share = 0
  /** After the window has changed shape, or the phone has been turned. */
  reframe(): void {
    const { share } = this, w = innerWidth, h = innerHeight
    if (share && w > 700 && w > h) this.cam.setViewOffset(w, h, w * share, 0, w, h)
    else if (share && h > w) this.cam.setViewOffset(w, h, 0, h * 0.24, w, h)
    else this.cam.clearViewOffset()
  }

  private finish(fov: number, dt: number): void {
    this.t += dt
    this.onset()
    this.shake = damp(this.shake, 0, 5, dt)
    this.cam.lookAt(this.focus)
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
