import * as THREE from 'three'
import { STRIKE, type Boot } from '../actor/gait.ts'
import { FOOT_DOWN } from '../actor/front-kick.ts'
import { atFoot, extend, raiseKnee, strike } from './kick.ts'
import { PULL } from '../world/peal.ts'
import { Reach } from '../actor/reach.ts'
import { clamp, wrap } from '../core/math.ts'
import { FEET, RAPIER, type Physics } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Fling, FlingWorld } from './fling.ts'

const CONTACT = .167, FINISH = .452
const up = new THREE.Vector3(0, 1, 0), flat = new THREE.Quaternion()
const ease = THREE.MathUtils.smoothstep
const cap = new THREE.Vector3(), sweep = new THREE.Vector3(), turn = new THREE.Quaternion()
const wrist = new THREE.Euler(0, 0, 0, 'YXZ')

export interface Contact {
  thing: Thing
  at: THREE.Vector3
  dir: THREE.Vector3
  /** Speed of a boot, including the run-up before planting. */
  kick?: number
}

/** One open-handed sweep. Aim at the closest part of each shape in the
 * forward arc, then check the line from the chest to that exact spot.
 * A window is a sensor but still stops a hand. Never mutate a body
 * inside a Rapier query. */
export function withinReach(physics: Physics, pos: THREE.Vector3, yaw: number, pitch: number): Contact | undefined {
  const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
  const chest = pos.clone().setY(pos.y + .35)
  const aim = chest.clone().addScaledVector(dir, .226)
  aim.y += clamp(.48 * (pitch + .14), -.34, .24)
  let best = Infinity
  const point = new THREE.Vector3(), to = new THREE.Vector3()
  physics.world.intersectionsWithShape(chest, flat, new RAPIER.Ball(.9), c => {
    if (physics.ownerOf(c)?.kind !== 'thing') return true
    const p = c.projectPoint(aim, false)?.point
    if (!p) return true
    to.set(p.x, p.y, p.z).sub(chest)
    const ahead = to.dot(dir), side = Math.abs(to.x * dir.z - to.z * dir.x)
    if (ahead < .06 || side > Math.min(.42, ahead * .58 + .09) || to.lengthSq() > .82 ** 2) return true
    const cost = to.length() + side * .76 + Math.abs(p.y - aim.y) * .47
    if (cost < best) {
      best = cost
      point.copy(to)
    }
    return true
  }, undefined, FEET)
  if (!isFinite(best)) return
  const ray = new RAPIER.Ray(chest, point)
  const hit = physics.world.castRay(ray, 1.015, true, undefined, FEET, undefined, undefined, c => physics.ownerOf(c)?.kind === 'thing')
  if (!hit) return
  const owner = physics.ownerOf(hit.collider)
  if (owner?.kind !== 'thing' || owner.thing.state === 'gone') return
  const thing = owner.thing, at = chest.addScaledVector(point, hit.timeOfImpact)
  if (thing.spec.mark === 'bell' && thing.state === 'home') {
    // The walking collider gives the cord a wider berth than the
    // brass loop. Bring the palm right up to the lower edge of the loop.
    const p = thing.home.p
    at.set(p.x + clamp(pos.x - p.x, -.11, .11), p.y - 1.31, p.z + PULL + Math.sign(pos.z - p.z - PULL) * .026)
    if (at.distanceToSquared(pos) > 1.02 ** 2) return
  }
  return { thing, at, dir }
}

/** Start on a button edge. Turn the feet first, then wind up, swat once
 * and recover, even if the button was released between physics ticks. */
export class Smack {
  private t = FINISH
  private yaw = 0
  private readonly hand = new Reach()
  private readonly end = new THREE.Vector3()
  private pressing?: (out: THREE.Vector3) => void
  private recoilAt = CONTACT
  private struck = false
  private overhand = false
  private running = 0
  boot?: Boot

  get reach(): Reach | undefined { return this.hand.weight ? this.hand : undefined }
  get busy(): boolean { return this.t < (this.boot?.kind === 'kick' ? FOOT_DOWN : FINISH) }
  get facing(): number | undefined { return this.t < (this.boot?.kind === 'kick' ? .37 : .27) ? this.yaw : undefined }

  start(heading: number, w?: FlingWorld): boolean {
    if (this.busy) return false
    this.t = 0
    this.yaw = Math.PI - heading
    this.pressing = undefined
    this.recoilAt = CONTACT
    this.struck = this.overhand = false
    this.boot = w && atFoot(w, this.yaw)
    this.running = w ? Math.hypot(w.walker.vel.x, w.walker.vel.z) : 0
    return true
  }

  kick(heading: number, w: FlingWorld): boolean {
    if (!w.walker.grounded || !this.start(heading, w)) return false
    this.boot ??= raiseKnee(w, this.yaw)
    return true
  }

  /** A rider and their aim turn together with the floor. */
  turn(a: number): void {
    if (!this.busy || !a) return
    this.yaw += a
    if (this.t >= CONTACT) this.end.applyAxisAngle(up, a)
  }

  stop(): void {
    this.t = FINISH
    this.pressing = undefined
    this.recoilAt = CONTACT
    this.boot = undefined
    this.hand.weight = 0
  }

