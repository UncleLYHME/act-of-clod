import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { CaseSlot } from '../actor/boarding.ts'
import { HAND_DROP, Reach } from '../actor/reach.ts'
import { clamp, wrap } from '../core/math.ts'
import { RAPIER, WALKABLE } from '../physics/physics.ts'
import type { Volume } from '../world/city/lending.ts'
import type { Fixture } from '../world/fixtures.ts'
import type { FlingWorld } from './fling.ts'
import { reachable } from './sitting.ts'
import type { Wish } from './stride.ts'

const up = new Vector3(0, 1, 0), v = new Vector3(), from = new Vector3(), grip = new Vector3()
const turn = new Quaternion(), euler = new Euler(0, 0, 0, 'YXZ')
const sweep = new RAPIER.Ball(.168), upright = new Quaternion()
const still = { x: 0, z: 0, jump: false, run: 0, pose: null }
const ease = MathUtils.smoothstep
type Phase = 'approach' | 'take' | 'return' | 'hold' | 'throw' | 'done'

export interface Page {
  title: string
  by: string
  text: string
  number: number
  count: number
  color: number
}

/** One player and one real book, from shelf to hand to reading chair.
 * The volume can also be found again wherever it landed. */
export class Reader {
  readonly book: Volume
  readonly hand = new Reach()
  readonly other = new Reach()
  readonly slot = new CaseSlot()
  page?: Page
  private readonly w: FlingWorld
  private readonly centre = new Vector3()
  private readonly angle = new Quaternion()
  private readonly start = new Quaternion()
  private target: Fixture
  private phase: Phase = 'approach'
  private time = 0
  private spread = 0
  private yaw = 0
  private closest = Infinity
  private stalled = 0
  private stretch = 0

  constructor(w: FlingWorld, target: Fixture, book: Volume) {
    this.w = w
    this.book = book
    this.target = target
    this.hand.side = 'L'
    this.hand.brace = true
    this.other.side = 'R'
    this.hand.other = this.other
  }

  get done() { return this.phase === 'done' }
  get ready() { return this.phase === 'hold' }
  get walking() { return this.ready && !this.page }

  private begin(next: Phase) {
    this.phase = next
    this.time = 0
  }

  shelve() {
    this.target = this.book.shelf
    this.begin('approach')
  }

  read(n: number) {
    const { pages, title, by, color } = this.book.title
    this.page = pages[n] ? { title, by, color, number: n + 1, count: pages.length, text: pages[n] } : undefined
    this.w.sound.play('paper', { at: this.w.walker.pos, k: .52 })
  }

  toss() {
    this.yaw = Math.PI - this.w.rig.heading
    this.begin('throw')
  }

  stop(thrown = false) {
    this.begin('done')
    this.page = undefined
    if (this.book.location !== 'held') return
    const { walker, physics, sound, blame } = this.w
    const yaw = thrown ? this.yaw : walker.yaw
    // A throw starts on this side of the glass even with our nose
    // against it. Let the moving book supply the impact.
    from.copy(walker.pos).y += .325
    v.set(Math.sin(yaw), 0, Math.cos(yaw))
    const hit = physics.world.castShape(from, upright, v, sweep, .009, .62, true,
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, WALKABLE)
    const gap = hit?.time_of_impact ?? .62
    from.addScaledVector(v, gap)
    v.multiplyScalar(thrown ? 9.7 : .38).setY(thrown ? 2.95 : -.21).addScaledVector(walker.vel, .38)
    this.book.drop(from, this.angle, v)
    if (thrown) {
      this.book.thing.body.enableCcd(true)
      blame.on(this.book.thing, true)
      sound.play('swish', { at: from, k: .8 })
    }
  }

  private aborted() {
    if (this.book.location === 'held') this.begin('hold')
    else this.begin('done')
    this.w.say('Out of reach')
    return still
  }

