import * as THREE from 'three'
import { type Blame, Loft } from './blame.ts'
import { blast, type Shaken } from './blast.ts'
import type { Doll } from '../actor/doll.ts'
import { STUNTS } from '../actor/pose.ts'
import type { Ragdoll } from '../actor/ragdoll.ts'
import type { Nitrous } from './nitrous.ts'
import type { Sound } from '../audio/sound.ts'
import type { Controls } from '../core/input.ts'
import { clamp, damp, steer } from '../core/math.ts'
import type { Particles } from '../gfx/particles.ts'
import { GRAVITY, type Contact, type Limb, type Owner, type Physics } from '../physics/physics.ts'
import { dislodge } from '../physics/handoff.ts'
import { Lit } from './lit.ts'
import { smack } from './smack.ts'
import { OnFoot } from './onfoot.ts'
import { Grapple } from './grapple.ts'
import { GetUp } from './get-up.ts'
import type { Walker } from './walker.ts'
import type { Thing } from '../physics/thing.ts'
import { CHAIN_AWARDS, Claim, type Insured, type Line } from '../rules/claim.ts'
import type { FlingFacts } from '../rules/clauses.ts'
import type { Perks } from '../rules/career.ts'
import type { Gear } from '../rules/gear.ts'
import type { Extra } from '../rules/shop.ts'
import { stageOf, weather, type Wear } from '../rules/wear.ts'
import type { Town } from '../world/town.ts'
import type { Rig } from './camera.ts'

const V = new THREE.Vector3(), W = new THREE.Vector3(), UP = new THREE.Vector3(), FRONT = new THREE.Vector3()
const FLOP_COST = 22, TIME_LIMIT = 80
/** How much of the body gets behind one limb when it hits something. */
const BACKING = 5
/** Seconds without a single new line on the claim before somebody calls it. */
const PATIENCE = 9
/** On foot: nerve that comes back every second and the share the insurers pay. */
const REST = 9, ON_FOOT = 0.25

export interface FlingWorld {
  blame: Blame
  physics: Physics
  doll: Doll
  ragdoll: Ragdoll
  walker: Walker
  particles: Particles
  sound: Sound
  nitrous: Nitrous
  rig: Rig
  town: Town
  /** Tell the player about a line on the claim. */
  announce: (line: Line, at: THREE.Vector3) => void
  say: (text: string) => void
  /** Something worth stepping back for. */
  spectacle: (at: THREE.Vector3, size: number, seconds: number) => void
}

/** Let go of the tape, or got off it. `lying` if they were on the floor already. */
export type Start = { by: 'sling'; dir: THREE.Vector3; speed: number } | { by: 'foot'; at: THREE.Vector3; yaw: number; lying: boolean }

/** From letting go of the tape to lying still. Turns physical contact into paperwork. */
export class Fling implements Shaken {
  readonly claim: Claim
  readonly marks = new Set<string>()
  nerve = 100
  time = 0
  /** 1 = real time. Drops for the moments worth watching. */
  slow = 1
  settled = 0
  done = false
  topHeight = 0
  tantrums: number
  private rooms = 0
  private felled = 0
  blasted = 0
  readonly lit: Lit
  private slaps = 0
  readonly rise = new GetUp()
  readonly hook = new Grapple(this)
  private readonly counted = { doors: new Set<number>(), signs: new Set<number>() }
  private readonly perks: Perks
  private readonly wear: Wear
  private readonly gear: Gear
  private readonly extras: ReadonlySet<Extra['id']>
  private quiet = 0
  private lines = 0
  readonly boom = { heat: 0 }
  private stop = 0
  private air = 0
  private readonly loft = new Loft()
  private springRest = 0
  /** Metres per second downwards, as of the last frame. */
  private falling = 0
  /** Paid out before the claim form: secrets. */
  advance = 0
  readonly blame: Blame
  /** Went for a walk instead: gets up again after every accident, until somebody has had enough. */
  readonly strolling: boolean
  /** On their feet right now. */
  foot: OnFoot | null = null
  claimSeat?: OnFoot['sitting']
  private readonly start = new THREE.Vector3()
  readonly w: FlingWorld
  private bruised = false
  private awarded = 0
  private slowLeft = 0
  private slowRest = 0
  private hurtLeft = 0
  private burstRest = 0
  private stunt = -1
  private stuntTime = 0
  private stuntPay = 0
  private gripTime = 0
  /** Knocked over at a run, and still holding the same button: nobody means to grab the pavement. */
  private running = false
  private readonly blasts: { at: THREE.Vector3; power: number; mine: boolean }[] = []
  /** Seconds before the next bang may go. */
  private hush = 0

