import * as THREE from 'three'
import { STUNTS } from '../actor/pose.ts'
import type { Controls } from '../core/input.ts'
import { clamp, steer } from '../core/math.ts'
import type { Zone } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Part } from '../rules/claim.ts'
import type { Gear } from '../rules/gear.ts'
import { stageOf, type Wear } from '../rules/wear.ts'
import type { FlingWorld } from './fling.ts'
import type { Encounters, Walker } from './walker.ts'

/** Metres per second it takes to go through a door, to knock furniture about, to upset anything that is bolted down, and to notice a wall. */
const DOOR = 1.1, CLUTTER = 4, BOLTS = 6, WALL = 7
/** A push from standing still gets a door open as well. */
const SHOVE = 4.5
const THROW = { on: 9.5, up: 5.2 }
const V = new THREE.Vector3()

/** What the fling does about it. */
export interface Consequences {
  /** Billed like any other crash. Returns the share of its speed the body keeps. */
  crash(part: Part, t: Thing, speed: number, v: THREE.Vector3): number
  /** Off their feet and on their way, at `v`. */
  topple(v: THREE.Vector3, bruised: boolean): void
  /** Something has been shoved out of the way. */
  push(t: Thing): void
}

/** The part between getting off the sling and being hit by a tram. */
export class OnFoot implements Encounters {
  private readonly w: FlingWorld
  private readonly gear: Gear
  private readonly then: Consequences
  private readonly me: Walker
  /** Seconds they go on looking sorry for themselves. */
  private sore = 0

  constructor(w: FlingWorld, gear: Gear, wear: Wear, then: Consequences) {
    this.w = w
    this.gear = gear
    this.then = then
    this.me = w.walker
    this.me.spring = gear.spring
    this.me.glide = clamp(gear.glide, -0.3, 0.8)
    this.me.grip = w.ragdoll.grip
    this.favour(wear)
  }
  /** Legs that have had a day of it. */
  favour(wear: Wear): void {
    const bad = (...p: Part[]): number => Math.max(...p.map((x) => stageOf(wear[x]))) / 3
    this.me.limp = [bad('thighL', 'shinL'), bad('thighR', 'shinR')]
  }

  control(c: Controls, heading: number, dt: number): void {
    const stunt = STUNTS[c.stunt]
    // a thumb that is all the way out means it
    const run = c.grab || (c.device === 'touch' && Math.hypot(c.x, c.y) > 0.94)
    this.me.want({ ...steer(c.x, c.y, heading), run, jump: c.flop, pose: stunt?.pose ?? null })
    this.sore -= dt
    this.w.doll.head.mood = this.sore > 0 ? 'hurt' : stunt ? 'smug' : !this.me.grounded && this.me.vel.y < -6 ? 'scream' : 'calm'
    if (c.tantrum) this.dive()
  }
  /** Nobody is going to throw them, so they do it themselves. */
  private dive(): void {
    const { yaw, vel } = this.me, k = THROW.on * this.gear.boost
    this.w.sound.play('flop')
    this.w.sound.scream(1)
    this.then.topple(V.set(Math.sin(yaw) * k + vel.x * 0.35, Math.max(0, vel.y) + THROW.up * this.gear.spring, Math.cos(yaw) * k + vel.z * 0.35).clone(), false)
  }

  bump(t: Thing, into: number): number {
    const { nature, tally, spring } = t.spec, door = tally?.what === 'doors'
    if (t.state === 'gone') return 1
    if (t.brittle) return this.hit(t, Math.max(into, 3), 0.85)
    if (nature === 'fixed') return into > WALL && !spring ? this.splat(t, into) : 1
    if (t.state === 'loose' || nature === 'loose') {
      if (into > CLUTTER && !t.knocked) return this.hit(t, into, 0.9)
      // out of the way with it, without anybody being hurt
      if (into > 0.2) this.then.push(t)
      return 1
    }
    if (door) return into > DOOR ? this.hit(t, Math.max(into, SHOVE), 0.8) : 1
    return into > BOLTS ? this.hit(t, into, 0.55) : 1
  }
  private hit(t: Thing, speed: number, keep: number): number {
    const { me } = this, y = (t.body.translation() as THREE.Vector3).y - me.pos.y
    // low things get the shins, high things the head, and doors the shoulder
    const part: Part = t.brittle || t.spec.tally ? (Math.random() < 0.5 ? 'armL' : 'armR') : y < -0.45 ? (Math.random() < 0.5 ? 'shinL' : 'shinR') : y > 0.9 ? 'head' : 'chest'
    if (speed > 6 && !t.brittle) this.sore = 0.4
    this.then.crash(part, t, speed, V.copy(me.vel).clone())
    return keep
  }
  /** Straight into a wall, at a run. Sometimes it is the wall that gives way. */
  private splat(t: Thing, into: number): number {
    const { me } = this, v = me.vel.clone(), keep = this.then.crash('head', t, into, v)
    if (keep > 0 || !me.on) return Math.max(keep, 0.5)
    this.sore = 0.9
    me.recoil(V.set(-v.x * 0.35, 2.6, -v.z * 0.35), 0.45)
    return 1
  }

  struck(t: Thing, closing: number): void {
    const { me } = this, push = t.before.clone().multiplyScalar(clamp(t.mass / (t.mass + 40), 0.3, 0.95))
    push.y += 2.5 + Math.min(5, closing * 0.35)
    this.then.crash('chest', t, closing, me.vel.clone().sub(t.before))
    if (me.on) this.then.topple(push, true)
  }
  pass(zone: Zone): void {
    zone.onEnter()
  }
  fell(): void {
    this.then.topple(this.me.vel.clone(), false)
  }
  landed(on: Thing | null, fall: number): number {
    const { sound, particles } = this.w, { pos } = this.me
    if (on?.spec.spring && fall > 2.5) {
      on.spec.onStrike?.(on, { at: pos.clone(), v: new THREE.Vector3(0, -fall, 0), speed: fall, by: null })
      return clamp(fall * on.spec.spring * 1.12, 7.5, 15)
    }
    if (fall < 3) return 0
    sound.play('step', { k: clamp(fall / 9, 0.4, 1), at: pos })
    if (fall > 6) particles.burst('puff', V.copy(pos).setY(pos.y - 0.8).clone(), { n: 5, speed: 2, size: 0.13, life: 0.45, color: 0xf5e6cf })
    return 0
  }
  jumped(): void {
    this.w.sound.play('hop', { at: this.me.pos })
  }
  foot = (hard: number): void => this.w.sound.play('step', { k: 0.18 + hard * 0.3, at: this.me.pos })
}