  /** Stop short of the spine. A moved shelf or a hand through glass
   * never awards a book, even if it moved after the prompt appeared. */
  private approach(h: number): Wish | undefined {
    const { walker: me } = this.w
    const { at, thing, kind } = this.target, loose = kind === 'pickup'
    if (loose) {
      if (this.book.location !== 'loose' || thing.before.lengthSq() > 3) return this.aborted()
      at.copy(thing.body.translation())
    } else if (thing.displaced) return this.aborted()
    from.copy(me.pos).y += .26
    if (!me.grounded || !reachable(this.w, from, at, this.target)) return this.aborted()
    const to = v.subVectors(at, me.pos).setY(0)
    const d = to.length()
    if (d > 2 || this.time > 1.6) return this.aborted()
    if (d > .08) this.yaw = Math.atan2(to.x, to.z)
    // At a table our knees meet the edge long before our fingers
    // reach the middle. Walk up first, then bend across the top if
    // progress has stopped. A floor pickup still needs a clear path.
    const raised = loose && at.y >= me.pos.y - .28 && at.y < me.pos.y + .38
    if (this.phase !== 'approach') return d > (raised ? 1.15 : .83) ? this.aborted() : undefined
    if (d < this.closest - .013) {
      this.closest = d
      this.stalled = 0
    } else this.stalled += h
    const lean = raised && d < 1.11 && this.stalled > .125
    if (d > .589 && !lean || Math.abs(wrap(me.yaw - this.yaw)) > .182) {
      to.normalize().multiplyScalar(clamp((d - .478) * 2.1, 0, .72))
      return { ...still, x: to.x, z: to.z, facing: this.yaw }
    }
    this.stretch = lean ? ease(d, .51, 1.08) : 0
    this.start.copy(this.book.thing.body.rotation())
    this.begin(this.book.location === 'held' ? 'return' : 'take')
  }

  step(h: number): Wish | undefined {
    this.time += h
    const { walker: me, sound } = this.w
    const { hand, other, book, centre, angle } = this
    const open = this.spread = clamp(this.spread + (this.page ? 1 : -1) * h * 4.5)
    this.slot.back(open)
    this.other.weight = open
    this.hand.weight = book.location === 'held' ? 1 : 0
    if (this.phase === 'approach' || this.phase === 'take' && this.book.location !== 'held' || this.phase === 'return') {
      const approach = this.approach(h)
      if (approach) return approach
    }
    const holding = this.phase === 'hold'
    const yaw = holding ? me.yaw : this.yaw, time = this.time
    const toss = this.phase === 'throw' ? ease(time, 0, .259) : 0
    const lift = Math.sin(toss * Math.PI)
    const low = this.target.kind === 'pickup' && this.phase === 'take' ? .95 * ease(me.pos.y - this.target.at.y, .055, .76) * (1 - ease(time, .3, .61)) : 0
    const gripAt = this.phase === 'take' ? 1 - ease(time, .24, .55) : this.phase === 'return' ? ease(time, 0, .34) : 0
    centre.set(.295 * (1 - open), .198 + .135 * open + .44 * lift, .34 + .088 * open + .245 * toss)
      .applyAxisAngle(up, yaw).add(me.pos)
    angle.setFromEuler(euler.set(-.304 + open * 1.23, yaw, -.18 * (1 - open)))
    hand.lean = .08 + .293 * low + (.088 + .81 * this.stretch) * gripAt
    hand.curl = hand.align = 1
    if (gripAt) {
      centre.lerp(this.target.at, gripAt)
      angle.slerp(this.phase === 'return' ? book.thing.home.q : this.start, gripAt)
    }
    if (this.phase === 'take') {
      hand.weight = ease(time, 0, .24)
      hand.curl = ease(time, .16, .24)
      if (time >= .24 && book.location !== 'held') {
        book.take()
        sound.play('paper', { at: centre, k: .73 })
      }
      if (time >= .55) this.begin('hold')
    }
    if (this.phase === 'return' && time >= .34) {
      book.thing.reset()
      sound.play('paper', { at: centre, k: .6 })
      this.begin('done')
    }
    if (toss === 1) this.stop(true)
    for (const arm of [hand, other]) {
      arm.at.set(arm === hand ? .085 + open * .095 : -.18, -.078, -.01).applyQuaternion(angle).add(centre)
      arm.frame.copy(angle)
      if (arm === other) arm.curl = arm.align = open
    }
    if (holding) return this.page ? still : undefined
    return { ...still, facing: yaw, squat: low }
  }

  draw() {
    if (this.book.location !== 'held') return
    const { centre, angle } = this
    if (!this.spread && this.ready) {
      const wrist = this.w.ragdoll.limbs.foreL.body
      grip.set(0, -HAND_DROP, 0).applyQuaternion(wrist.rotation()).add(wrist.translation())
      centre.copy(grip).sub(v.set(.085, -.078, -.01).applyQuaternion(angle))
    }
    this.book.show(centre, turn.copy(angle), this.spread > .5)
  }
}
