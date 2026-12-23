import * as THREE from 'three'
import { Blame, Loft } from './blame.ts'
import type { Doll } from '../actor/doll.ts'
import { STUNTS } from '../actor/pose.ts'
import type { Ragdoll } from '../actor/ragdoll.ts'
import type { Sound } from '../audio/sound.ts'
import type { Controls } from '../core/input.ts'
import { clamp } from '../core/math.ts'
import type { Particles } from '../gfx/particles.ts'
import { GRAVITY, type Limb, type Owner, type Physics } from '../physics/physics.ts'
import { Lit } from './lit.ts'
import type { Thing } from '../physics/thing.ts'
import { Claim, type Insured, type Line } from '../rules/claim.ts'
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
/** Share of a blast's reach within which it sets other things off. */
const SPARK = 0.72

export interface FlingWorld {
  physics: Physics
  doll: Doll
  ragdoll: Ragdoll
  particles: Particles
  sound: Sound
  rig: Rig
  town: Town
  /** Tell the player about a line on the claim. */
  announce: (line: Line, at: THREE.Vector3) => void
  /** Something worth stepping back for. */
  spectacle: (at: THREE.Vector3, size: number, seconds: number) => void
}

/** From letting go of the tape to lying still. Turns physical contact into paperwork. */
export class Fling {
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
  private blasted = 0
  private readonly lit: Lit
  private slaps = 0
  private readonly counted = { doors: new Set<number>(), signs: new Set<number>() }
  private readonly perks: Perks
  private readonly wear: Wear
  private readonly gear: Gear
  private readonly extras: ReadonlySet<Extra['id']>
  private quiet = 0
  private lines = 0
  private boom = { heat: 0, at: new THREE.Vector3() }
  private stop = 0
  private air = 0
  private readonly loft = new Loft()
  private springRest = 0
  /** Metres per second downwards, as of the last frame. */
  private falling = 0
  /** Paid out before the claim form: secrets. */
  advance = 0
  readonly blame = new Blame()
  private readonly start = new THREE.Vector3()
  private readonly w: FlingWorld
  private bruised = false
  private slowLeft = 0
  private slowRest = 0
  private hurtLeft = 0
  private burstRest = 0
  private stunt = -1
  private stuntTime = 0
  private stuntPay = 0
  private gripTime = 0
  private readonly blasts: { at: THREE.Vector3; power: number; mine: boolean }[] = []
  /** Seconds before the next bang may go. */
  private hush = 0