  constructor(w: FlingWorld, o: { start: Start; perks: Perks; wear: Wear; gear: Gear; extras: ReadonlySet<Extra['id']> }) {
    this.w = w
    this.blame = w.blame
    this.claim = new Claim(o.wear)
    this.perks = o.perks
    this.lit = new Lit(w.particles, w.sound)
    this.wear = o.wear
    this.gear = o.gear
    this.extras = o.extras
    w.town.brace(o.gear.breach)
    this.tantrums = o.perks.tantrums + o.gear.tantrums + (o.extras.has('rage') ? 1 : 0)
    w.ragdoll.position(this.start)
    this.strolling = o.start.by === 'foot'
    if (o.start.by === 'foot') {
      this.claim.rate = ON_FOOT
      this.up(o.start.at, o.start.yaw, o.start.lying)
      return
    }
    w.ragdoll.pose = 'fly'
    w.ragdoll.launch(V.copy(o.start.dir).multiplyScalar(o.start.speed))
    w.doll.head.mood = 'scream'
  }

  mark(name: string): void {
    if (!this.blame.aside) this.marks.add(name)
  }
  explode(at: THREE.Vector3, power: number): void {
    this.hush = Math.max(this.hush, 0.05)
    this.blasts.push({ at: at.clone(), power, mine: !this.blame.aside })
  }

  facts(): FlingFacts {
    return {
      total: this.claim.total, bestChain: this.claim.bestChain, hardest: this.claim.hardest, partsHurt: this.claim.hurt.size, airTime: this.loft.best,
      height: this.topHeight, distance: this.distance(), rooms: this.rooms, doors: this.counted.doors.size, signs: this.counted.signs.size, blasts: this.blasted, slaps: this.slaps, felled: this.felled, covers: this.claim.covers, marks: this.marks,
    }
  }
  distance(): number {
    this.w.ragdoll.position(V)
    return Math.hypot(V.x - this.start.x, V.z - this.start.z)
  }

