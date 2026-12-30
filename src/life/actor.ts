import * as THREE from 'three'
import { wrap, type Rng } from '../core/math.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import { ORDINARY, RESIDENTS } from '../physics/physics.ts'
import { ON_FOOT, perform, type Act } from './acts.ts'
import { answering, type Reply } from './greeting.ts'
import { type Floor, plantFeet, running, strideLength } from './stride.ts'
import type { Prop } from './body.ts'
import type { Crowd, Figure, Limbs } from './crowd.ts'
import type { Character } from './looks.ts'
import { somebody } from './looks.ts'

const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0), BACK = new THREE.Quaternion(), Q = new THREE.Quaternion(), Y = new THREE.Vector3()
/** From the middle of somebody to the floor. */
export const FEET = 0.85
/** Metres. */
const FAR = 34

/** Somebody with a body, a coat and something to do. Whoever directs them says where they are and what they are up to; the walking takes care of itself. */
export class Actor {
  readonly fig: Figure
  readonly thing: Thing
  readonly at = new THREE.Vector3()
  who: Character
  act: Act = 'stand'
  /** Shared by the body and the two independent shoe placements. */
  floor?: Floor
  yaw = 0
  private pitch = 0
  private blink = 0
  /** Where the head is turned, on top of whatever they are doing. */
  readonly eyes = { turn: 0, nod: 0 }
  /** A visitor is close enough to bump noses. Pull back inside the shoulders. */
  brace = 0
  /** Hit by something, at this many metres a second. */
  onHit: ((speed: number) => void) | null = null
  /** A hand pose timed to a moving prop, applied after the usual action. */
  gesture?: (pose: Limbs) => void
  reply?: Reply
  /** Reserved during the reach, then carried clear of the pavement. */
  held?: 'reach' | 'lifted' | 'landing'
  /** Seconds since they were knocked over. */
  down = 0
  private t = 0
  private run = 0
  private stepping = false
  private pace = 0
  private readonly eye: THREE.Vector3
  /** Distant figures can skip a few pictures, but never a physics step. */
  private owed = 0
  private frames = Math.floor(Math.random() * 4)
  private readonly indoors: boolean
  /** Where the body was last put. */
  private readonly was = { x: NaN, y: 0, z: 0, yaw: 0, pitch: 0 }

  constructor(site: Site, crowd: Crowd, o: { indoors: boolean; name?: string; value?: number; grip?: number; mass?: number; seated?: boolean; rng?: Rng }) {
    this.indoors = o.indoors
    this.eye = site.eye
    this.who = somebody(o.rng ?? site.rng)
    this.fig = crowd.add(this.who.look)
    const shapes: Shape[] = [{ kind: 'post', r: .27, h: o.seated ? .708 : 1.1, at: [0, o.seated ? -.084 : -.28, 0] },
      { kind: 'ball', r: .27, at: [0, .56, 0] }]
    // The shins of a permanent sitter fit between seat and table.
    // When tipped off, they still meet the ground at full height.
    if (o.seated) shapes.push({ kind: 'box', at: [0, -.634, .258], half: [.116, .196, .07], massless: true })
    this.thing = site.add({
      name: o.name ?? 'Innocent bystander', cover: 'people', value: o.value ?? 520, nature: o.indoors ? 'bolted' : 'moved', offstage: true, grip: o.grip ?? 12, at: [0, -30, 0], mass: o.mass ?? 24, bounce: 0.35,
      shapes, debris: { bit: 'star', color: [0xf2c23a, 0xf0e2c0], n: 6 },
      ...(o.indoors ? { indoors: true, groups: RESIDENTS } : {}),
      skin: { place: (p, q) => { this.fig.p.copy(p); this.fig.q.copy(q) }, show: (on) => { this.fig.shown = on } },
      onKnock: (t, speed) => {
        this.reply = undefined
        site.sound.play('yelp', { at: t.body.translation() })
        this.onHit?.(speed)
      },
    })
  }

