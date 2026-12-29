import type { Collider, KinematicCharacterController, RigidBody } from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { flaunt, getUp } from '../actor/gait.ts'
import type { Soles } from '../actor/soles.ts'
import { POSES } from '../actor/pose.ts'
import { prepareReach, type Handover, type Reach } from '../actor/reach.ts'
import type { Ragdoll } from '../actor/ragdoll.ts'
import { clamp, damp, wrap } from '../core/math.ts'
import { FEET, GRAVITY, RAPIER, WALKABLE, type Physics, type Zone } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { PersonId } from '../rules/people.ts'
import type { Fuses } from '../world/bangs.ts'
import { carry, pivot, type Carrier } from '../physics/carry.ts'
import { Rebound, support } from '../physics/rebound.ts'
import { HEIGHT, JOG, RUN, Stride, TALL, type Wish } from './stride.ts'
import { plant } from './kick.ts'
import { clear } from './overlook.ts'

export type { Wish } from './stride.ts'
interface Hop { deck: Thing; drift: THREE.Vector3 }
export type Footfall = (hard: number, at: THREE.Vector3, left: boolean) => void

/** Metres from sole to scalp, and half as wide as a door allows. */
const WIDE = 0.29, HALF = TALL / 2 - WIDE
const SLOPE = 0.95, SUPPORT = Math.cos(SLOPE)
const JUMP = 7.2
/** Metres per second downwards after which it is no longer a jump. Four metres, about. */
const TOO_FAST = 10.5
/** How fast something has to come at them to knock them over. */
const SHOVED = 3.4
/** Late for the edge, or early for the ground: it still counts, for this many seconds. */
const LATE = 0.11, EARLY = 0.14
/** Seconds it takes to get up. */
const RISING = 0.55
const V = new THREE.Vector3(), W = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), UPRIGHT = { x: 0, y: 0, z: 0, w: 1 }

/** What happens on the way. */
export interface Encounters {
  /** Share of speed left after the impact, or null if there was no contact to act on. */
  bump(t: Thing, into: number): number | null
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
  soles?: Soles
  carrier?: Thing
  spring = 1
  glide = 0
  grip = 1
  limp: [number, number] = [0, 0]
  grounded = false
  on = false
  private readonly physics: Physics
  private readonly ragdoll: Ragdoll
  private readonly stride: Stride
  private readonly body: RigidBody
  private readonly capsule: Collider
  private readonly legs: KinematicCharacterController
  private readonly shape = new RAPIER.Capsule(HALF, WIDE)
  private readonly wide = new RAPIER.Capsule(HALF, WIDE + 0.1)
  private readonly bounce = new Rebound()
  private readonly heelShape = new RAPIER.Ball(WIDE - .01)
  private readonly near = new RAPIER.Capsule(HALF, 0.9)
  private readonly met = new Map<Thing, number>()
  private readonly inside = new Set<Zone>()
  private readonly touching = new Set<Thing>()
  private readonly coming: { t: Thing; c: Collider }[] = []
  private readonly leaving = new Set<number>()
  private readonly obstacle = (c: Collider): boolean => !this.leaving.has(c.handle)
  /** What is going past close enough to touch, and which way it faces them. */
  private readonly beside: { t: Thing; c: Collider; n: THREE.Vector3 }[] = []
  private wish: Wish = { x: 0, z: 0, run: 0, jump: false, pose: null }
  private floor: Thing | null = null
  private readonly normal = new THREE.Vector3(0, 1, 0)
  get underfoot(): Thing | null { return this.grounded && this.floor?.state === 'home' ? this.floor : null }
  get onStairs(): boolean { return this.floor?.spec.stairs === true && this.floor.state === 'home' }
  private late = 0
  private early = 0
  private t = 0
  private heel = 0
  private lean = 0
  ankles: [number, number] = [0, 0]
  private rising = 1
  get recovering(): boolean { return this.rising < 1 }
  private stun = 0
  private lying: ReturnType<Ragdoll['stance']> | null = null
  /** Seconds of wanting to go somewhere and not getting there because something is on top of them. */
  private jammed = 0

