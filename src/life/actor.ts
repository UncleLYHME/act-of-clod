import * as THREE from 'three'
import type { Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import { RESIDENTS } from '../physics/physics.ts'
import { ON_FOOT, perform, turnover, type Act } from './acts.ts'
import type { Prop } from './body.ts'
import type { Crowd, Figure } from './crowd.ts'
import type { Character } from './looks.ts'
import { somebody } from './looks.ts'

const UP = new THREE.Vector3(0, 1, 0), BACK = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), Q = new THREE.Quaternion(), Y = new THREE.Vector3()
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
  yaw = 0
  lying = false
  /** Where the head is turned, on top of whatever they are doing. */
  readonly eyes = { turn: 0, nod: 0 }
  /** Hit by something, at this many metres a second. */
  onHit: ((speed: number) => void) | null = null
  /** Seconds since they were knocked over. */
  down = 0
  private t = 0
  private readonly eye: THREE.Vector3
  /** Physics steps or frames they have sat out, and the seconds that go with the frames. */
  private missed = Math.floor(Math.random() * 4)
  private owed = 0
  private frames = this.missed
  private readonly indoors: boolean
  /** Where the body was last put. */
  private readonly was = { x: NaN, y: 0, z: 0, yaw: 0, lying: false }

  constructor(site: Site, crowd: Crowd, o: { indoors: boolean; name?: string; value?: number; grip?: number; mass?: number }) {
    this.indoors = o.indoors
    this.eye = site.eye
    this.who = somebody(site.rng)
    this.fig = crowd.add(this.who.look)
    this.thing = site.add({
      name: o.name ?? 'Innocent bystander', cover: 'people', value: o.value ?? 520, nature: o.indoors ? 'bolted' : 'moved', offstage: true, grip: o.grip ?? 12, at: [0, -30, 0], mass: o.mass ?? 24, bounce: 0.35,
      shapes: [{ kind: 'post', r: 0.27, h: 1.1, at: [0, -0.28, 0] }, { kind: 'ball', r: 0.27, at: [0, 0.56, 0] }], debris: { bit: 'star', color: [0xf2c23a, 0xf0e2c0], n: 6 },
      ...(o.indoors ? { indoors: true, groups: RESIDENTS } : {}),
      skin: { place: (p, q) => { this.fig.p.copy(p); this.fig.q.copy(q) }, show: (on) => { this.fig.shown = on } },
      onKnock: (t, speed) => {
        site.sound.play('yelp', { at: t.body.translation() })
        this.onHit?.(speed)
      },
    })
  }

  /** On stage and on their own feet. */
  get up(): boolean {
    return this.thing.state === 'home'
  }
  get shown(): boolean {
    return this.thing.state !== 'gone'
  }

  /** Enter. */
  cast(who: Character, at: THREE.Vector3, yaw: number, name: string): this {
    this.who = who
    this.fig.look = who.look
    this.fig.prop = who.prop
    this.fig.shade = 1
    this.fig.glow = 0
    this.thing.name = name
    this.at.copy(at)
    this.yaw = yaw
    this.lying = false
    this.down = 0
    this.act = 'stand'
    this.t = Math.random() * 9
    this.eyes.turn = this.eyes.nod = 0
    this.onHit = null
    this.thing.appear(this.at)
    this.was.x = NaN
    this.place()
    return this
  }
  leave(): void {
    this.onHit = null
    if (this.shown) this.thing.remove()
  }
  hold(prop: Prop): void {
    this.fig.prop = prop
  }

  do(act: Act, from = Math.random() * 9): void {
    if (act === this.act) return
    this.act = act
    this.t = ON_FOOT.has(act) ? 0 : from
  }
  /** Go `d` metres along the way they are facing. */
  stride(d: number): void {
    this.at.x += Math.sin(this.yaw) * d
    this.at.z += Math.cos(this.yaw) * d
    this.paces(d)
  }
  /** The legs have covered `d` metres. */
  paces(d: number): void {
    const wide = this.act === 'walk' || this.act === 'carry' ? this.who.gait.stride : this.act === 'sneak' ? 0.75 : 1
    this.t += d * turnover(wide, this.who.look.tall)
  }
  turn(to: number, rate: number, dt: number): void {
    const off = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw))
    this.yaw += off * (1 - Math.exp(-rate * dt))
  }

  /** Put the body where they are. Not for anybody who has been knocked over. */
  place(h = 0): void {
    if (!this.up) return
    // telling a body to stay where it is costs as much as moving it, and most people are standing about
    const { at, was } = this
    if (was.x === at.x && was.y === at.y && was.z === at.z && was.yaw === this.yaw && was.lying === this.lying) return
    Q.setFromAxisAngle(UP, this.yaw)
    if (this.lying) Q.multiply(BACK)
    const { body } = this.thing
    if (this.indoors || !h) {
      body.setTranslation(this.at, false)
      body.setRotation(Q, false)
    } else if (this.missed++ % 4 && this.far) return
    else {
      body.setNextKinematicTranslation(this.at)
      body.setNextKinematicRotation(Q)
    }
    was.x = at.x
    was.y = at.y
    was.z = at.z
    was.yaw = this.yaw
    was.lying = this.lying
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
    this.thing.knocked = false
    this.down = 0
  }

  animate(dt: number): void {
    const { thing, fig, who } = this
    this.owed += dt
    if (!this.indoors && ++this.frames % 3 && this.far) return
    dt = this.owed
    this.owed = 0
    if (thing.state === 'loose') {
      this.down += dt
      const fast = thing.moving && Y.copy(thing.body.linvel() as THREE.Vector3).lengthSq() > 7, upright = Y.copy(UP).applyQuaternion(fig.q).y > 0.8
      this.t += dt
      perform(fig.limbs, fast ? 'fall' : upright ? 'scratch' : 'flat', this.t, who.gait, 'none', fast ? 14 : 6, dt)
      return
    }
    if (!ON_FOOT.has(this.act)) this.t += dt
    perform(fig.limbs, this.act, this.t, who.gait, fig.prop, ON_FOOT.has(this.act) ? 16 : 9, dt, this.eyes)
  }
}
