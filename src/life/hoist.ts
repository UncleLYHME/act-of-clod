import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { prototype, Batch } from '../gfx/batch.ts'
import { LOOK, variant } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import { CRANE } from '../world/landmarks.ts'
import type { Act } from './acts.ts'
import { groundAt } from './pavement.ts'
import { Post } from './post.ts'
import type { Streets } from './streets.ts'

const { x: X, z: Z, hook: HOOK } = CRANE
/** Height of the piano in the middle: on the pavement, as high as it goes, and where it hangs if nothing ever happens. */
const LOW = 1.25, HIGH = 13.1, USUAL = 9.4
/** From the middle of the piano up to the knot. */
const KNOT = 0.9
const CREW = [[6.9, 22.4], [7.0, 21.1], [6.9, 19.8]] as const
const V = new THREE.Vector3(), W = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)
const KEYS = [0x2b2c38, 0x2b2c38, 0xf5efe0, 0x8a5227] as const

const HEAVE = ['Heave!', 'And... heave!', 'Put your back into it!', 'Is it meant to creak?', 'Left a bit!', 'Whose piano is this?'] as const
const SLIP = ['I have got it! I have not got it!', 'Sorry! Sweaty hands!', 'WHOA!', 'Who sneezed?!'] as const
const SNAP = ['That was the rope.', 'LOOK OUT BELOW!', 'Nobody panic! PANIC!', 'It is insured! I think!'] as const
const TOP = ['Which floor was it?', 'This is the wrong building.', 'It does not fit through the window.', 'They said a KEYBOARD.'] as const
const AFTER = ['It was already like that.', 'Can you still play it?', 'B flat.', 'I will get the other one.'] as const

type Job = { kind: 'up' } | { kind: 'top'; left: number } | { kind: 'down' } | { kind: 'loose'; t: number } | { kind: 'gone'; left: number }