  /** Once per rendered frame, before physics. `dt` is real time. */
  control(c: Controls, dt: number): void {
    if (this.done) return
    const { ragdoll: r, rig, sound } = this.w, game = dt * this.slow
    this.time += game
    this.claim.tick(game)
    this.slowLeft -= dt
    this.slowRest -= dt
    this.slow = this.slowLeft > 0 ? damp(this.slow, 0.22, 30, dt) : damp(this.slow, 1, 7, dt)
    if (this.stop > 0) {
      this.stop -= dt
      this.slow = 0.03
    }
    this.hurtLeft -= game
    this.burstRest -= game
    this.runBlasts(game)
    this.boom.heat = Math.max(0, this.boom.heat - game * 0.5)

    r.position(V)
    this.topHeight = Math.max(this.topHeight, V.y)
    this.air += game
    this.visit(V)
    if (this.strolling) this.rise.control(c, this.w, !!this.foot, game)
    if (this.foot) {
      this.nerve = Math.min(100, this.nerve + game * REST)
      // Finish planting both feet before a second tap can start a
      // jump or a nearby handle can take control of the walker.
      const onFoot = this.rise.punched ? { ...c, flop: false, use: undefined, tantrum: false } : c
      this.foot.control(onFoot, rig.heading, game)
      return
    }
    const speed = r.velocity(W).length()
    this.falling = -W.y
    this.loft.step(W.y, game)
    this.springRest -= game

    // steering in the air: enough to pick a window, not enough to be a bird
    const keen = c.x !== 0 || c.y !== 0, still = !this.strolling ? 0.9 : keen ? 3.2 : 1.4
    // sliding along the street and wanting to go somewhere is wanting to get up
    if (keen && !(this.strolling && this.bruised && speed < 4)) {
      const k = (this.bruised ? 3.5 : 7) * this.gear.steer * game, to = steer(c.x, c.y, rig.yaw)
      r.shove(V.set(to.x * k, 0, to.z * k))
    }
    if (this.gear.glide && speed > 6 && !r.gripping) r.shove(V.set(0, GRAVITY * this.gear.glide * game, 0))
    if (c.flop && this.canFlop) {
      this.nerve -= FLOP_COST * this.perks.flop
      const to = steer(c.x, c.y || (c.x ? 0 : 1), rig.yaw)
      r.shove(V.set(to.x * 5, this.settled > 0.05 || speed < 6 ? 7 : 4.6, to.z * 5).multiplyScalar(this.gear.spring), 1.4)
      sound.play('flop')
      this.w.particles.burst('puff', r.position(new THREE.Vector3()), { n: 6, speed: 2.4, size: 0.16, life: 0.5, color: 0xf5e6cf })
      this.settled = 0
    }
    if (c.tantrum && this.canTantrum) this.explodeSelf(c)
    this.running &&= c.grab
    this.grip(c.grab && !this.running, game)
    this.strike(c.stunt, speed, game)

    r.tone = r.gripping ? 0.35 : this.hurtLeft > 0 ? 0.02 : this.stunt >= 0 ? 0.9 : this.bruised ? 0.1 : 0.7
    r.pose = this.stunt >= 0 ? (STUNTS[this.stunt]?.pose ?? 'limp') : this.bruised ? 'limp' : 'fly'
    const head = this.w.doll.head
    head.mood = this.hurtLeft > 0 ? 'hurt' : this.stunt >= 0 ? 'smug' : speed > 9 ? 'scream' : this.settled > 0.4 ? 'out' : 'calm'
    if (speed > 15 && !sound.screaming && this.hurtLeft <= 0 && Math.random() < dt * 1.6) sound.scream(1.6 + Math.random())

    this.settled = speed < still && !r.gripping && (this.strolling || !this.waiting) ? this.settled + game : 0
    // riding round on the airship is not a claim
    this.quiet = this.claim.lines.length !== this.lines || r.gripping || this.waiting ? 0 : this.quiet + game
    this.lines = this.claim.lines.length
    if (this.strolling) {
      const at = this.rise.find(this.w, this.blasts, this.settled, this.quiet, keen)
      if (at) this.up(at, Math.PI - rig.yaw, true)
      else if (at === null) this.quiet = 0
      return
    }
    if (this.settled > 1.7 || (this.quiet > PATIENCE && this.air < 6) || this.quiet > PATIENCE * 2 || this.time > TIME_LIMIT || c.file) this.finish()
  }

  /** What they will look like when this has been settled. Nothing heals on a walk. */
  private get worn(): Wear {
    return weather(this.wear, this.claim.hurt, this.gear.soft, this.strolling ? 0 : undefined)
  }
  private up(at: THREE.Vector3, yaw: number, lying: boolean): void {
    const { walker, sound } = this.w
    walker.start(at, yaw, lying)
    this.foot = new OnFoot(this.w, this.gear, () => this.worn, this.hook, {
      crash: (part, t, speed, v) => this.barge(part, t, speed, v),
      topple: (v, bruised) => this.topple(v, bruised),
      push: (t) => this.blame.push(t),
      smack: target => smack(this, this.w, target),
      thrown: (t, speed) => {
        this.blame.on(t, true)
        this.first(t, speed)
        this.write(this.claim.knockOn(t, speed, t.name), new THREE.Vector3().copy(t.body.translation()), speed)
      },
    })
    if (lying) this.foot.doorway.pass.resume(this.w.doll.carryingLeft)
    this.stunt = -1
    this.air = this.quiet = this.settled = 0
    this.loft.land()
    if (lying) sound.play('flop')
  }
  private topple(v: THREE.Vector3, bruised = true): void {
    this.rise.cancel()
    if (!this.foot) return
    const { walker, ragdoll: r } = this.w
    if (this.foot.drive.car) this.w.town.takeWheel(null)
    this.foot.drive.stop()
    this.foot.stopGestures()
    this.foot.mowing.stop()
    this.foot.doorway.stop()
    this.foot = null
    const spin = walker.flips.spin
    walker.stop()
    r.pose = bruised ? 'limp' : 'fly'
    r.launch(v, spin)
    this.bruised = bruised
    this.running = true
    this.settled = this.quiet = this.air = 0
  }
  /** Whatever comes next happens to a body, not to somebody standing there. */
  flatten(): void {
    this.topple(this.w.walker.vel.clone())
  }
  private barge(part: Limb['part'], t: Thing, speed: number, v: THREE.Vector3): number {
    const limb = this.w.ragdoll.limbs[part]
    limb.before.copy(v)
    return this.crash(limb, t, speed)
  }

