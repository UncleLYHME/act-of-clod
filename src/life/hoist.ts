import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { prototype } from '../gfx/batch.ts'
import { grand, KEYS, scatter, wreckage } from '../world/grand.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import { CRANE } from '../world/landmarks.ts'
import type { Act } from './acts.ts'
import { KNOT, pull, Rigging } from './rigging.ts'
import { Post } from './post.ts'
import type { Streets } from './streets.ts'

const { x: X, z: Z, hook: HOOK } = CRANE
/** Height of the piano in the middle: on the pavement, as high as it goes, and where it hangs if nothing ever happens. */
const LOW = 1.25, HIGH = 13.1, USUAL = 9.4
const CREW = [22.4, 21.1, 19.8] as const
const V = new THREE.Vector3(), W = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)

const HEAVE = ['Heave!', 'And... heave!', 'Put your back into it!', 'Is it meant to creak?', 'Left a bit!', 'Whose piano is this?'] as const
const SLIP = ['I have got it! I have not got it!', 'Sorry! Sweaty hands!', 'WHOA!', 'Who sneezed?!'] as const
const SNAP = ['That was the rope.', 'LOOK OUT BELOW!', 'Nobody panic! PANIC!', 'It is insured! I think!'] as const
const TOP = ['Which floor was it?', 'This is the wrong building.', 'It does not fit through the window.', 'They said a KEYBOARD.'] as const
const AFTER = ['It was already like that.', 'Can you still play it?', 'B flat.', 'I think that was the last one.'] as const

type Job = { kind: 'up' } | { kind: 'top'; left: number } | { kind: 'down' } | { kind: 'loose'; t: number } | { kind: 'gone'; t: number }

/** Three people, one rope and a concert grand. It goes up. Mostly. */
export class Hoist {
  readonly thing: Thing
  private readonly site: Site
  private readonly streets: Streets
  private readonly crew: readonly Post[]
  private readonly rig: Rigging
  private readonly parts: ReturnType<typeof wreckage>
  private readonly holding = CREW.map(() => true)
  private count: number = CREW.length
  private job: Job = { kind: 'up' }
  /** Metres of rope between the hook and the knot. */
  private slack = HOOK - USUAL - KNOT
  private t = 0
  private talk = 3
  /** Seconds until something goes wrong. */
  private luck = 10
  private fell = 0
  private wild = true

  constructor(site: Site, streets: Streets) {
    this.site = site
    this.streets = streets
    this.crew = CREW.map(z => new Post(site).at(6.89, z, -Math.PI / 2 + .094))
    this.rig = new Rigging(site, this.crew, t => this.snap(t))
    this.parts = wreckage(site)
    this.thing = site.add({
      name: 'Concert grand', cover: 'street', value: 4200, nature: 'loose', wilful: true, at: [X, USUAL, Z], ry: 0.5, mass: 260, mark: 'piano', shapes: [{ kind: 'box', half: [0.95, 0.35, 0.85] }, { kind: 'box', half: [0.6, 0.4, 0.5], at: [0, -0.7, 0] }],
      debris: { bit: 'crumb', color: KEYS, n: 40 },
      onKnock: (t) => { site.sound.play('piano', { at: t.body.translation() }); this.snap() }, object: prototype('piano', grand),
    })
  }

  private get tied(): boolean {
    return this.job.kind === 'up' || this.job.kind === 'top' || this.job.kind === 'down'
  }

  cast(wild: boolean): void {
    const { rng } = this.site
    this.wild = wild
    this.crew.forEach((p, i) => p.cast(['Removals, front', 'Removals, middle', 'Removals, moral support'][i] ?? 'Removals', { hat: rng.pick(['cap', 'hard', 'none'] as const), garment: 'dungarees', prop: 'none', fit: 0.6 }))
    this.thing.reset()
    this.rig.reset()
    for (const { t } of this.parts) t.remove()
    this.count = this.crew.length
    this.holding.fill(true)
    for (const { actor } of this.crew) actor.do('haul')
    this.t = this.fell = 0
    this.talk = rng.range(1, 5)
    this.luck = rng.range(3, 22)
    this.job = wild ? rng.pick([{ kind: 'up' }, { kind: 'up' }, { kind: 'down' }, { kind: 'top', left: 3 }] as const satisfies readonly Job[]) : { kind: 'top', left: Infinity }
    const y = wild ? (this.job.kind === 'top' ? HIGH : rng.range(3, 12)) : USUAL
    this.slack = HOOK - y - KNOT
    this.thing.body.setTranslation({ x: X, y, z: Z }, true)
    this.thing.sync()
  }

