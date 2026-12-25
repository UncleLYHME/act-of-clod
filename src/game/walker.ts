import type { Collider, KinematicCharacterController, RigidBody } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { flaunt, gait, standing, strideOf } from '../actor/gait.ts'
import { POSES, type PoseName } from '../actor/pose.ts'
import type { Ragdoll } from '../actor/ragdoll.ts'
import { clamp, damp, wrap } from '../core/math.ts'
import { FEET, GRAVITY, RAPIER, type Physics, type Zone } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { PersonId } from '../rules/people.ts'
import { clear } from './overlook.ts'

/** Metres from sole to scalp, and half as wide as a door allows. */
const TALL = 1.72, WIDE = 0.29, HALF = TALL / 2 - WIDE
const JOG = 5, RUN = 8.8, JUMP = 6.7
/** Metres per second downwards after which it is no longer a jump. Four metres, about. */
const TOO_FAST = 10.5
/** How fast something has to come at them to knock them over. */
const SHOVED = 3.4
/** Late for the edge, or early for the ground: it still counts, for this many seconds. */
const LATE = 0.11, EARLY = 0.14
/** Seconds it takes to get up. */
const RISING = 0.55
const V = new THREE.Vector3(), W = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), UPRIGHT = { x: 0, y: 0, z: 0, w: 1 }

export interface Wish {
  /** Which way, in the world. Longer than 1 is no faster. */
  x: number
  z: number
  run: boolean
  jump: boolean
  /** Showing off. */
  pose: PoseName | null
}
/** What happens on the way. */
export interface Encounters {
  /** Walked into something at `into` metres per second. Returns the share of the speed that is left. */
  bump(t: Thing, into: number): number
  /** Something drove, flew or fell into them. */
  struck(t: Thing, closing: number): void
  pass(zone: Zone): void
  /** Too far down to land on their feet. */
  fell(): void
  /** Touched down. `on` sends them back up when it says how fast. */
  landed(on: Thing | null, fall: number): number
  jumped(): void
}

/** Somebody on their feet: a capsule that knows about kerbs, and a body that is posed on top of it. */
export class Walker {
  readonly pos = new THREE.Vector3()
  readonly vel = new THREE.Vector3()
  yaw = 0
  /** Stronger legs, slower falls, and what the weather has done to the pavement. */
  spring = 1
  glide = 0
  grip = 1
  limp: [number, number] = [0, 0]
  grounded = false
  on = false
  private readonly physics: Physics
  private readonly ragdoll: Ragdoll
  private readonly who: () => PersonId
  private readonly body: RigidBody
  private readonly capsule: Collider
  private readonly legs: KinematicCharacterController
  private readonly shape = new RAPIER.Capsule(HALF, WIDE)
  private readonly wide = new RAPIER.Capsule(HALF, WIDE + 0.1)
  private readonly near = new RAPIER.Capsule(HALF, WIDE + 0.35)
  private readonly met = new Map<Thing, number>()
  private readonly inside = new Set<Zone>()
  private readonly touching = new Set<Thing>()
  private readonly coming: { t: Thing; c: Collider }[] = []
  /** What is going past close enough to touch, and which way it faces them. */
  private readonly beside: { t: Thing; c: Collider; n: THREE.Vector3 }[] = []
  private wish: Wish = { x: 0, z: 0, run: false, jump: false, pose: null }
  private floor: Thing | null = null
  private late = 0
  private early = 0
  private t = 0
  private phase = 0
  private pace = 0
  private squat = 0
  private rising = 1
  private stun = 0
  private lying: ReturnType<Ragdoll['stance']> | null = null
  /** Seconds of wanting to go somewhere and not getting there because something is on top of them. */
  private jammed = 0