  /** Once per fling: Gary takes it personally. */
  private explodeSelf(c: Controls): void {
    const { ragdoll: r, rig, doll } = this.w, at = r.position(new THREE.Vector3()), to = steer(c.x, c.y || (c.x ? 0 : 1), rig.yaw)
    this.tantrums--
    this.nerve = 100
    r.release()
    blast(this, at.clone().setY(at.y - 0.8), 0.45, 0.95)
    r.shove(V.set(to.x * 9, 10, to.z * 9), 2)
    this.settled = 0
    this.stop = 0.09
    doll.head.mood = 'scream'
    this.pay('Tantrum', 500)
  }

  /** The sling allows volleys. On a walk, let the victim get back
   * on their feet and take a few steps before the next swing. */
  get canSlap(): boolean {
    if (this.done) return false
    if (!this.strolling) return true
    return !!this.foot && !this.foot.drive.car && !this.foot.drive.busy &&
      !this.w.walker.recovering && !this.rise.protected
  }

  /** Somebody would like a word, and it is a short word. */
  slap(how: string, dir: THREE.Vector3, hard: boolean): void {
    if (!this.canSlap) return
    this.flatten()
    const { ragdoll: r, particles, rig, doll } = this.w, at = r.position(new THREE.Vector3())
    r.release()
    if (this.strolling) this.rise.knock(r, dir, hard)
    else r.shove(V.set(dir.x * 7, hard ? 9 : 6.5, dir.z * 7), 2.5)
    this.slaps++
    this.bruised = true
    this.settled = 0
    this.hurtLeft = 0.45
    this.stop = 0.06
    this.nerve = Math.min(100, this.nerve + 25)
    rig.kick(0.7)
    doll.patch('head')
    particles.burst('star', at, { n: 14, speed: 6, size: 0.12, life: 0.7, color: [0xf2c23a, 0xffe9b0, 0xe8792a] })
    this.write(this.claim.knockOn({ id: -10000 - this.slaps, name: how, cover: 'people', value: 900 }, 10), at, 10)
  }
  throwOut(v: THREE.Vector3, text: string, amount: number): void {
    if (this.done) return
    this.flatten()
    this.w.ragdoll.release()
    this.w.ragdoll.launch(v)
    this.w.rig.yaw = Math.atan2(v.x, -v.z)
    this.settled = 0
    this.stop = 0.08
    this.bonus(text, amount)
  }
  teleport(to: THREE.Vector3, v: THREE.Vector3): void {
    if (this.done) return
    this.flatten()
    const { ragdoll: r, rig } = this.w
    r.release()
    r.move(to)
    r.launch(v)
    rig.yaw = Math.atan2(v.x, -v.z)
    rig.jump(to)
    this.settled = 0
  }
  updraught(at: THREE.Vector3, radius: number, speed: number): void {
    if (this.done || this.foot?.drive.car || this.w.ragdoll.position(V).distanceTo(at) > radius) return
    this.flatten()
    this.w.ragdoll.shove(W.set(0, speed, 0), 2)
    this.settled = 0
  }
  /** Only while nothing else has hold of you. */
  blow(dv: THREE.Vector3): void {
    if (!this.done && !this.foot && this.air > 0.15 && !this.w.ragdoll.gripping) this.w.ragdoll.shove(dv)
  }
  bonus(text: string, amount: number): void {
    if (!this.done && !this.blame.aside) this.pay(text, amount)
  }
  /** Something that only pays once. Says what it came to, so that it can be paid at once. */
  find(text: string, amount: number): number {
    const before = this.claim.total
    this.pay(text, amount)
    const paid = this.claim.total - before
    this.advance += paid
    return paid
  }

