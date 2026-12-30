import { MathUtils, Quaternion, Vector3 } from 'three'
import { Lifting } from '../actor/lifting.ts'
import type { Controls } from '../core/input.ts'
import { clamp, wrap } from '../core/math.ts'
import type { Actor } from '../life/actor.ts'
import { CarrySpace } from '../life/carry-space.ts'
import type { Thing } from '../physics/thing.ts'
import type { FlingWorld } from './fling.ts'
import type { Wish } from './stride.ts'

type Phase = 'approach' | 'reach' | 'strain' | 'lift' | 'carry' | 'throw' | 'lower' | 'release' | 'done'
type Move = { x: number; y: number; z: number }
const ease = MathUtils.smoothstep, up = new Vector3(0, 1, 0), rotation = new Quaternion()
const test = new Vector3(), proposed = new Vector3()
const HOLD = .428, REACH = .248, SEND = .246, RELEASE = .213

/** One attempt, from the first step towards a neighbour to the last
 * empty-handed part of the follow-through. Time is in physics seconds. */
export class CarryPerson {
  private readonly w: FlingWorld
  private readonly a: Actor
  private readonly arms = new Lifting()
  private readonly space: CarrySpace
  private readonly thrown: (t: Thing, speed: number) => void
  private readonly load: number
  private readonly from = new Vector3()
  private readonly to = new Vector3()
  private phase: Phase = 'approach'
  private next?: 'throw' | 'lower'
  private yaw: number
  private time = 0
  private off = 0
  private age = 0
  private startYaw = 0
  private initial = 0
  /** Show the waist grip, trail a walking pair and leave manual aim
   * alone until the player commits to a throw or a set-down. */
  side: number | undefined = -1.21

  constructor(w: FlingWorld, a: Actor, thrown: (t: Thing, speed: number) => void) {
    this.w = w
    this.a = a
    this.space = new CarrySpace(w.physics, a)
    this.thrown = thrown
    this.yaw = w.walker.yaw
    // The crowd shares a collision mass. Use the visible build to
    // distinguish a light passenger from somebody we can't budge.
    const { tall, wide, belly } = a.who.look
    this.load = tall * wide ** 1.5 * (1 + .25 * belly)
    a.held = 'reach'
    a.reply = undefined
  }

  get busy(): boolean { return this.phase !== 'done' }
  get ready(): boolean { return this.phase === 'carry' || this.phase === 'lift' }
  get reach() { return this.arms.left.weight ? this.arms.left : undefined }
  get slot() { return this.reach && this.w.doll.carrying ? this.arms.slot : undefined }

  /** A quick second press during the lift counts, but a held key
   * never changes a set-down to a throw halfway through. */
  control(c: Pick<Controls, 'smack' | 'lift'> & { lookX?: number; lookY?: number }): void {
    if (c.lookX || c.lookY) this.side = undefined
    if (this.ready || this.phase === 'reach' || this.phase === 'approach') {
      this.next ??= c.lift ? 'lower' : c.smack ? 'throw' : undefined
    }
  }

  wish(walk: Wish): Wish {
    const { walker, rig } = this.w
    let x = 0, z = 0, facing = this.yaw
    if (this.phase === 'approach' || this.phase === 'reach') {
      const dx = this.a.at.x - walker.pos.x, dz = this.a.at.z - walker.pos.z
      facing = Math.atan2(dx, dz)
      const speed = clamp((Math.hypot(dx, dz) - .679) * 4, 0, .78)
      x = Math.sin(facing) * speed
      z = Math.cos(facing) * speed
    } else if (this.phase === 'carry' || this.phase === 'throw') {
      if (this.phase === 'carry' && this.side !== undefined && (walk.x || walk.z)) this.side = -.71
      const stride = (.89 - .235 * this.load) * (this.phase === 'throw' ? .86 : 1) / Math.max(1, Math.hypot(walk.x, walk.z))
      x = walk.x * stride
      z = walk.z * stride
      facing = Math.PI - rig.heading
    }
    return { x, z, facing, run: 0, pose: null, jump: false, squat: this.arms.squat }
  }

  /** A clear path for the player's feet isn't necessarily clear at
   * arm's length. Let them back out or turn away from a tight corner. */
  limit(move: Move): void {
    if (this.phase !== 'carry' && this.phase !== 'throw') return
    const me = this.w.walker
    proposed.copy(me.pos).add(move)
    if (this.space.canMove(proposed, me.yaw, test, HOLD)) return
    if (this.space.canMove(proposed, this.yaw, test, HOLD)) {
      me.yaw = this.yaw
      return
    }
    move.x = move.z = me.vel.x = me.vel.z = 0
    if (!this.space.canMove(me.pos, me.yaw, test, HOLD)) me.yaw = this.yaw
  }

  private change(phase: Phase): void {
    this.phase = phase
    this.time = 0
  }