/** Three people, one rope and a concert grand. It goes up. Mostly. */
export class Hoist {
  readonly thing: Thing
  private readonly site: Site
  private readonly streets: Streets
  private readonly crew: readonly Post[]
  private readonly ropes: readonly THREE.Object3D[]
  private readonly handLine = variant()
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
    this.crew = CREW.map(([x, z]) => new Post(site).at(x, z, Math.atan2(X - x, Z - z)))
    this.handLine.transparent = true
    this.ropes = [0, 1, 2].map(i => {
      const line = new Batch().cyl(0.035, 0.035, 1, 0, 0.5, 0, 0xc9a06a, LOOK.matte, 6).mesh()
      if (i) line.material = this.handLine
      const r = new THREE.Group().add(line)
      site.scene.add(r)
      return r
    })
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
    this.t = this.fell = 0
    this.talk = rng.range(1, 5)
    this.luck = rng.range(3, 22)
    this.job = wild ? rng.pick([{ kind: 'up' }, { kind: 'up' }, { kind: 'down' }, { kind: 'top', left: 3 }] as const satisfies readonly Job[]) : { kind: 'top', left: Infinity }
    const y = wild ? (this.job.kind === 'top' ? HIGH : rng.range(3, 12)) : USUAL
    this.slack = HOOK - y - KNOT
    this.thing.body.setTranslation({ x: X, y, z: Z }, true)
    this.thing.sync()
  }

  private snap(): void {
    if (!this.tied) return
    this.job = { kind: 'loose', t: 0 }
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
    this.t += h
    const { job, site, thing, crew } = this, { rng } = site, hands = crew.map((p) => p.ready(h)), on = hands.filter(Boolean).length
    let act: Act = 'haul'
    if (this.tied && thing.state === 'gone') this.job = { kind: 'gone', left: 12 }
    else if (this.tied) {
      // all together, and then a rest
      const pull = Math.max(0, Math.sin(this.t * 2.6)), y = thing.body.translation().y
      if (on === 0) this.slack += 7 * h
      else if (job.kind === 'up') this.slack -= pull * 0.42 * on * h
      else if (job.kind === 'down') this.slack += pull * 0.8 * h
      this.slack = clamp(this.slack, HOOK - HIGH - KNOT, HOOK - LOW - KNOT)
      if (job.kind === 'up' && y > HIGH - 0.25) {
        this.job = { kind: 'top', left: rng.range(3, 6) }
        this.say(TOP)
      } else if (job.kind === 'top' && (job.left -= h) < 0) this.job = { kind: 'down' }
      else if (job.kind === 'down' && y < LOW + 0.3) this.job = { kind: 'up' }
      if ((this.talk -= h) < 0 && on) this.say(HEAVE)
      if (this.wild && y > 4.5 && on && (this.luck -= h) < 0) this.mishap()
      // the rope wears out quicker with nobody on the end of it
      if (on === 0 && y > 4 && this.slack > HOOK - LOW - KNOT - 0.1) this.snap()
      this.hang(h)
    } else if (job.kind === 'loose') {
      act = job.t < 1.6 ? 'cower' : 'gawp'
      job.t += h
      const p = thing.body.translation(), v = thing.body.linvel(), stopped = this.fell > 6 && Math.abs(v.y) < this.fell * 0.45
      if (thing.state === 'gone' || stopped) this.smash(p)
      else if (job.t > 6) this.job = { kind: 'gone', left: rng.range(8, 14) }
      this.fell = Math.max(this.fell * 0.9, -v.y)
      if (v.y < -4 && p.y < 3) this.flatten(p)
    } else if (job.kind === 'gone') {
      act = job.left > 9 ? 'gawp' : job.left > 5 ? 'argue' : 'sulk'
      if ((this.talk -= h) < 0) this.say(AFTER)
      if ((job.left -= h) < 0) this.another()
    }
    crew.forEach((p, i) => { if (hands[i]) p.wait(act, h) })
  }

  /** It was going so well. */
  private mishap(): void {
    const { site } = this, { rng } = site, front = this.crew[0]
    this.luck = rng.range(6, 18)
    const what = rng.pick(['slip', 'snap', 'snap', 'lift'] as const)
    if (what === 'snap') {
      site.events.news(rng.pick(['Falling piano. Umbrellas will not help', 'A piano is on its way down', 'Removal firm "confident" moments before incident']))
      return this.snap()
    }
    site.sound.play('creak', { at: this.thing.body.translation() })
    this.say(SLIP)
    this.slack += rng.range(2, 4)
    if (what !== 'lift' || !front?.actor.up) return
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
    this.job = { kind: 'gone', left: site.rng.range(12, 18) }
    this.talk = 2.5
    // Impact comes several seconds after the rope snapped. The pieces inherit
    // the piano's cause even though there is no longer a collision in progress.
    const toss = () => site.rubble.toss(at, 7, { v: { x: 0, y: 3, z: 0 }, speed: 5, spread: 0.7, color: KEYS })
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
  /** There is always another piano. */
  private another(): void {
    const { site, thing } = this, you = site.events.claimant()
    if (you && Math.hypot(you.x - X, you.z - Z) < 4 && you.y < 4) return
    thing.reset()
    thing.appear(V.set(X, groundAt(X, Z) + LOW, Z))
    this.slack = HOOK - LOW - KNOT
    this.luck = site.rng.range(5, 20)
    this.job = { kind: 'up' }
    site.particles.burst('puff', { x: X, y: 1, z: Z }, { n: 8, speed: 3, size: 0.5, life: 1, color: 0xf0e6d2, spread: 1 })
    this.say(['Right. Take two.', 'This one is a rental.', 'Mind the other piano.'])
  }

  scare(at: THREE.Vector3, radius: number): void {
    if (this.wild && this.tied && Math.hypot(at.x - X, at.z - Z) < radius && this.site.rng.chance(0.5)) this.snap()
  }

  /** Ropes, once a frame: hook to piano, hook to the first pair of hands, and on to the last. */
  draw(): void {
    const p = this.thing.body.translation(), hold = this.tied && this.crew.some((c) => c.actor.up), hand = (c: Post): THREE.Vector3 => new THREE.Vector3(c.actor.at.x + Math.sin(c.yaw) * 0.42, c.actor.at.y + 0.35, c.actor.at.z + Math.cos(c.yaw) * 0.42)
    const up = this.crew.filter((c) => c.actor.up), first = up[0], last = up.at(-1), hook = new THREE.Vector3(X, HOOK, Z)
    // Behind the removal crew the rope can run right across a car
    // door. Fade their end with them, leaving the piano suspended.
    this.handLine.opacity = up.reduce((k, c) => Math.min(k, c.actor.fig.opacity), 1)
    this.handLine.depthWrite = this.handLine.opacity === 1
    this.line(0, this.tied && this.thing.state === 'home', hook, new THREE.Vector3(p.x, p.y + KNOT, p.z))
    this.line(1, hold && !!first, hook, first ? hand(first) : hook)
    this.line(2, hold && first !== last, first ? hand(first) : hook, last ? hand(last) : hook)
  }
  private line(i: number, on: boolean, a: THREE.Vector3, b: THREE.Vector3): void {
    const r = this.ropes[i]
    if (!r) return
    r.visible = on
    if (!on) return
    r.position.copy(a)
    r.scale.set(1, Math.max(0.01, a.distanceTo(b)), 1)
    r.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize())
  }
}

function grand(b: Batch): void {
  b.cyl(0.98, 0.98, 0.42, 0, 0, -0.1, 0x2b2c38, LOOK.gloss, 26, { s: [1, 1, 0.92] })
  b.box(1.95, 0.42, 0.75, 0, 0, 0.42, 0x2b2c38, LOOK.gloss, 0.05)
  b.box(1.7, 0.07, 0.26, 0, 0.1, 0.86, 0xf5efe0, LOOK.gloss, 0.01)
  for (let i = 0; i < 14; i++) if (i % 7 !== 2 && i % 7 !== 6) b.box(0.055, 0.05, 0.15, -0.76 + i * 0.12, 0.15, 0.82, 0x1d1b2b, LOOK.gloss, 0.008)
  b.cyl(0.98, 0.98, 0.05, 0.28, 0.62, -0.1, 0x33354a, LOOK.gloss, 26, { rz: 0.75, s: [0.95, 1, 0.9] })
  for (const [x, z] of [[-0.7, 0.55], [0.7, 0.55], [0, -0.75]] as const) b.spin([[0.1, 0.8], [0.06, 0.6], [0.09, 0.2], [0.05, 0.05], [0.07, 0]], x, -1, z, 0x2b2c38, LOOK.gloss, 10)
  b.pipe([[-0.9, 0.1, 0.4], [0, 0.95, 0], [0.9, 0.1, -0.4]], 0.03, 0xc9a06a, LOOK.matte, 8)
}