  /** Through the window and into somebody's evening. */
  private visit(at: THREE.Vector3): void {
    // Reaching through for the far handle must not pay for a visit or
    // spring a room's surprise before the player actually walks in.
    if (this.foot?.doorway.drawingShut) return
    const room = this.w.town.visit(at)
    if (!room) return
    this.rooms++
    if (!this.foot && this.slowRest <= 0) this.linger(0.4)
    const visit = this.foot && !this.foot.drive.car ? `Visit · ${room.name}` : undefined
    this.write(this.claim.knockOn({ id: room.id, name: room.name, cover: 'contents', value: room.room.value / 0.6 }, 10, visit), room.at.clone(), 10)
  }

  /** A building came down, and it was not an accident. Well, it was. */
  collapse(what: Insured, at: THREE.Vector3): void {
    this.w.rig.kick(1.2)
    // an accident, but somebody else's
    if (this.blame.aside) return
    this.felled++
    this.mark('demolition')
    if (this.felled > 1) this.mark('dominoes')
    this.linger(1)
    this.write(this.claim.knockOn(what, 12), at, 12)
  }

  smashed(what: Insured, at: THREE.Vector3): void {
    if (!this.done && !this.blame.aside) this.write(this.claim.knockOn(what, 6), at.clone(), 6)
  }
  wreck(things: readonly Thing[], at: THREE.Vector3): void {
    for (const t of things) if (!t.knocked) {
      // Thrown guests and cargo can start the next collision themselves.
      this.blame.on(t, !this.blame.aside)
      t.knocked = true
      if (!this.blame.aside) this.write(this.claim.knockOn(t, 6), at, 6)
    }
  }

  /** Before each physics step. */
  step(h: number): void {
    const r = this.w.ragdoll
    if (!this.done && (this.hook.active || this.hook.lines.length)) this.hook.step(h)
    if (this.foot) {
      if (this.done) return
      this.foot.step(h)
      return
    }
    r.flex(h)
    if (!this.bruised && this.stunt < 0) {
      r.velocity(UP)
      if (UP.lengthSq() > 25) {
        UP.normalize()
        FRONT.set(0, -1, 0)
        r.steer(UP, FRONT, 1, h)
      }
    }
  }

  /** Share availability with the control hints and touch buttons. */
  get canFlop(): boolean { return !this.rise.punched && this.nerve >= FLOP_COST * this.perks.flop && !this.w.ragdoll.gripping }
  get canTantrum(): boolean { return this.tantrums > 0 && this.bruised }
  get canGrab(): boolean { return !!this.w.ragdoll.gripping || this.nerve > 6 }
  canPose = false

  private grip(want: boolean, dt: number): void {
    const { ragdoll: r, sound } = this.w, held = r.gripping
    if (want && !held && this.canGrab) {
      const t = r.grab()
      if (t) {
        sound.play('grab')
        this.blame.on(t, true)
        this.gripTime = 0
        if (t.spec.mark) this.mark(t.spec.mark)
        if (t.name === 'Company airship') this.mark('blimp')
      }
    } else if (held) {
      this.gripTime += dt
      this.nerve = Math.max(0, this.nerve - dt * 9)
      this.settled = 0
      if (held.name === 'The number 9 tram' && this.gripTime >= 3) this.mark('tram')
      // it may have driven off the end of the road, with them on it
      if (!want || this.nerve <= 0 || held.state === 'gone') {
        r.release()
        if (this.gripTime > 0.8) this.pay(`Clung to ${held.name}, ${this.gripTime.toFixed(1)} s`, this.gripTime * 180)
      }
    }
  }