  constructor(w: FlingWorld, o: { dir: THREE.Vector3; speed: number; perks: Perks; wear: Wear; gear: Gear; extras: ReadonlySet<Extra['id']> }) {
    this.w = w
    this.claim = new Claim(o.wear)
    this.perks = o.perks
    this.lit = new Lit(w.particles, w.sound)
    this.wear = o.wear
    this.gear = o.gear
    this.extras = o.extras
    w.town.brace(o.gear.breach)
    this.tantrums = o.perks.tantrums + o.gear.tantrums + (o.extras.has('rage') ? 1 : 0)
    w.ragdoll.position(this.start)
    w.ragdoll.pose = 'fly'
    w.ragdoll.launch(V.copy(o.dir).multiplyScalar(o.speed))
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
    const { ragdoll: r, rig, sound } = this.w, game = dt * this.slow
    this.time += game
    this.claim.tick(game)
    this.slowLeft -= dt
    this.slowRest -= dt
    this.slow += ((this.slowLeft > 0 ? 0.22 : 1) - this.slow) * (1 - Math.exp(-(this.slowLeft > 0 ? 30 : 7) * dt))
    if (this.stop > 0) {
      this.stop -= dt
      this.slow = 0.03
    }
    this.hurtLeft -= game
    this.burstRest -= game
    this.runBlasts(game)

    r.position(V)
    this.topHeight = Math.max(this.topHeight, V.y)
    this.air += game
    this.visit(V)
    const speed = r.velocity(W).length()
    this.falling = -W.y
    this.loft.step(W.y, game)
    this.springRest -= game

    // steering in the air: enough to pick a window, not enough to be a bird
    if (c.x || c.y) {
      const k = (this.bruised ? 3.5 : 7) * this.gear.steer * game, s = Math.sin(rig.yaw), q = Math.cos(rig.yaw)
      r.shove(V.set((c.x * q + c.y * s) * k, 0, (c.x * s - c.y * q) * k))
    }
    if (this.gear.glide && speed > 6 && !r.gripping) r.shove(V.set(0, GRAVITY * this.gear.glide * game, 0))
    if (c.flop && this.nerve >= FLOP_COST * this.perks.flop && !r.gripping) {
      this.nerve -= FLOP_COST * this.perks.flop
      const s = Math.sin(rig.yaw), q = Math.cos(rig.yaw), y = c.y || (c.x ? 0 : 1)
      r.shove(V.set((c.x * q + y * s) * 5, this.settled > 0.05 || speed < 6 ? 7 : 4.6, (c.x * s - y * q) * 5).multiplyScalar(this.gear.spring), 1.4)
      sound.play('flop')
      this.w.particles.burst('puff', r.position(new THREE.Vector3()), { n: 6, speed: 2.4, size: 0.16, life: 0.5, color: 0xf5e6cf })
      this.settled = 0
    }
    if (c.tantrum && this.tantrums > 0 && this.bruised) this.explodeSelf(c)
    this.grip(c.grab, game)
    this.strike(c.stunt, speed, game)

    r.tone = r.gripping ? 0.35 : this.hurtLeft > 0 ? 0.02 : this.stunt >= 0 ? 0.9 : this.bruised ? 0.1 : 0.7
    r.pose = this.stunt >= 0 ? (STUNTS[this.stunt]?.pose ?? 'limp') : this.bruised ? 'limp' : 'fly'
    const head = this.w.doll.head
    head.mood = this.hurtLeft > 0 ? 'hurt' : this.stunt >= 0 ? 'smug' : speed > 9 ? 'scream' : this.settled > 0.4 ? 'out' : 'calm'
    if (speed > 15 && !sound.screaming && this.hurtLeft <= 0 && Math.random() < dt * 1.6) sound.scream(1.6 + Math.random())

    this.settled = speed < 0.9 && !r.gripping && !this.waiting ? this.settled + game : 0
    // riding round on the airship is not a claim
    this.quiet = this.claim.lines.length !== this.lines || r.gripping || this.waiting ? 0 : this.quiet + game
    this.lines = this.claim.lines.length
    this.boom.heat = Math.max(0, this.boom.heat - game * 0.5)
    if (this.settled > 1.7 || (this.quiet > PATIENCE && this.air < 6) || this.quiet > PATIENCE * 2 || this.time > TIME_LIMIT || c.file) this.finish()
  }

  /** Once per fling: Gary takes it personally. */
  private explodeSelf(c: Controls): void {
    const { ragdoll: r, rig, doll } = this.w, at = r.position(new THREE.Vector3()), s = Math.sin(rig.yaw), q = Math.cos(rig.yaw), y = c.y || (c.x ? 0 : 1)
    this.tantrums--
    this.nerve = 100
    r.release()
    this.blast(at.clone().setY(at.y - 0.8), 0.45, 0.95)
    r.shove(V.set((c.x * q + y * s) * 9, 10, (c.x * s - y * q) * 9), 2)
    this.settled = 0
    this.stop = 0.09
    doll.head.mood = 'scream'
    this.pay('Tantrum', 500)
  }