  step(dt: number, w: FlingWorld, hit: (target: Contact) => void): void {
    if (!this.busy) return this.stop()
    const { walker: me, rig, sound } = w
    if (this.t === 0 && Math.abs(wrap(me.yaw - this.yaw)) > .88) return
    const prev = this.t, t = this.t += dt, h = this.hand
    const swish = this.boot?.kind === 'kick' ? .138 : .083
    if (prev < swish && t >= swish) sound.play('swish', { at: me.pos })
    if (this.boot) {
      if (!me.grounded) return this.stop()
      if (this.boot.kind === 'kick') return extend(w, this.boot, t, this.running, hit)
      if (prev < STRIKE) {
        const near = atFoot(w, this.yaw)
        if (near) {
          this.boot.ahead = near.ahead
          this.boot.height = near.height
          this.boot.side = near.side
          if (t >= STRIKE) strike(w, this.yaw, this.running)
        }
      }
      this.boot.time = t
      return
    }
    const yaw = me.yaw
    turn.setFromAxisAngle(up, yaw)
    if (prev < CONTACT) {
      this.end.set(.04, .34 + clamp(.36 * (rig.pitch + .13), -.29, .19), .742).applyQuaternion(turn)
      if (t > .09) {
        const contact = withinReach(w.physics, me.pos, yaw, rig.pitch)
        this.pressing = contact?.thing.state === 'home' ? contact.thing.spec.plunger?.(contact.thing, contact.at) : undefined
        this.overhand = !!contact && me.underfoot === contact.thing && !!contact.thing.spec.overhand?.(me.pos, contact.at)
        if (contact) {
          this.end.copy(contact.at).sub(me.pos).addScaledVector(contact.dir, -.012)
          if (t >= CONTACT) {
            this.struck = true
            hit(contact)
          }
        }
      }
    }
    // Stay with a moving cap for the downstroke. Keep the original
    // hit for physics and scoring, including glancing blows at full reach.
    if (this.pressing && t <= CONTACT + .069) {
      this.pressing(cap)
      cap.sub(me.pos)
      if (cap.distanceToSquared(this.end) < .27 ** 2 && Math.hypot(cap.x, cap.y - .35, cap.z) <= .82) {
        this.end.copy(cap).addScaledVector(sweep.set(0, 0, 1).applyQuaternion(turn), -.012)
      } else this.pressing = undefined
    }
    // Losing reach part way through a press must not skip ahead in the rebound.
    if (prev < CONTACT && t >= CONTACT && this.pressing) this.recoilAt += .054
    const swing = ease(t, .084, CONTACT), recoil = ease(t, this.recoilAt, .314)
    h.other = undefined
    h.weight = ease(t, 0, .105) * (1 - ease(t, .24, FINISH))
    h.align = ease(h.weight, .03, .88)
    h.curl = .13 * (1 - swing) + .09 * recoil
    h.sweep = -.42 + 1.42 * ease(t, .052, CONTACT) - .52 * recoil
    h.at.set(.746, .435, .108).applyQuaternion(turn).lerp(this.end, swing)
    // In free air the palm follows through. On a hard surface it rebounds.
    sweep.set(this.struck ? .195 : -.262, -.155, this.struck ? -.149 : -.24).applyQuaternion(turn)
    h.at.addScaledVector(sweep, recoil).add(me.pos)
    const flat = this.overhand ? ease(t, .091, .132) : 0
    h.at.y += flat * (.232 * (1 - ease(t, .11, CONTACT)) + .271 * recoil)
    const dip = ease(me.pos.y + .28 - h.at.y, .05, .29)
    h.frame.setFromEuler(wrist.set(Math.PI / 2 - Math.max(dip, flat) * 1.55, yaw + Math.PI + .84 - .84 * swing - .38 * recoil, 0))
    h.at.addScaledVector(up, dip * .053).addScaledVector(sweep.set(0, 0, 1).applyQuaternion(turn), -dip * .055)
    h.trail = .4 * (1 - swing)
  }
}

/** A knock on a door stays a knock. A light object tips at the contact
 * point and can carry the claim on to the next thing it hits. */
export function smack(f: Fling, w: FlingWorld, { thing: t, at, dir, kick }: Contact): void {
  const { spec } = t
  const speed = kick ?? 6.1 + clamp(w.walker.vel.dot(dir) * .32, 0, 2.7)
  const v = dir.clone().multiplyScalar(speed)
  w.rig.kick(kick ? .34 : .23)
  if (t.brittle) {
    f.blame.on(t, true)
    f.shatter(t, v)
    f.write(f.claim.knockOn(t, speed, t.name), at, speed)
    return
  }
  const door = spec.tally?.what === 'doors'
  const loose = t.state === 'loose' || spec.nature === 'loose'
  const light = !door && (spec.nature === 'bolted' || spec.nature === 'moved') && (spec.grip ?? 40) < speed * 5.4
  const bell = spec.mark === 'bell'
  w.sound.play(kick ? 'kick' : door ? 'door' : spec.spring ? 'boing' : loose || light || bell ? 'slap' : 'thud', { at, k: Math.min(1, speed * .101) })
  w.particles.burst('star', at, { n: 4, speed: 1.6, size: .046, life: .21, color: [0xffdf67, 0xfff3d4] })
  spec.onSmack?.(t, { at, v, speed, by: null })
  if (!loose && !light && !bell) return
  f.blame.on(t, true)
  if (bell) spec.onStrike?.(t, { at, v, speed, by: null })
  if (light && !loose) t.loosen()
  if (t.body.isDynamic()) {
    const impulse = Math.min(kick ? 8.6 : 5.4, .69 * t.mass) * speed * (spec.handImpulse ?? 1)
    const p = t.body.worldCom()
    // Limit torque on small, hollow props like cups and signs.
    const arm = at.clone().lerp(new THREE.Vector3(p.x, p.y, p.z), kick ? .18 : .47)
    t.body.applyImpulseAtPoint(dir.clone().setY(kick ? .43 : .26).multiplyScalar(impulse), arm, true)
  }
  if (t.knocked) return
  f.first(t, speed)
  if (t.knocked) f.write(f.claim.knockOn(t, speed, t.name), at, speed)
}