  private strike(want: number, speed: number, dt: number): void {
    this.canPose = speed > 5 && this.hurtLeft <= 0
    const can = want >= 0 && this.canPose
    if (can && this.stunt === want) {
      this.stuntTime += dt
      this.stuntPay += dt * (60 + speed * 11)
      return
    }
    if (this.stunt >= 0) this.cashStunt()
    if (can) {
      this.stunt = want
      this.stuntTime = this.stuntPay = 0
    }
  }
  private cashStunt(): void {
    const s = STUNTS[this.stunt]
    if (s && this.stuntTime > 0.45) this.pay(`${s.name}, held ${this.stuntTime.toFixed(1)} s`, this.stuntPay)
    this.stunt = -1
  }
  private pay(text: string, amount: number): void {
    this.w.announce(this.claim.feat(text, amount), this.w.ragdoll.position(new THREE.Vector3()))
  }

  finish(): void {
    if (this.done) return
    this.hook.finish()
    if (this.stunt >= 0) this.cashStunt()
    this.w.ragdoll.release()
    this.claimSeat = this.foot?.sitting
    this.foot?.drive.stop()
    this.foot?.stopGestures()
    this.foot?.mowing.stop()
    this.foot?.doorway.stop()
    // The claim still shows the seated player. Keep limbs clear of the
    // cushion or car until the next round takes the occupant away.
    if (this.foot?.drive.car) this.w.town.takeWheel(null)
    else if (!this.claimSeat) this.w.walker.stop()
    const d = this.distance()
    if (d > 20 && !this.strolling) this.claim.feat(`Unplanned travel, ${Math.round(d)} m`, Math.round(d) * 8)
    this.done = true
    this.slow = 1
    this.w.doll.head.mood = this.foot ? 'smug' : 'out'
  }

  /** Every contact the physics engine reports ends up here. */
  hit(a: Owner, b: Owner, speed: number, contact?: Contact): void {
    if (this.done) return
    if (a.kind === 'zone' || b.kind === 'zone') {
      const zone = a.kind === 'zone' ? a.zone : b.kind === 'zone' ? b.zone : null
      if (zone && (a.kind === 'limb' || b.kind === 'limb')) zone.onEnter()
      return
    }
    if (a.kind === 'limb' && b.kind === 'thing') this.crash(a.limb, b.thing, speed)
    else if (b.kind === 'limb' && a.kind === 'thing') this.crash(b.limb, a.thing, speed)
    else if (a.kind === 'thing' && b.kind === 'thing') {
      // settled before either of them reacts, or it depends on who is asked first
      const mine = this.blame.touch(a.thing, b.thing)
      this.blame.during(mine, () => {
        this.knock(a.thing, b.thing, speed, contact)
        this.knock(b.thing, a.thing, speed, contact)
      })
    }
  }