  private snap(source?: Thing): void {
    if (!this.tied) return
    this.rig.drop()
    this.job = { kind: 'loose', t: 0 }
    // Smacking the last mover or taking out the block brings down the
    // whole load. A slip or a passer-by's mishap is the crew's problem.
    if (source && !this.site.events.attribute(source)) {
      this.site.events.wrecked([this.thing], this.thing.home.p.clone().copy(this.thing.body.translation()))
      this.site.events.mark('piano')
    }
    this.fell = 0
    this.site.sound.play('snap', { at: this.thing.body.translation() })
    this.say(SNAP)
  }
  private say(lines: readonly [string, ...string[]]): void {
    const who = this.crew.find((p) => p.actor.up)
    if (who) this.site.events.shout(this.site.rng.pick(lines), who.actor.at.clone().setY(2.6))
    this.talk = this.site.rng.range(4, 9)
  }

  /** The rope: it only pulls, and only when it is tight. */
  private hang(h: number): void {
    const { body } = this.thing, p = body.translation(), v = V.copy(body.linvel() as THREE.Vector3)
    W.set(X - p.x, HOOK - p.y - KNOT, Z - p.z)
    const long = W.length(), over = long - this.slack
    W.divideScalar(long || 1)
    if (over > 0) {
      const along = v.dot(W), want = Math.min(4, over * 7)
      if (along < want) v.addScaledVector(W, want - along)
    }
    v.x *= 1 - 0.25 * h
    v.z *= 1 - 0.25 * h
    body.setLinvel(v, true)
    // hung by the middle, so it levels itself out
    const q = body.rotation(), up = W.set(2 * (q.x * q.y - q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z), 2 * (q.y * q.z + q.w * q.x)).cross(UP), w = body.angvel()
    body.setAngvel({ x: w.x + (up.x * 9 - w.x * 1.4) * h, y: w.y * (1 - 0.3 * h), z: w.z + (up.z * 9 - w.z * 1.4) * h }, true)
  }

  step(h: number): void {
    const { job, site, thing, crew } = this
    this.t += h
    let act: Act = 'gawp'
    if (this.tied) {
      let force = 0
      for (const [i, p] of crew.entries()) {
        if (!this.holding[i]) continue
        if (!p.actor.up) {
          this.holding[i] = false
          // The first frame upright can come before the next call to wait.
          p.actor.do('sulk', 0)
          if (!--this.count) this.snap(p.actor.thing)
        } else force += pull(this.t, i)
      }
      // A heavy glancing blow can pull the bolts without a scoring knock.
      if (this.rig.block.state !== 'home') this.snap(this.rig.block)
      if (thing.state === 'gone') this.snap()
      if (this.tied) {
        const y = thing.body.translation().y
        if (job.kind === 'up') this.slack -= force * .42 * h
        if (job.kind === 'down') this.slack += force * .27 * h
        this.slack = clamp(this.slack, HOOK - HIGH - KNOT, HOOK - LOW - KNOT)
        if (job.kind === 'up' && y > HIGH - .25) {
          this.job = { kind: 'top', left: site.rng.range(3, 6) }
          this.say(TOP)
        } else if (job.kind === 'top' && (job.left -= h) < 0) this.job = { kind: 'down' }
        else if (job.kind === 'down' && y < LOW + .3) this.job = { kind: 'up' }
        if ((this.talk -= h) < 0) this.say(HEAVE)
        if (this.wild && y > 4.5 && (this.luck -= h) < 0) this.mishap()
        this.hang(h)
      }
    }
    if (!this.tied) this.rig.loose(h)
    if (job.kind === 'loose') {
      job.t += h
      act = job.t < 1.5 ? 'cower' : 'gawp'
      const p = thing.body.translation(), v = thing.body.linvel()
      // Rapier can bounce the case well above zero on the impact step.
      if (thing.state === 'gone' || this.fell > 4.6 && v.y > -this.fell * .55) this.smash(p)
      else if (job.t > 1.6 && !thing.moving) this.job = { kind: 'gone', t: 0 }
      else if (v.y < -4 && p.y < 3) this.flatten(p)
      this.fell = -v.y
    } else if (job.kind === 'gone') {
      job.t += h
      act = job.t < 3 ? 'gawp' : job.t < 7 ? 'argue' : job.t < 12 ? 'sulk' : 'stand'
      if (job.t < 8 && (this.talk -= h) < 0) this.say(AFTER)
    }
    for (const [i, p] of crew.entries()) {
      if (this.tied && this.holding[i]) p.wait('haul', h)
      else if (p.recover()) {
        // No walking back into a vanished rope, even after getting up.
        const { actor } = p
        actor.turn(Math.atan2(X - actor.at.x, Z - actor.at.z), 4, h)
        p.wait(this.tied ? 'sulk' : act, h)
      }
    }
  }