  /** Somebody would like a word, and it is a short word. */
  slap(how: string, dir: THREE.Vector3, hard: boolean): void {
    if (this.done) return
    const { ragdoll: r, particles, rig, doll } = this.w, at = r.position(new THREE.Vector3())
    r.release()
    r.shove(V.set(dir.x * 7, hard ? 9 : 6.5, dir.z * 7), 2.5)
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
    this.w.ragdoll.release()
    this.w.ragdoll.launch(v)
    this.w.rig.yaw = Math.atan2(v.x, -v.z)
    this.settled = 0
    this.stop = 0.08
    this.bonus(text, amount)
  }
  teleport(to: THREE.Vector3, v: THREE.Vector3): void {
    if (this.done) return
    const { ragdoll: r, rig } = this.w
    r.release()
    r.move(to)
    r.launch(v)
    rig.yaw = Math.atan2(v.x, -v.z)
    rig.jump(to)
    this.settled = 0
  }
  updraught(at: THREE.Vector3, radius: number, speed: number): void {
    if (this.done || this.w.ragdoll.position(V).distanceTo(at) > radius) return
    this.w.ragdoll.shove(W.set(0, speed, 0), 2)
    this.settled = 0
  }
  /** Only while nothing else has hold of you. */
  blow(dv: THREE.Vector3): void {
    if (!this.done && this.air > 0.15 && !this.w.ragdoll.gripping) this.w.ragdoll.shove(dv)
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
    const room = this.w.town.visit(at)
    if (!room) return
    this.rooms++
    this.slowRest = Math.max(this.slowRest, 0)
    if (this.slowRest <= 0) this.linger(0.4)
    this.write(this.claim.knockOn({ id: room.id, name: room.name, cover: 'contents', value: room.room.value / 0.6 }, 10), room.at.clone(), 10)
  }

  /** A building came down, and it was not an accident. Well, it was. */
  collapse(what: Insured, at: THREE.Vector3): void {
    this.felled++
    this.mark('demolition')
    if (this.felled > 1) this.mark('dominoes')
    this.w.rig.kick(1.2)
    this.linger(1)
    this.write(this.claim.knockOn(what, 12), at, 12)
  }

  smashed(what: Insured, at: THREE.Vector3): void {
    if (!this.done && !this.blame.aside) this.write(this.claim.knockOn(what, 6), at.clone(), 6)
  }
  wreck(things: readonly Thing[], at: THREE.Vector3): void {
    for (const t of things) if (!t.knocked) {
      t.knocked = true
      this.write(this.claim.knockOn(t, 6), at, 6)
    }
  }

  /** Before each physics step. */
  step(h: number): void {
    const r = this.w.ragdoll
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

  private grip(want: boolean, dt: number): void {
    const { ragdoll: r, sound } = this.w, held = r.gripping
    if (want && !held && this.nerve > 6) {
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
      if (!want || this.nerve <= 0) {
        r.release()
        if (this.gripTime > 0.8) this.pay(`Clung to ${held.name}, ${this.gripTime.toFixed(1)} s`, this.gripTime * 180)
      }
    }
  }

  private strike(want: number, speed: number, dt: number): void {
    const can = want >= 0 && speed > 5 && this.hurtLeft <= 0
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
    this.w.announce(this.claim.feat(text, Math.round(amount / 5) * 5), this.w.ragdoll.position(new THREE.Vector3()))
  }

  finish(): void {
    if (this.done) return
    if (this.stunt >= 0) this.cashStunt()
    this.w.ragdoll.release()
    const d = this.distance()
    if (d > 20) this.claim.feat(`Unplanned travel, ${Math.round(d)} m`, Math.round(d) * 8)
    this.done = true
    this.slow = 1
    this.w.doll.head.mood = 'out'
  }

  /** Every contact the physics engine reports ends up here. */
  hit(a: Owner, b: Owner, speed: number): void {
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
      const mine = this.blame.started(a.thing) || this.blame.started(b.thing)
      this.blame.during(mine, () => {
        this.knock(a.thing, b.thing, speed)
        this.knock(b.thing, a.thing, speed)
      })
    }
  }