  /** Returns the share of its speed the body keeps. */
  private crash(limb: Limb, t: Thing, speed: number): number {
    if (t.state === 'gone') return 1
    this.blame.on(t, true)
    const at = V.copy(limb.body.translation() as THREE.Vector3).clone(), { sound, particles, rig, ragdoll } = this.w
    if (t.brittle) {
      if (speed < 2) return 1
      this.shatter(t, limb.before)
      if (t.spec.solidGlass) ragdoll.carryOn(0.94)
      else ragdoll.scale(0.94)
      this.write(this.claim.impact(limb.part, t, Math.max(speed, 9)), at, speed)
      return 0.94
    }
    const keep = t.spec.onStrike?.(t, { at, v: limb.before.clone(), speed, by: null, limbMass: limb.mass }) ?? 0
    if (keep > 0) ragdoll.carryOn(keep)
    if (t.spec.spring && this.falling > 2.5 && this.springRest <= 0) {
      this.springRest = 0.35
      this.settled = 0
      // all of them at once, whichever limb got there first
      ragdoll.shove(new THREE.Vector3(0, Math.min(24, this.falling * t.spec.spring) - ragdoll.velocity(W).y, 0), 1)
    }
    const push = speed * Math.min(limb.mass * BACKING, ragdoll.mass)
    const wasHome = t.state === 'home'
    if (wasHome && (t.spec.nature === 'bolted' || t.spec.nature === 'moved') && push > (t.spec.grip ?? 40)) {
      t.loosen()
      const share = push / (t.mass + limb.mass * BACKING)
      const v = W.copy(limb.before).normalize().multiplyScalar(Math.min(share, speed * 0.9))
      if (t.spec.nature === 'moved') v.add(t.before)
      v.y += share * 0.18
      t.body.setLinvel(v, true)
      t.body.setAngvel({ x: v.z * 0.7, y: (Math.random() - 0.5) * share, z: -v.x * 0.7 }, true)
      // bolts take some of the blow, the rest carries on
      limb.body.setLinvel(V.copy(limb.before).multiplyScalar(clamp(1 - t.mass / 260, 0.15, 0.8)), true)
    }
    if (speed > 2.5) {
      this.first(t, speed)
      if (t.spec.nature === 'fixed' && !t.spec.spring) {
        this.air = 0
        this.loft.land()
      }
      this.bruised = true
      if (this.stunt >= 0) this.cashStunt()
      this.nerve = Math.min(100, this.nerve + Math.min(16, speed * 0.8))
      const k = clamp(speed / 22)
      sound.play(speed > 13 ? 'crunch' : 'thud', { k: 0.35 + k * 0.8, at })
      if (speed > 6) {
        sound.hush()
        this.hurtLeft = 0.35 + k * 0.5
        rig.kick(0.25 + k * 0.9)
        // several limbs often land in the same instant; one burst is enough
        if (this.burstRest <= 0) {
          this.burstRest = 0.12
          particles.burst('star', at, { n: Math.round(3 + k * 8), speed: 4 + speed * 0.25, size: 0.08 + k * 0.06, life: 0.7, color: [0xf2c23a, 0xffe9b0, 0xe8792a] })
          this.debris(t, at, 0.4 + k)
        }
      }
      if (speed > 17 && this.slowRest <= 0) {
        this.linger(clamp(speed / 48, 0.46, 0.82))
        this.stop = 0.07
      }
      if (speed > 12 && this.w.doll.carrying) {
        this.w.doll.carrying = false
        particles.burst('paper', at, { n: 34, speed: 6, size: 0.1, life: 4, color: [0xf5efe0, 0xf5efe0, 0xf2dfa8] })
        sound.play('paper')
        if (this.extras.has('bomb')) this.explode(at, 0.75)
      }
    }
    this.write(this.claim.impact(limb.part, t, speed), at, speed)
    this.aid(limb, at)
    return keep
  }

  /** First aid arrives at once. It has to: there is another wall coming. */
  private aid(limb: Limb, at: THREE.Vector3): void {
    const stage = stageOf(this.worn[limb.part])
    if (!this.w.doll.patch(limb.part, stage)) return
    this.w.sound.play('paper')
    this.w.particles.burst('puff', at, { n: 5, speed: 2.4, size: 0.2, life: 0.6, color: 0xf4ecdc })
    this.w.particles.burst('paper', at, { n: 7, speed: 4, size: 0.12, life: 1.6, color: [0xf4ecdc, 0xddd0ba] })
  }