  /** On stage and on their own feet. */
  get up(): boolean {
    return !this.held && this.thing.state === 'home'
  }
  get shown(): boolean {
    return !!this.held || this.thing.state !== 'gone'
  }

  /** Enter. */
  cast(who: Character, at: THREE.Vector3, yaw: number, name: string): this {
    this.who = who
    this.fig.look = who.look
    this.fig.prop = who.prop
    this.fig.shade = 1
    this.fig.glow = 0
    this.fig.seated = false
    this.thing.name = name
    this.at.copy(at)
    this.yaw = yaw
    this.pitch = this.fig.blink = this.fig.plant = 0
    this.blink = 0.3 + (this.thing.id * 1.372) % 4
    this.down = 0
    this.act = 'stand'
    this.run = this.pace = 0
    this.stepping = false
    this.fig.face.react('stand', 0, 2)
    this.t = Math.random() * 9
    this.eyes.turn = this.eyes.nod = this.brace = 0
    this.onHit = null
    this.gesture = undefined
    this.reply = undefined
    this.held = undefined
    this.appear()
    return this
  }

  private appear(): void {
    if (this.indoors && this.thing.colliders[0]?.collisionGroups() !== RESIDENTS) {
      for (const c of this.thing.colliders) c.setCollisionGroups(RESIDENTS)
    }
    this.thing.appear(this.at)
    this.was.x = NaN
    this.place()
  }
  leave(): void {
    if (this.shown) this.thing.remove()
    this.onHit = null
    this.reply = undefined
    this.held = undefined
  }
  hold(prop: Prop): void {
    this.fig.prop = prop
  }

  do(act: Act, from = Math.random() * 9): void {
    if (act === this.act) return
    // A startled walker breaks into a run on the same foot.
    if (!ON_FOOT.has(this.act)) this.run = running(act)
    this.t = ON_FOOT.has(act) ? ON_FOOT.has(this.act) ? this.t : 0 : from
    this.act = act
  }
  /** Go `d` metres along the way they are facing. */
  stride(d: number): void {
    this.at.x += Math.sin(this.yaw) * d
    this.at.z += Math.cos(this.yaw) * d
    this.paces(d)
  }
  /** The legs have covered `d` metres. */
  paces(d: number): void {
    this.stepping = Math.abs(d) > .0001
    this.t += d * 2 * Math.PI / strideLength(this.act, this.who.gait, this.who.look, this.run)
  }
  turn(to: number, rate: number, dt: number): void {
    const off = wrap(to - this.yaw)
    this.yaw += off * (1 - Math.exp(-rate * dt))
  }

  /** A third of a second from vertical to horizontal, in either direction. */
  recline(lying: boolean, dt: number): void {
    this.pitch = lying ? Math.max(-Math.PI / 2, this.pitch - dt * 4.8) : Math.min(0, this.pitch + dt * 4.8)
  }

  /** Put the body where they are. Not for anybody who has been knocked over. */
  place(h = 0): void {
    if (!this.up) return
    // telling a body to stay where it is costs as much as moving it, and most people are standing about
    const { at, was } = this
    if (was.x === at.x && was.y === at.y && was.z === at.z && was.yaw === this.yaw && was.pitch === this.pitch) return
    Q.setFromAxisAngle(UP, this.yaw)
    if (this.pitch) Q.multiply(BACK.setFromAxisAngle(SIDE, this.pitch))
    const { body } = this.thing
    if (this.indoors || !h) {
      body.setTranslation(this.at, false)
      body.setRotation(Q, false)
    } else {
      // Rapier derives velocity from the next position. Saving four
      // strides for one step can launch a car hit by a distant jogger.
      body.setNextKinematicTranslation(this.at)
      body.setNextKinematicRotation(Q)
    }
    was.x = at.x
    was.y = at.y
    was.z = at.z
    was.yaw = this.yaw
    was.pitch = this.pitch
    this.fig.p.copy(at)
    this.fig.q.copy(Q)
  }

  /** Too far away for anybody to tell how smoothly they walk. */
  private get far(): boolean {
    return this.at.distanceToSquared(this.eye) > FAR ** 2
  }