  private crash(limb: Limb, t: Thing, speed: number): void {
    if (t.state === 'gone') return
    this.blame.on(t, true)
    const at = V.copy(limb.body.translation() as THREE.Vector3).clone(), { sound, particles, rig, ragdoll } = this.w
    if (t.brittle) {
      if (speed < 2) return
      this.shatter(t, limb.before)
      ragdoll.scale(0.94)
      this.write(this.claim.impact(limb.part, t, Math.max(speed, 9)), at, speed)
      return
    }
    const keep = t.spec.onStrike?.(t, { at, v: limb.before.clone(), speed, by: null }) ?? 0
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
        this.linger(0.55)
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
  }

  /** First aid arrives at once. It has to: there is another wall coming. */
  private aid(limb: Limb, at: THREE.Vector3): void {
    const stage = stageOf(weather(this.wear, this.claim.hurt, this.gear.soft)[limb.part])
    if (!this.w.doll.patch(limb.part, stage)) return
    this.w.sound.play('paper')
    this.w.particles.burst('puff', at, { n: 5, speed: 2.4, size: 0.2, life: 0.6, color: 0xf4ecdc })
    this.w.particles.burst('paper', at, { n: 7, speed: 4, size: 0.12, life: 1.6, color: [0xf4ecdc, 0xddd0ba] })
  }