  /** One object hits another. Only counts if the player started it. */
  private knock(t: Thing, by: Thing, speed: number, contact?: Contact): void {
    if (speed < 2.5 || t.state === 'gone') return
    // A walk can last for hours. A delivery van nudging a cart into the fuse
    // boxes mustn't bring the hotel down on somebody exploring upstairs.
    // Their own crashes and impacts on a car they're driving still count.
    if (this.strolling && this.blame.aside && t !== this.foot?.drive.car && by !== this.foot?.drive.car
      && (t.cover === 'hazard' || t.spec.touchy !== undefined || t.spec.burning || t.spec.nature === 'fixed' || t.spec.tally?.what === 'doors')) return
    if (t.spec.onStrike && speed > 4) {
      // Give traffic its share of the collision before either vehicle
      // sheds a part. Detached panels inherit the speed of their parent.
      if (contact && t.spec.axles && by.spec.axles && by.moving) dislodge(t, by, speed, contact)
      const at = contact && t.spec.axles ? contact.at.clone() : new THREE.Vector3().copy((by.spec.nature === 'fixed' ? t : by).body.translation() as THREE.Vector3)
      const keep = t.spec.onStrike(t, { at, v: by.before.clone(), speed, by, contact })
      if (keep > 0) by.body.setLinvel(W.copy(by.before).multiplyScalar(keep), true)
    }
    if (t.spec.nature === 'fixed' || t.spec.rubble || (by.state === 'home' && !by.moving)) return
    this.blame.on(t, !this.blame.aside)
    const at = new THREE.Vector3().copy(t.body.translation() as THREE.Vector3)
    if (t.brittle) this.shatter(t, by.before)
    else {
      if (!dislodge(t, by, speed, contact)) return
      if (!t.knocked) this.debris(t, at, 0.7)
      this.first(t, speed)
      this.w.sound.play('thud', { k: clamp(speed / 14, 0.15, 0.8), at })
    }
    if (!this.blame.aside) this.write(this.claim.knockOn(t, speed), at, speed * 0.5)
  }

  /** Something is still on its way down, or about to go up. */
  private get waiting(): boolean {
    return this.w.town.busy || this.lit.burning
  }

  first(t: Thing, speed: number): void {
    // brushing past it is not enough, and does not use it up either
    if (t.knocked || speed < (t.spec.touchy ?? 0)) return
    t.knocked = true
    if (t.spec.tally && !this.blame.aside) this.counted[t.spec.tally.what].add(t.spec.tally.id)
    if (t.spec.mark) this.mark(t.spec.mark)
    t.spec.onKnock?.(t, speed)
  }

  shatter(t: Thing, v: THREE.Vector3): void {
    if (t.state === 'gone') return
    this.first(t, 10)
    const at = new THREE.Vector3().copy(t.body.translation() as THREE.Vector3)
    const d = t.spec.debris
    if (d) this.w.particles.burst(d.bit, at, { n: d.n ?? 14, speed: 4, size: d.bit === 'paper' ? 0.2 : 0.17, life: d.bit === 'leaf' ? 4.5 : d.bit === 'paper' ? 3 : 1.5, color: d.color, spread: 1.1, push: { x: v.x * 0.45, y: v.y * 0.3, z: v.z * 0.45 } })
    this.w.sound.play(d?.bit === 'paper' ? 'paper' : 'glass', { at })
    t.remove()
    this.w.rig.kick(0.4)
  }

  private debris(t: Thing, at: THREE.Vector3, k: number): void {
    const d = t.spec.debris
    if (d) this.w.particles.burst(d.bit, at, { n: Math.round((d.n ?? 10) * k), speed: 5, size: d.bit === 'puff' ? 0.3 : 0.1, life: d.bit === 'leaf' ? 4.5 : d.bit === 'paper' ? 3 : 1.2, color: d.color, spread: 0.4 })
  }

  bruise(): void {
    this.bruised = true
  }
  linger(seconds: number): void {
    this.slowLeft = seconds
    this.slowRest = 3.2
  }

  write(line: Line | null, at: THREE.Vector3, speed: number): void {
    if (line?.linked && !this.strolling) {
      for (const a of CHAIN_AWARDS) if (a.links > this.awarded && this.claim.bestChain >= a.links) {
        this.awarded = a.links
        this.pay(a.name, a.pay)
      }
    }
    if (line && line.amount >= 40 && speed > 1) this.w.announce(line, at)
  }

  private runBlasts(dt: number): void {
    this.lit.update(dt, (t) => this.blame.during(this.blame.mine(t), () => this.first(t, 99)))
    // one at a time, however many chains have met
    this.hush -= dt
    const b = this.hush > 0 ? undefined : this.blasts.shift()
    if (!b) return
    this.hush = 0.22
    this.blame.during(b.mine, () => blast(this, b.at, b.power))
  }
}