  readonly fuses: Fuses
  constructor(physics: Physics, ragdoll: Ragdoll, who: () => PersonId, fuses: Fuses) {
    this.fuses = fuses
    this.physics = physics
    this.ragdoll = ragdoll
    this.body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -50, 0))
    this.capsule = physics.world.createCollider(RAPIER.ColliderDesc.capsule(HALF, WIDE).setFriction(0.2).setCollisionGroups(FEET), this.body)
    this.body.setEnabled(false)
    this.stride = new Stride(physics, this.body, who)
    this.legs = physics.world.createCharacterController(0.02)
    this.legs.enableAutostep(0.45, 0.18, true)
    this.legs.setMaxSlopeClimbAngle(SLOPE)
    this.legs.setMinSlopeSlideAngle(1.05)
    this.legs.setApplyImpulsesToDynamicBodies(true)
    this.legs.setCharacterMass(75)
  }

  /** The nearest place to `near` where there is room to stand up. Where the soles go, or null. */
  find(near: THREE.Vector3, maxFloor = Infinity): THREE.Vector3 | null {
    const { world } = this.physics, { QueryFilterFlags: F } = RAPIER
    // loose things get out of the way if they have to
    for (const flags of [F.EXCLUDE_SENSORS, F.EXCLUDE_SENSORS | F.EXCLUDE_DYNAMIC]) for (const far of [0, 0.45, 0.9, 1.5, 2.3, 3.2]) for (let i = 0; i < (far ? 8 : 1); i++) for (const lift of [0.95, 1.7]) {
      const a = (i / 8) * Math.PI * 2
      P.set(near.x + Math.sin(a) * far, near.y + lift, near.z + Math.cos(a) * far)
      if (world.intersectionWithShape(P, UPRIGHT, this.shape, flags, WALKABLE)) continue
      // not on the other side of a wall
      if (clear(this.physics, V.copy(near).setY(near.y + 0.25), P) < 1) continue
      const hit = world.castShape(P, UPRIGHT, V.set(0, -1, 0), this.shape, 0.02, 3, true, flags, WALKABLE)
      // A bin or door grazing the capsule can register at time zero on
      // the way down. Only stand on a face the legs could actually climb.
      if (!hit || hit.normal1.y < SUPPORT) continue
      const y = P.y - hit.time_of_impact - TALL / 2
      if (y > maxFloor) continue
      const floor = this.physics.ownerOf(hit.collider)
      if (floor?.kind === 'thing' && floor.thing.spec.cover === 'people') continue
      return new THREE.Vector3(P.x, y, P.z)
    }
    return null
  }

  /** On their feet, soles at `at`. `lying` when they still have to get up. */
  start(at: THREE.Vector3, yaw: number, lying: boolean): void {
    this.pos.copy(at).setY(at.y + HEIGHT)
    this.vel.set(0, 0, 0)
    this.yaw = yaw
    this.floor = null
    this.bounce.clear()
    this.normal.copy(UP)
    this.grounded = true
    this.lean = this.late = this.early = this.stun = this.jammed = this.heel = 0
    this.stride.reset(this.pos)
    this.soles?.settle()
    this.carrier = undefined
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
  board(): void {
    this.body.setEnabled(false)
    this.early = 0
    this.wish = { x: 0, z: 0, run: 0, jump: false, pose: null }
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
    this.bounce.clear()
    this.vel.copy(v)
    this.grounded = v.y <= 0
    this.late = 0
    this.stun = seconds
  }

  step(h: number, meet: Encounters, cabin?: Carrier, hop?: Hop): void {
    if (!this.on) return
    const { vel, wish, legs, pos } = this, busy = this.rising < 1 || this.stun > 0
    this.t += h
    this.stun -= h
    this.early -= h
    this.late = this.grounded ? LATE : this.late - h
    this.rising = Math.min(1, this.rising + h / RISING)
    // first, because legs step aside for a tram as if it were a door
    const carrier = this.carrier = cabin?.body
    if (carrier && this.recovering) this.lying?.get('pelvis')?.p.addScaledVector(carrier.before, h)
    this.dodge(h, meet, cabin?.enclose ? carrier : undefined, hop)
    if (!this.on) return
    // a step towards the speed they would like
    const far = Math.hypot(wish.x, wish.z), top = (JOG + (RUN - JOG) * wish.run) * (1 - Math.max(...this.limp) * 0.25)
    const k = busy ? 0 : (Math.min(1, far) * top) / Math.max(far, 1e-6)
    V.set(wish.x * k + (hop?.drift.x ?? 0) - vel.x, 0, wish.z * k + (hop?.drift.z ?? 0) - vel.z)
    // A walker can plant a foot to brake even on ice. A sprint still takes
    // about two metres to stop in snow and a short shuffle in the dry.
    const d = V.length(), most = (this.grounded ? (far < 0.1 ? 55 : 38) * Math.sqrt(this.grip) : far < 0.1 ? 3 : 18) * (this.stun > 0 ? 0.25 : 1) * h
    vel.addScaledVector(V, d > most ? most / d : 1)
    if (wish.boot && wish.facing !== undefined && this.grounded && !busy) plant(vel, wish.boot)
    const turning = (far > 0.15 || wish.facing !== undefined) && !busy
    this.lean = damp(this.lean, turning && wish.facing === undefined ? clamp(wrap(Math.atan2(wish.x, wish.z) - this.yaw), -1, 1) : 0, 9, h)
    if (turning) {
      const turn = (wish.facing ?? Math.atan2(wish.x, wish.z)) - this.yaw
      const angle = wrap(turn) * (1 - Math.exp(-(this.grounded ? 15 : 6) * h))
      // Reversing direction plants a foot before the shoulders come round.
      const limit = (wish.facing === undefined ? 10.5 : 9) * h
      this.yaw += clamp(angle, -limit, limit)
    }
    if (this.bounce.loading && (this.early > 0 || wish.jumpHeld)) this.bounce.push(JUMP * this.spring)
    const up = this.bounce.release(h, this.floor, this.grounded)
    if (up || (!this.bounce.loading && this.early > 0 && this.late > 0 && !busy)) {
      vel.y = up || JUMP * this.spring
      this.grounded = false
      this.early = this.late = 0
      if (!up) { this.bounce.clear(); meet.jumped() }
    }
    if (this.grounded) vel.y = -1.5
    else vel.y -= GRAVITY * (1 - this.glide) * h
    if (vel.y > 0) legs.disableSnapToGround()
    else legs.enableSnapToGround(0.28)

    // whatever they are standing on takes them with it
    const lift = carrier?.before ?? (this.floor && this.floor.state === 'home' && this.floor.spec.nature === 'moved' ? this.floor.before : null)
    V.copy(vel).multiplyScalar(h)
    if (this.grounded && this.onStairs && this.normal.y < 0.995) {
      // Ask the controller to follow the rake. Projecting a horizontal stride
      // and gravity onto a steep ramp otherwise leaves barely a third of a step.
      const { x, y, z } = this.normal, rise = -(V.x * x + V.z * z) / y
      const flat = Math.hypot(V.x, V.z)
      if (flat > 1e-5) {
        const scale = flat / Math.hypot(flat, rise)
        V.multiplyScalar(scale)
        if (rise > 0) V.y = rise * scale - h * 0.2
      }
    }
    if (lift) V.addScaledVector(lift, h)
    W.copy(V)
    const obstacle = this.leaving.size ? this.obstacle : undefined
    legs.computeColliderMovement(this.capsule, V, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, obstacle)
    let m = legs.computedMovement()
    const grounded = legs.computedGrounded()
    // The floor alone can swallow almost a whole stride at a seam.
    const stride = V.x * V.x + V.z * V.z
    const stalled = this.normal.y > 0.995 && m.x * V.x + m.z * V.z < 0.45 * stride
    if (this.grounded && stride > 1e-8 && (stalled || Math.hypot(m.x, m.z) < 1e-5) && !this.walled()) {
      // Retry above the floor. Only remove lift the controller actually made.
      const { y } = m, margin = legs.offset()
      legs.computeColliderMovement(this.capsule, V.setY(margin), RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, obstacle)
      m = legs.computedMovement()
      m.y = y + Math.max(0, m.y - margin)
    }
    // Rapier carries people along as well, but only on some steps
    if (lift && !this.walled()) {
      m.x = W.x
      m.z = W.z
    }
    this.shrug(m, h)
    const was = this.grounded, fall = -vel.y
    this.grounded = (grounded || legs.computedGrounded()) && vel.y <= 0
    let kept = 1, vessel: Thing | undefined
    const riding = cabin && carry(cabin, h, pos, vel, WIDE + .02, HEIGHT, was && this.floor === carrier, m,
      cabin.hard ? into => { kept = this.bump(cabin.body, into, meet) } : undefined)
    if (!this.on) return
    if (riding) this.grounded = true
    // Rapier adds a tiny downhill separation at every contact, even at rest.
    // Keep the feet planted on a solid stair. A shove or a lost floor still wins.
    if (was && this.grounded && this.onStairs && !vel.x && !vel.z && Math.hypot(m.x, m.y, m.z) < 0.001) m.x = m.y = m.z = 0
    this.jammed = far > 0.3 && !busy && Math.hypot(m.x, m.z) < 1e-4 && this.pressed() ? this.jammed + h : 0
    // The solid base under the entire town ends at y = 0. Rapier's
    // ground cast can sink into this wide slab by a few cm each step.
    pos.set(pos.x + m.x, this.grounded ? Math.max(HEIGHT, pos.y + m.y) : pos.y + m.y, pos.z + m.z)
    // it does not always say what they are standing on
    if (!this.grounded) this.floor = null
    for (let i = 0; i < legs.numComputedCollisions(); i++) {
      const c = legs.computedCollision(i), o = c?.collider ? this.physics.ownerOf(c.collider) : undefined
      if (!c || o?.kind !== 'thing') continue
      if (Math.abs(c.normal1.y) > 0.6) {
        if (o.thing.spec.solidGlass) {
          this.bump(o.thing, Math.abs(vel.dot(c.normal1)), meet)
          if (!this.on) return
          if (o.thing.state === 'gone') continue
        }
        if (c.normal1.y > 0) {
          this.floor = o.thing
          this.normal.set(c.normal1.x, c.normal1.y, c.normal1.z)
        }
        continue
      }
      const relative = o.thing === hop?.deck ? V.copy(vel).sub(o.thing.before) : vel
      const into = Math.abs(relative.x * c.normal1.x + relative.z * c.normal1.z)
      const fraction = this.bump(o.thing, into, meet)
      if (fraction < kept) {
        kept = fraction
        vessel = o.thing === hop?.deck ? o.thing : undefined
      }
      // it may have ended there
      if (!this.on) return
    }
    // At a flush boarding edge the surrounding ground can touch too.
    if (riding) {
      this.floor = cabin.body
      this.normal.copy(UP)
    }
    if (kept < 1 && this.stun <= 0) {
      vel.x = vel.x * kept + (vessel?.before.x ?? 0) * (1 - kept)
      vel.z = vel.z * kept + (vessel?.before.z ?? 0) * (1 - kept)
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
      this.floor ??= support(this.physics, pos, this.capsule, this.heelShape, HALF)
      const back = meet.landed(this.floor, fall)
      if (!this.on) return
      if (back > 0) {
        this.bounce.land(this.floor, fall, back)
        if (this.early > 0 || wish.jumpHeld) this.bounce.push(JUMP * this.spring)
      } else { this.bounce.clear(); if (fall > 3) this.stride.impact = clamp((fall - 2) / 6) }
    }
    if (!this.grounded && vel.y < -TOO_FAST) return meet.fell()
    const stood = this.underfoot
    if (stood?.spec.pivot) this.yaw += pivot(pos, HALF, stood, this.lying)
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
  /** Don't count an out-of-reach handle as a hit. A walker stepping
   * off furniture can take it as soon as the first foot lands. */
  private bump(t: Thing, into: number, meet: Encounters): number {
    if (this.t - (this.met.get(t) ?? -9) < 0.4) return 1
    const keep = meet.bump(t, into)
    if (keep !== null) this.met.set(t, this.t)
    return keep ?? 1
  }
  /** Something solid is where they are. */
  private pressed(): boolean {
    return this.physics.world.intersectionWithShape(this.pos, UPRIGHT, this.shape, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, this.capsule) !== null
  }
  private budge(): void {
    this.jammed = 0
    const to = this.find(P.copy(this.pos).clone())
    if (to) this.pos.copy(to).setY(to.y + HEIGHT)
  }

  /** Check where the feet would cross the door plane. Measuring towards
   * the knob would smash doors just for sprinting along a narrow hallway. */
  private crossing(door: Thing): number {
    const shape = door.spec.shapes[0]
    if (shape?.kind !== 'box' || door.stirred) return 0
    Q.copy(door.home.q).invert()
    const p = P.copy(this.pos).sub(door.home.p).applyQuaternion(Q)
    const v = V.copy(this.vel).applyQuaternion(Q)
    const into = -Math.sign(p.z) * v.z
    // Reach ahead while walking. On a charge, wait for the shoulder to land.
    if (into <= 0.15 || Math.abs(p.z) > (this.wish.run > 0.3 ? 0.48 : 0.94)) return 0
    return Math.abs(p.x - v.x * p.z / v.z) < shape.half[0] ? into : 0
  }

  /** Whatever is coming at them fast enough and is about to arrive. Passing by is not arriving. */
  private dodge(h: number, meet: Encounters, carrier?: Thing, hop?: Hop): void {
    const { coming, beside, physics, pos } = this
    coming.length = beside.length = 0
    this.leaving.clear()
    if (carrier) for (const c of carrier.colliders) this.leaving.add(c.handle)
    let door: Thing | undefined, approach = 0
    physics.world.intersectionsWithShape(pos, UPRIGHT, this.near, (c) => {
      const o = physics.ownerOf(c), t = o?.kind === 'thing' ? o.thing : null
      if (t === carrier) return true
      if (t?.spec.tally?.what === 'doors' && t.state === 'home') {
        const into = this.crossing(t)
        if (into > approach) { door = t; approach = into }
      }
      if (t && t.state !== 'gone' && !t.brittle && t !== this.floor && t.before.lengthSq() > 0.04) {
        // The controller treats a skimming kinematic body as a moving floor.
        // Drop contact only when the two people are already separating.
        if (t.cover === 'people' && t.spec.nature === 'moved' && t.state === 'home') {
          const p = t.body.translation(), x = p.x - pos.x, z = p.z - pos.z
          const away = x * t.before.x + z * t.before.z
          if (away > 0 && away > x * this.vel.x + z * this.vel.z) {
            this.leaving.add(c.handle)
            return true
          }
        }
        coming.push({ t, c })
      }
      return true
    }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE, this.capsule)
    // Reach over the sill. Only change colliders after Rapier has finished the query.
    if (door) {
      this.bump(door, approach, meet)
      if (!this.on) return
    }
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
      // A passenger travelling with the ferry can jump towards the
      // stern. Only a change in its speed can run them down.
      const approach = t.before.dot(V) - (t === hop?.deck ? hop.drift.dot(V) : 0)
      if (approach <= SHOVED || closing < 0.5) continue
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
    }, undefined, WALKABLE, this.capsule)
    for (const z of here) if (!inside.has(z)) {
      inside.add(z)
      meet.pass(z)
      if (!this.on) return
    }
    for (const z of inside) if (!here.has(z)) inside.delete(z)
    for (const t of touching) {
      if (t.brittle && !t.spec.solidGlass) this.bump(t, Math.hypot(this.vel.x, this.vel.z), meet)
      if (!this.on) return
    }
  }

  /** Put the body where the feet are. Once a frame, after physics. */
  draw(dt: number, foot: Footfall = () => {}, reach?: Reach, tuck = 0, pass?: Handover): void {
    if (!this.on) return
    const v = Math.hypot(this.vel.x, this.vel.z)
    const moving = this.stride.move(this, dt, {
      t: this.t, speed: v, airborne: !this.grounded && this.late <= 0, mat: this.bounce, boot: this.wish.boot,
      adjust: (this.grounded || this.late > 0 || this.vel.y < 0) && !this.lying && !this.wish.boot && (!reach || reach.brace || reach.sweep !== undefined) &&
        (this.onStairs || this.normal.y < .998 || this.underfoot?.spec.nature === 'fixed'),
    })
    if (this.rising >= 1) this.lying = null
    const recovery = this.lying ? getUp(moving, this.rising, this.soles?.sole) : null
    const { pose, hips, ankles } = recovery ?? moving
    this.ankles = ankles
    pose.waist = [pose.waist[0], pose.waist[1], pose.waist[2] - this.lean * clamp(v / RUN) * 0.42]
    pose.neck = [pose.neck[0], pose.neck[1] + this.lean * 0.36, pose.neck[2]]
    const shown = !recovery && !this.wish.boot && this.wish.pose && this.grounded && v < 0.6 ? flaunt(pose, POSES[this.wish.pose]) : pose
    P.copy(this.pos)
    P.y += hips - HEIGHT - this.bounce.sink
    const rise = this.lying && recovery ? { from: this.lying, k: recovery.roll, floor: P.y - hips, sole: this.soles?.sole, ankles } : undefined
    prepareReach(shown, P, this.yaw, tuck, reach, pass?.left)
    this.ragdoll.place(P, Q.setFromAxisAngle(UP, this.yaw), shown, rise, reach, pass)
    const { heel } = moving
    if (heel > this.heel) {
      this.heel = heel
      if (this.grounded && !recovery && v > .5) {
        const left = heel % 2 === 1
        const leg = this.ragdoll.limbs[left ? 'shinL' : 'shinR'].body
        foot(clamp(v / RUN), P.set(0, -.2, 0).applyQuaternion(leg.rotation() as THREE.Quaternion).add(leg.translation() as THREE.Vector3), left)
      }
    }
  }
}