  /** One object hits another. Only counts if the player started it. */
  private knock(t: Thing, by: Thing, speed: number): void {
    if (speed < 2.5 || t.state === 'gone') return
    if (t.spec.onStrike && speed > 4) {
      const keep = t.spec.onStrike(t, { at: new THREE.Vector3().copy((by.spec.nature === 'fixed' ? t : by).body.translation() as THREE.Vector3), v: by.before.clone(), speed, by })
      if (keep > 0) by.body.setLinvel(W.copy(by.before).multiplyScalar(keep), true)
    }
    if (t.spec.nature === 'fixed' || t.spec.rubble || (by.state === 'home' && !by.moving)) return
    this.blame.on(t, !this.blame.aside)
    const at = new THREE.Vector3().copy(t.body.translation() as THREE.Vector3)
    if (t.brittle) this.shatter(t, by.before)
    else {
      if (t.state === 'home' && (t.spec.nature === 'bolted' || t.spec.nature === 'moved')) {
        if (speed * by.mass < (t.spec.grip ?? 40)) return
        t.loosen()
        t.body.setLinvel(W.copy(by.before).multiplyScalar(clamp(by.mass / (by.mass + t.mass), 0.1, 0.8)), true)
      }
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

  private first(t: Thing, speed: number): void {
    // brushing past it is not enough, and does not use it up either
    if (t.knocked || speed < (t.spec.touchy ?? 0)) return
    t.knocked = true
    if (t.spec.tally && !this.blame.aside) this.counted[t.spec.tally.what].add(t.spec.tally.id)
    if (t.spec.mark) this.mark(t.spec.mark)
    t.spec.onKnock?.(t, speed)
  }

  private shatter(t: Thing, v: THREE.Vector3): void {
    if (t.state === 'gone') return
    this.first(t, 10)
    const at = new THREE.Vector3().copy(t.body.translation() as THREE.Vector3)
    const d = t.spec.debris
    if (d) this.w.particles.burst(d.bit, at, { n: d.n ?? 14, speed: 4, size: d.bit === 'paper' ? 0.2 : 0.17, life: d.bit === 'paper' ? 3 : 1.5, color: d.color, spread: 1.1, push: { x: v.x * 0.45, y: v.y * 0.3, z: v.z * 0.45 } })
    this.w.sound.play(d?.bit === 'paper' ? 'paper' : 'glass', { at })
    t.remove()
    this.w.rig.kick(0.4)
  }

  private debris(t: Thing, at: THREE.Vector3, k: number): void {
    const d = t.spec.debris
    if (d) this.w.particles.burst(d.bit, at, { n: Math.round((d.n ?? 10) * k), speed: 5, size: d.bit === 'puff' ? 0.3 : 0.1, life: d.bit === 'paper' ? 3 : 1.2, color: d.color, spread: 0.4 })
  }

  private linger(seconds: number): void {
    this.slowLeft = seconds
    this.slowRest = 3.2
  }

  private write(line: Line | null, at: THREE.Vector3, speed: number): void {
    if (line && line.amount >= 40 && speed > 1) this.w.announce(line, at)
  }

  private runBlasts(dt: number): void {
    this.lit.update(dt, (t) => this.blame.during(this.blame.mine(t), () => this.first(t, 99)))
    // one at a time, however many chains have met
    this.hush -= dt
    const b = this.hush > 0 ? undefined : this.blasts.shift()
    if (!b) return
    this.hush = 0.22
    this.blame.during(b.mine, () => this.blast(b.at, b.power))
  }

  /** `wreck` is what it does to buildings, which can take more or less than people can. */
  private blast(at: THREE.Vector3, power: number, wreck = power): void {
    const { particles: p, sound, rig, ragdoll: r, physics } = this.w, radius = 5 + 11 * power
    if (!this.blame.aside) this.blasted++
    sound.play('boom', { k: 0.65 + power * 0.35, at })
    rig.kick(power * clamp(1.5 - r.position(V).distanceTo(at) / 50, 0.2, 1))
    this.w.town.blast(at, Math.max(radius, 9), wreck)
    // one bang is a bang; two is an occasion
    this.boom.heat += power
    if (this.boom.heat > 1) this.w.spectacle(at.clone(), 8 + 10 * power, 2.6)
    p.burst('puff', at, { n: Math.round(34 * power + 8), speed: 9 * power + 3, size: 0.8 * power + 0.25, life: 1.3, color: power > 0.8 ? [0xf2a03a, 0x6a5a70, 0xe8602a, 0x8a7a88] : [0xe8792a, 0xfbe9cf, 0xf5c08a] })
    p.burst('star', at, { n: Math.round(70 * power), speed: 17 * power + 4, size: 0.2, life: 1.7, color: [0xf2c23a, 0xe8505f, 0x5fc0d0, 0xf5efe0, 0x9f6fd0] })
    r.position(V)
    const reach = 1 - V.distanceTo(at) / radius
    if (reach > 0) {
      r.release()
      const dir = V.sub(at).normalize()
      r.shove(new THREE.Vector3(dir.x * 15, 13 + 7 * reach, dir.z * 15).multiplyScalar(power * (0.6 + reach * 0.5)), 3)
      this.bruised = true
      if (power > 0.8) this.linger(0.7)
    }
    for (const t of physics.things) {
      if (t.state === 'gone' || t.spec.nature === 'fixed') continue
      const pos = W.copy(t.body.translation() as THREE.Vector3), d = pos.distanceTo(at)
      // what is indoors is mostly behind a wall
      if (d > (t.cover === 'contents' || t.spec.indoors ? radius * 0.4 : radius) || d < 0.01) continue
      this.blame.on(t, !this.blame.aside)
      const k = (1 - d / radius) * power, out = pos.clone().sub(at).normalize()
      if (t.brittle) this.shatter(t, out.multiplyScalar(12))
      else {
        t.spec.onStrike?.(t, { at: pos.clone(), v: out.clone().multiplyScalar(12), speed: (1 - d / radius) * 38, by: null })
        t.loosen()
        const lift = clamp(90 / t.mass, 0.12, 1.4)
        t.body.setLinvel({ x: out.x * 16 * k * lift, y: (4 + 13 * k) * lift, z: out.z * 16 * k * lift }, true)
        t.body.setAngvel({ x: (Math.random() - 0.5) * 9 * lift, y: (Math.random() - 0.5) * 9 * lift, z: (Math.random() - 0.5) * 9 * lift }, true)
        if (t.spec.touchy === undefined) this.first(t, 6)
        else if (!t.knocked && d < radius * SPARK) this.lit.add(t, d)
      }
      // a blast touches everything at once, so each item is worth the minimum
      if (!this.blame.aside) this.write(this.claim.knockOn(t, 3), pos.clone(), 6)
    }
  }
}