  /** Off the floor again, if there is a floor. */
  rise(): void {
    this.at.copy(this.thing.body.translation() as THREE.Vector3)
    this.thing.stand(this.at)
    this.was.x = NaN
    this.down = 0
  }

  /** A pedestrian resumes walking, a tenant goes back to being fixed. */
  standAt(at: THREE.Vector3): void {
    this.at.copy(at)
    this.down = this.pitch = 0
    this.do('scratch')
    this.appear()
  }

  /** The skin keeps drawing while the moving arms replace the body.
   * Invalidate the last foot placement even for a lift straight up. */
  lift(): void {
    this.held = 'lifted'
    this.was.x = NaN
    this.thing.ride()
  }

  release(falling = false): void {
    if (this.held === 'lifted' || this.held === 'landing') {
      this.thing.appear(this.at)
      this.down = 0
      this.do('scratch')
    }
    this.held = undefined
    this.place()
    if (falling) {
      // Residents can sit on a chair. Once airborne they should hit it.
      if (this.indoors) for (const c of this.thing.colliders) c.setCollisionGroups(ORDINARY)
      this.thing.loosen()
    }
  }

  animate(dt: number): void {
    const { thing, fig, who } = this
    this.owed += dt
    if (!this.indoors && ++this.frames % 3 && this.far) return
    dt = this.owed
    this.owed = 0
    this.blink -= dt
    if (this.blink < -0.09) this.blink = 2.6 + (thing.id * 0.391 + this.t * 0.25) % 3
    const asleep = thing.state === 'home' && this.act === 'sleep'
    fig.blink = asleep ? Math.min(1, fig.blink + 4 * dt) : Math.max(0, fig.blink - 12 * dt, 1 - Math.abs(this.blink) * 11)
    if (this.held && thing.state !== 'loose') {
      this.t += dt
      fig.plant = Math.max(0, fig.plant - dt * 12)
      fig.face.react('fall', this.t, dt)
      perform(fig.limbs, this.held === 'lifted' ? 'dangle' : 'gawp', this.t, who.gait, fig.prop, 15, dt)
      return
    }
    if (thing.state === 'loose') {
      this.reply = undefined
      fig.seated = false
      fig.plant = Math.max(0, fig.plant - dt * 8)
      this.down += dt
      const fast = thing.moving && Y.copy(thing.body.linvel() as THREE.Vector3).lengthSq() > 7, upright = Y.copy(UP).applyQuaternion(fig.q).y > 0.8
      this.t += dt
      const act = fast ? 'fall' : upright ? 'scratch' : 'flat'
      fig.face.react(act, this.t, dt)
      perform(fig.limbs, act, this.t, who.gait, 'none', fast ? 14 : 6, dt)
      return
    }
    const moving = ON_FOOT.has(this.act)
    if (!moving) this.t += dt
    const reply = this.reply = answering(this, dt)
    fig.face.react(reply ? 'wave' : this.act, reply?.age ?? this.t, dt)
    perform(fig.limbs, this.act, this.t, who.gait, fig.prop, moving ? 16 : 9, dt, this.eyes, fig.seated, this.brace, reply)
    this.gesture?.(fig.limbs)
    fig.plant = moving ? Math.min(1, fig.plant + dt * 7) : Math.max(0, fig.plant - dt * 7)
    if (moving && dt > 0) {
      this.run = running(this.act) ? Math.min(1, this.run + dt * 5) : Math.max(0, this.run - dt * 5)
      // Keep their hands on whatever they are carrying if they have to
      // wait, but bring both feet back down.
      this.pace = this.stepping ? Math.min(1, this.pace + dt * 8) : Math.max(0, this.pace - dt * 7)
      const street = !this.indoors && !this.far && this.at.y > .72 && this.at.y < 1.15
      plantFeet(fig, this.act, who.gait, this.t, this.run, this.pace, street ? this.yaw : undefined, this.floor)
    } else if (!moving) this.pace = 0
  }
}