  /** It was going so well. */
  private mishap(): void {
    const { site } = this, { rng } = site, front = this.crew[0]
    this.luck = rng.range(6, 18)
    const what = rng.pick(['slip', 'slip', 'lift'] as const)
    site.sound.play('creak', { at: this.thing.body.translation() })
    this.say(SLIP)
    this.slack += rng.range(.45, 1.25)
    if (what !== 'lift' || !this.holding[0] || !front?.actor.up) return
    // it weighs more than they do
    front.actor.thing.loosen()
    front.actor.thing.body.setLinvel({ x: (X - front.actor.at.x) * 0.5, y: 15, z: (Z - front.actor.at.z) * 0.5 }, true)
    front.actor.thing.body.setAngvel({ x: 2, y: 3, z: 1 }, true)
    site.sound.play('yelp', { at: front.actor.at })
    site.events.shout('I AM NOT LETTING GO!', front.actor.at.clone().setY(4))
    site.events.news('Piano goes down, removal man goes up')
  }

  private flatten(p: { x: number; z: number }): void {
    for (const c of this.streets.people) if (c.actor.up && Math.hypot(c.actor.at.x - p.x, c.actor.at.z - p.z) < 1.4) c.actor.thing.loosen()
  }
  private smash(p: { x: number; y: number; z: number }): void {
    const { site, thing } = this, at = new THREE.Vector3(p.x, Math.max(0.6, p.y), p.z)
    if (thing.state !== 'gone') thing.remove()
    this.job = { kind: 'gone', t: 0 }
    this.talk = 2.5
    // Impact comes several seconds after the rope snapped. The pieces inherit
    // the piano's cause even though there is no longer a collision in progress.
    const toss = () => {
      scatter(this.parts, thing)
      site.rubble.toss(at, 4, { v: { x: 0, y: 3, z: 0 }, speed: 5, spread: .7, color: KEYS })
    }
    const run = site.events.attribute(thing)
    if (run) run(toss)
    else toss()
    site.particles.burst('crumb', at, { n: 40, speed: 8, size: 0.16, life: 5, color: KEYS, spread: 0.9 })
    site.particles.burst('paper', at, { n: 18, speed: 6, size: 0.12, life: 4, color: 0xf5efe0, spread: 0.8 })
    site.particles.burst('puff', at, { n: 12, speed: 5, size: 0.7, life: 1.6, color: 0xd9c8b0, spread: 1 })
    site.sound.play('piano', { at })
    site.sound.play('crunch', { at })
    this.streets.scare(at, 7)
    this.streets.gather(() => at, 16, 7, ['gawp', 'film', 'point', 'film'])
  }
  scare(at: THREE.Vector3, radius: number): void {
    if (this.wild && this.tied && Math.hypot(at.x - X, at.z - Z) < radius && this.site.rng.chance(0.5)) this.snap()
  }

  pose(): void {
    this.rig.pose(this.t, this.job.kind === 'top' ? .16 : this.job.kind === 'down' ? -1 : 1, this.count)
  }

  draw(): void { this.rig.draw(this.thing) }
}