  step(h: number): void {
    const { a, w } = this, { walker: me, sound } = w
    this.age += h
    this.time += h
    const t = this.time
    if (this.phase === 'release') {
      this.arms.letGo(this.initial * (1 - ease(t, 0, RELEASE)))
      if (t >= RELEASE) this.change('done')
      return
    }
    this.off = me.grounded ? 0 : this.off + h
    if (!me.on || this.off > .15 || me.vel.y > 2 || !a.held || a.thing.state === 'loose') return this.stop()
    if (a.held === 'reach') {
      const dx = a.at.x - me.pos.x, dz = a.at.z - me.pos.z, range = Math.hypot(dx, dz)
      if (range > 1.65 || !this.space.reachable(me.pos)) return this.stop()
      this.yaw = me.yaw
      if (this.phase === 'approach') {
        if (range <= .744 && Math.abs(wrap(Math.atan2(dx, dz) - me.yaw)) < .22) this.change('reach')
        else if (t > .64) this.stop()
        return
      }
      if (this.phase === 'strain') {
        const shake = Math.sin(t * 47)
        this.arms.hold(a, me.yaw, 1, .86 + .067 * shake, shake)
        if (t >= .47) this.release()
        return
      }
      this.arms.hold(a, me.yaw, ease(t, 0, REACH), .86, 0)
      if (t < REACH) return
      if (!me.grounded || range > .752) return this.release()
      if (this.load > 1.26) {
        sound.play('denied', { at: me.pos, k: .68 })
        w.say('Too heavy!')
        return this.change('strain')
      }
      if (!this.space.height(me.pos, me.yaw, this.to, HOLD)) {
        w.say('No room!')
        return this.release()
      }
      this.from.copy(a.at)
      this.startYaw = a.yaw
      w.town.life.lift(a)
      sound.play('hop', { at: me.pos, k: .63 })
      this.change('lift')
      return
    }
    if (this.phase === 'lift') {
      const k = ease(t, 0, .254 + .106 * this.load)
      test.copy(this.from).lerp(this.to, k)
      if (!this.space.clear(test, this.space.whileHeld) || !this.space.reachable(me.pos, test, this.space.whileHeld)) return this.stop()
      a.at.copy(test)
      a.yaw = this.startYaw + wrap(this.yaw + Math.PI - this.startYaw) * k
      this.pose(.86 - .78 * k)
      if (k >= 1) this.change('carry')
      return
    }
    if (this.phase === 'lower') {
      const k = ease(t, 0, .33)
      test.copy(this.from).lerp(this.to, k)
      if (!this.space.clear(test) || !this.space.reachable(me.pos, test) || !me.grounded) return this.cancelLower()
      a.at.copy(test)
      if (k > .36) a.held = 'landing'
      this.pose(.08 + .76 * k)
      if (k >= 1) {
        const floor = this.space.floor(me.pos, test)
        if (!floor || test.distanceTo(a.at) > .03) return this.cancelLower()
        a.release()
        w.town.life.putDown(a, floor)
        sound.play('step', { at: a.at, k: .68 })
        this.release()
      }
      return
    }

    const heave = this.phase === 'throw'
    const shove = heave ? ease(t, .092, SEND) : 0
    const bend = heave ? .56 * Math.sin(Math.PI * ease(t, 0, .22)) : 0
    const bob = .013 * Math.sin(this.age * 6.2) + .009 * Math.sin(this.age * 13)
    // A passer-by can brush the grip without knocking either person
    // down. Still keep both bodies out of their path when moving.
    if (!this.space.height(me.pos, me.yaw, this.to, HOLD + bob - bend * .22 + shove * .093, this.space.whileHeld)) return this.stop()
    this.yaw = me.yaw
    a.at.copy(this.to)
    if (shove) {
      test.set(0, 0, .126 * shove).applyAxisAngle(up, this.yaw).add(a.at)
      if (this.space.clear(test) && this.space.reachable(me.pos, test)) a.at.copy(test)
    }
    a.yaw = this.yaw + Math.PI
    this.pose(.084 + bend, shove)
    if (heave) {
      if (t >= SEND) this.launch(true)
    } else if (this.next === 'throw') {
      this.next = undefined
      sound.play('swish', { at: me.pos })
      this.side = -.97
      this.change('throw')
    } else if (this.next === 'lower') {
      this.next = undefined
      if (!me.grounded || !this.space.floor(me.pos, this.to)) return w.say('No room!')
      this.from.copy(a.at)
      this.side = -1.21
      this.change('lower')
    }
  }

  private cancelLower(): void {
    this.a.held = 'lifted'
    this.w.say('No room!')
    this.change('carry')
  }

  private pose(bend: number, shove = 0): void {
    const { a } = this
    a.thing.carried(a.at, rotation.setFromAxisAngle(up, a.yaw))
    this.arms.hold(a, this.yaw, 1, bend, 0, shove)
  }

  private release(): void {
    if (this.a.held === 'reach') this.a.release()
    this.initial = this.arms.left.weight
    this.change('release')
  }

  private launch(intentional: boolean): void {
    const { a, w, yaw } = this, { walker: me } = w, t = a.thing
    a.release(true)
    w.town.life.dropped(a)
    const v = me.vel.clone().multiplyScalar(.82)
    v.y = Math.max(0, v.y)
    v.add(me.carrier?.before ?? me.underfoot?.before ?? new Vector3())
    const spin = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
    if (intentional) {
      const angle = clamp(.565 + w.rig.pitch * .76, .05, 1.03), speed = 10.7 / Math.sqrt(this.load)
      v.addScaledVector(test.set(Math.sin(yaw) * Math.cos(angle), Math.sin(angle), Math.cos(yaw) * Math.cos(angle)), speed)
      spin.multiplyScalar(5.4 / this.load).y = 1.68
    }
    t.body.setLinvel(v, true)
    t.body.setAngvel(spin, true)
    if (intentional) {
      this.thrown(t, v.length())
      w.rig.kick(.27)
      this.release()
    }
  }

  /** Being knocked down spills the passenger from the last actual grip.
   * A blow before takeoff belongs to whatever landed it. */
  stop(): void {
    if (!this.busy) return
    if (this.a.held === 'reach') this.a.release()
    else if (this.a.held) this.launch(false)
    this.arms.letGo(0)
    this.change('done')
  }
}