  constructor(physics: Physics, ragdoll: Ragdoll, who: () => PersonId) {
    this.physics = physics
    this.ragdoll = ragdoll
    this.who = who
    this.body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -50, 0))
    this.capsule = physics.world.createCollider(RAPIER.ColliderDesc.capsule(HALF, WIDE).setFriction(0.2).setCollisionGroups(FEET), this.body)
    this.body.setEnabled(false)
    this.legs = physics.world.createCharacterController(0.02)
    this.legs.enableAutostep(0.45, 0.18, true)
    this.legs.setMaxSlopeClimbAngle(0.95)
    this.legs.setMinSlopeSlideAngle(1.05)
    this.legs.setApplyImpulsesToDynamicBodies(true)
    this.legs.setCharacterMass(75)
  }

  /** The nearest place to `near` where there is room to stand up. Where the soles go, or null. */
  find(near: THREE.Vector3): THREE.Vector3 | null {
    const { world } = this.physics, { QueryFilterFlags: F } = RAPIER
    // loose things get out of the way if they have to
    for (const flags of [F.EXCLUDE_SENSORS, F.EXCLUDE_SENSORS | F.EXCLUDE_DYNAMIC]) for (const far of [0, 0.45, 0.9, 1.5, 2.3, 3.2]) for (let i = 0; i < (far ? 8 : 1); i++) for (const lift of [0.95, 1.7]) {
      const a = (i / 8) * Math.PI * 2
      P.set(near.x + Math.sin(a) * far, near.y + lift, near.z + Math.cos(a) * far)
      if (world.intersectionWithShape(P, UPRIGHT, this.shape, flags, FEET)) continue
      // not on the other side of a wall
      if (clear(this.physics, V.copy(near).setY(near.y + 0.25), P) < 1) continue
      const hit = world.castShape(P, UPRIGHT, V.set(0, -1, 0), this.shape, 0.02, 3, true, flags, FEET)
      if (hit) return new THREE.Vector3(P.x, P.y - hit.time_of_impact - TALL / 2, P.z)
    }
    return null
  }

  /** On their feet, soles at `at`. `lying` when they still have to get up. */
  start(at: THREE.Vector3, yaw: number, lying: boolean): void {
    this.pos.copy(at).setY(at.y + TALL / 2 + 0.02)
    this.vel.set(0, 0, 0)
    this.yaw = yaw
    this.floor = null
    this.grounded = true
    this.late = this.early = this.squat = this.stun = this.pace = this.jammed = 0
    this.met.clear()
    this.inside.clear()
    this.rising = lying ? 0 : 1
    this.lying = lying ? this.ragdoll.stance() : null
    this.ragdoll.solid = false
    this.body.setEnabled(true)
    this.body.setTranslation(this.pos, true)
    this.on = true
    this.draw(0)
  }
  stop(): void {
    if (!this.on) return
    this.on = false
    this.body.setEnabled(false)
    this.ragdoll.solid = true
  }

  want(w: Wish): void {
    this.wish = w
    if (w.jump) this.early = EARLY
  }
  /** Bounced off something. */
  recoil(v: THREE.Vector3, seconds: number): void {
    this.vel.copy(v)
    this.grounded = v.y <= 0
    this.late = 0
    this.stun = seconds
  }

  step(h: number, meet: Encounters): void {
    if (!this.on) return
    const { vel, wish, legs, pos } = this, busy = this.rising < 1 || this.stun > 0
    this.t += h
    this.stun -= h
    this.early -= h
    this.late = this.grounded ? LATE : this.late - h
    this.rising = Math.min(1, this.rising + h / RISING)
    // first, because legs step aside for a tram as if it were a door
    this.dodge(h, meet)
    if (!this.on) return
    // a step towards the speed they would like
    const far = Math.hypot(wish.x, wish.z), top = (wish.run ? RUN : JOG) * (1 - Math.max(...this.limp) * 0.25), k = busy ? 0 : (Math.min(1, far) * top) / Math.max(far, 1e-6)
    V.set(wish.x * k - vel.x, 0, wish.z * k - vel.z)
    const d = V.length(), most = (this.grounded ? 46 * this.grip ** 2 : 15) * (this.stun > 0 ? 0.25 : 1) * h
    vel.addScaledVector(V, d > most ? most / d : 1)
    if (far > 0.15 && !busy) {
      const turn = Math.atan2(wish.x, wish.z) - this.yaw
      this.yaw += wrap(turn) * (1 - Math.exp(-(this.grounded ? 15 : 6) * h))
    }
    if (this.early > 0 && this.late > 0 && !busy) {
      vel.y = JUMP * this.spring
      this.grounded = false
      this.early = this.late = 0
      meet.jumped()
    }
    if (this.grounded) vel.y = -1.5
    else vel.y -= GRAVITY * (1 - this.glide) * h
    if (vel.y > 0) legs.disableSnapToGround()
    else legs.enableSnapToGround(0.28)

    // whatever they are standing on takes them with it
    const lift = this.floor && this.floor.state === 'home' && this.floor.spec.nature === 'moved' ? this.floor.before : null
    V.copy(vel).multiplyScalar(h)
    if (lift) V.addScaledVector(lift, h)
    W.copy(V)
    legs.computeColliderMovement(this.capsule, V, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, FEET)
    let m = legs.computedMovement()
    const grounded = legs.computedGrounded()
    // now and then it is asked to slide over a floor and does not budge, with nothing in the way but the floor
    if (this.grounded && Math.hypot(V.x, V.z) > 1e-4 && Math.hypot(m.x, m.z) < 1e-5 && !this.walled()) {
      const { y } = m
      legs.computeColliderMovement(this.capsule, V.setY(0.004), RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, FEET)
      m = legs.computedMovement()
      m.y += y - 0.004
    }
    // Rapier carries people along as well, but only on some steps
    if (lift && !this.walled()) {
      m.x = W.x
      m.z = W.z
    }
    this.shrug(m, h)
    const was = this.grounded, fall = -vel.y
    this.grounded = (grounded || legs.computedGrounded()) && vel.y <= 0
    this.jammed = far > 0.3 && !busy && Math.hypot(m.x, m.z) < 1e-4 && this.pressed() ? this.jammed + h : 0
    pos.x += m.x
    pos.y += m.y
    pos.z += m.z
    // it does not always say what they are standing on
    if (!this.grounded) this.floor = null
    let kept = 1
    for (let i = 0; i < legs.numComputedCollisions(); i++) {
      const c = legs.computedCollision(i), o = c?.collider ? this.physics.ownerOf(c.collider) : undefined
      if (!c || o?.kind !== 'thing') continue
      if (Math.abs(c.normal1.y) > 0.6) {
        if (c.normal1.y > 0) this.floor = o.thing
        continue
      }
      const into = Math.abs(vel.x * c.normal1.x + vel.z * c.normal1.z)
      if (!this.fresh(o.thing)) continue
      kept = Math.min(kept, meet.bump(o.thing, into))
      // it may have ended there
      if (!this.on) return
    }
    if (kept < 1 && this.stun <= 0) {
      vel.x *= kept
      vel.z *= kept
    } else if (this.stun <= 0 && this.walled()) {
      // nobody runs on the spot against a wall
      const x = m.x / h - (lift?.x ?? 0), z = m.z / h - (lift?.z ?? 0)
      if (Math.hypot(x, z) < Math.hypot(vel.x, vel.z) * 0.98) {
        vel.x = x
        vel.z = z
      }
    }
    // a ceiling. On the way down it is only a wall they have just bounced off
    if (vel.y > 0 && W.y > 0 && m.y < W.y * 0.4) vel.y = 0
    if (this.grounded && !was) {
      const back = meet.landed(this.floor, fall)
      if (!this.on) return
      if (back > 0) {
        vel.y = back
        this.grounded = false
      } else if (fall > 3) this.squat = clamp((fall - 2) / 7)
    }
    if (!this.grounded && vel.y < -TOO_FAST) return meet.fell()
    if (this.jammed > 0.6) this.budge()
    this.body.setNextKinematicTranslation(pos)
    this.look(meet)
  }

  /** Something upright was in the way of the last move, other than `but`. */
  private walled(but?: Collider): boolean {
    for (let i = 0; i < this.legs.numComputedCollisions(); i++) {
      const c = this.legs.computedCollision(i)
      if (c && Math.abs(c.normal1.y) <= 0.6 && (!but || c.collider?.handle !== but.handle)) return true
    }
    return false
  }
  /** Not twice in a moment. */
  private fresh(t: Thing): boolean {
    if (this.t - (this.met.get(t) ?? -9) < 0.4) return false
    this.met.set(t, this.t)
    return true
  }
  /** Something solid is where they are. */
  private pressed(): boolean {
    return this.physics.world.intersectionWithShape(this.pos, UPRIGHT, this.shape, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, FEET, this.capsule) !== null
  }
  private budge(): void {
    this.jammed = 0
    const to = this.find(P.copy(this.pos).clone())
    if (to) this.pos.copy(to).setY(to.y + TALL / 2 + 0.02)
  }

  /** Whatever is coming at them fast enough and is about to arrive. Passing by is not arriving. */
  private dodge(h: number, meet: Encounters): void {
    const { coming, beside, physics, pos } = this
    coming.length = beside.length = 0
    physics.world.intersectionsWithShape(pos, UPRIGHT, this.near, (c) => {
      const o = physics.ownerOf(c), t = o?.kind === 'thing' ? o.thing : null
      if (t && t.state !== 'gone' && !t.brittle && t !== this.floor && t.before.lengthSq() > 0.04) coming.push({ t, c })
      return true
    }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, FEET, this.capsule)
    for (const { t, c } of coming) {
      const hit = c.contactShape(this.shape, pos, UPRIGHT, 0.5)
      if (!hit) continue
      // out of the thing and into the person
      V.copy(hit.normal1 as THREE.Vector3)
      if (W.copy(pos).sub(hit.point1 as THREE.Vector3).dot(V) < 0) V.negate()
      if (hit.distance < 0.15) beside.push({ t, c, n: V.clone() })
      if (t.mass <= 3) continue
      // jumping on top of it is their own doing
      const closing = W.copy(t.before).sub(this.vel).dot(V)
      if (t.before.dot(V) <= SHOVED || closing < 0.5) continue
      // two steps ahead: any closer, and the legs have stepped aside already
      if (!c.castShape(t.before, this.shape, pos, UPRIGHT, this.vel, 0.02, h * 2.5, true)) continue
      meet.struck(t, closing)
      if (!this.on) return
    }
  }

  /** Rapier lets anything that brushes past take them along, as if they had hold of it. */
  private shrug(m: { x: number; z: number }, h: number): void {
    for (const { t, c, n } of this.beside) {
      const along = P.copy(t.before).addScaledVector(n, -t.before.dot(n)).setY(0), v = along.length()
      if (v < 0.1 || this.walled(c)) continue
      const drag = Math.min((m.x - W.x) * along.x + (m.z - W.z) * along.z, v * v * h) / (v * v)
      if (drag <= 0) continue
      m.x -= along.x * drag
      m.z -= along.z * drag
    }
  }

  /** Glass and tripwires. */
  private look(meet: Encounters): void {
    const { touching, inside, physics, pos } = this
    touching.clear()
    const here = new Set<Zone>()
    physics.world.intersectionsWithShape(pos, UPRIGHT, this.wide, (c) => {
      const o = physics.ownerOf(c)
      if (o?.kind === 'thing' && o.thing.state !== 'gone') touching.add(o.thing)
      else if (o?.kind === 'zone') here.add(o.zone)
      return true
    }, undefined, FEET, this.capsule)
    for (const z of here) if (!inside.has(z)) {
      inside.add(z)
      meet.pass(z)
      if (!this.on) return
    }
    for (const z of inside) if (!here.has(z)) inside.delete(z)
    for (const t of touching) {
      if (t.brittle) {
        if (this.fresh(t)) meet.bump(t, Math.hypot(this.vel.x, this.vel.z))
      }
      if (!this.on) return
    }
  }

  /** Put the body where the feet are. Once a frame, after physics. */
  draw(dt: number, foot: (hard: number) => void = () => {}): void {
    if (!this.on) return
    const who = this.who(), v = Math.hypot(this.vel.x, this.vel.z), pace = v <= JOG ? v / JOG : 1 + (v - JOG) / (RUN - JOG), before = Math.floor(this.phase / Math.PI)
    this.pace = damp(this.pace, pace, 14, dt)
    this.squat = damp(this.squat, 0, 7, dt)
    if (this.grounded) {
      this.phase += ((v * dt) / strideOf(who, this.pace)) * Math.PI * 2
      if (Math.floor(this.phase / Math.PI) !== before && v > 0.5) foot(clamp(v / RUN))
    }
    // half a foot of nothing is a kerb, not a jump
    const pose = gait(who, { phase: this.phase, pace: this.pace, rise: this.grounded || this.late > 0 ? null : this.vel.y, t: this.t, squat: this.squat, limp: this.limp })
    const shown = this.wish.pose && this.grounded && v < 0.6 ? flaunt(pose, POSES[this.wish.pose]) : pose
    P.copy(this.pos)
    P.y += standing(shown) - TALL / 2 - 0.02
    const k = this.rising
    if (k >= 1) this.lying = null
    this.ragdoll.place(P, Q.setFromAxisAngle(UP, this.yaw), shown, this.lying ? { from: this.lying, k: k * k * (3 - 2 * k) } : undefined)
  }
}
