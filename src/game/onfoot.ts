import * as THREE from 'three'
import { PULL } from '../world/peal.ts'
import { gravel } from '../world/parkway.ts'
import { followStair, nearStair } from '../world/harbour/spiral.ts'
import { shallows, TIDE } from '../world/harbour/chart.ts'
import { TREAD, treadOf } from '../audio/tread.ts'
import { bounce } from '../physics/rebound.ts'
import { ExitWalk } from './exit-walk.ts'
import { closestFixture, Sitting } from './sitting.ts'
import type { Fixture } from '../world/fixtures.ts'
import { Doorway } from './doorway.ts'
import { atFoot } from './kick.ts'
import { Smack, type Contact } from './smack.ts'
import { Wave } from './wave.ts'
import { CarryPerson } from './carry-person.ts'
import { Drive } from './drive.ts'
import { Mowing } from './mowing.ts'
import { Refuel } from './refuel.ts'
import { OpenPanel } from './open-panel.ts'
import { PushCar } from './push-car.ts'
import { STUNTS } from '../actor/pose.ts'
import type { Controls } from '../core/input.ts'
import { clamp, steer } from '../core/math.ts'
import type { Zone } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Part } from '../rules/claim.ts'
import type { Gear } from '../rules/gear.ts'
import { stageOf, type Wear } from '../rules/wear.ts'
import type { FlingWorld } from './fling.ts'
import type { Grapple } from './grapple.ts'
import type { Encounters, Walker, Wish } from './walker.ts'

/** Metres per second it takes to go through a door, to knock furniture about, to upset anything that is bolted down, and to notice a wall. */
const DOOR = 5.3, CLUTTER = 4, BOLTS = 6, WALL = 7
const THROW = { on: 9.5, up: 5.2, run: .35 }
const V = new THREE.Vector3()

/** What the fling does about it. */
export interface Consequences {
  /** Billed like any other crash. Returns the share of its speed the body keeps. */
  crash(part: Part, t: Thing, speed: number, v: THREE.Vector3): number
  /** Off their feet and on their way, at `v`. */
  topple(v: THREE.Vector3, bruised: boolean): void
  /** Something has been shoved out of the way. */
  push(t: Thing): void
  smack(target: Contact): void
  thrown(t: Thing, speed: number): void
}

/** The part between getting off the sling and being hit by a tram. */
export class OnFoot implements Encounters {
  private readonly w: FlingWorld
  private readonly gear: Gear
  private readonly then: Consequences
  readonly smack = new Smack()
  readonly wave = new Wave()
  readonly hook: Grapple
  carry?: CarryPerson
  readonly drive: Drive
  readonly mowing: Mowing
  readonly panels: OpenPanel
  readonly fuel: Refuel
  readonly pushCar: PushCar
  readonly doorway: Doorway
  fixture?: Fixture
  sitting?: Sitting
  private readonly exitWalk: ExitWalk
  private looking = false
  stairHeading?: number
  private walk: Wish = { x: 0, z: 0, run: 0, pose: null, jump: false }
  private readonly me: Walker
  /** Seconds they go on looking sorry for themselves. */
  private sore = 0
  private peal = 0
  private pulling = false
  private queued = false
  private lastMat: Thing | null = null
  private hop?: { deck: Thing; drift: THREE.Vector3 }
  private checked = -Infinity
  private nearby = { wave: false, kick: false, pickup: false }

  /** Check the prompts a few times a second. The actual gesture always
   * checks again at the instant the hand or foot gets there. */
  get company(): typeof this.nearby | undefined {
    if (!this.me.grounded || !this.free) return
    const { physics, rig, town } = this.w
    if (physics.turn - this.checked >= (this.nearby.kick || this.nearby.wave || this.nearby.pickup ? 3 : 9)) {
      this.checked = physics.turn
      const { wave, kick, pickup } = town.life.company(this.me.pos, Math.PI - rig.heading)
      this.nearby = { wave: !!wave, kick, pickup: !!pickup && !this.smack.busy }
    }
    return this.nearby
  }

  private get free(): boolean {
    return !this.carry && !this.servicing && !this.drive.car && !this.drive.busy && !this.mowing.busy && !this.me.flips.active && !this.me.recovering &&
      !this.doorway.busy && !this.doorway.reach && !this.doorway.pass.moving
  }

  get servicing(): boolean { return !!this.sitting || this.fuel.busy || this.pushCar.busy || this.panels.busy }

  stopGestures(): void {
    this.sitting = this.fixture = undefined
    this.panels.stop()
    this.pushCar.stop()
    this.fuel.stop()
    this.hook.stow()
    this.carry?.stop()
    this.carry = undefined
    this.smack.stop()
    this.wave.stop()
  }

  get reach() {
    if (this.hook.active) return this.hook.hand
    return this.carry?.reach ?? this.panels.reach ?? this.pushCar.reach ?? this.fuel.reach ?? this.doorway.reach ?? this.mowing.reach ?? this.smack.reach ?? this.wave.reach
  }

  aim(heading: number): number | undefined {
    if (!this.free || this.smack.boot || this.hook.active) return
    const yaw = Math.PI - heading
    return atFoot(this.w, yaw) ? yaw : undefined
  }

  get canFlip(): boolean {
    return !this.hook.active && !this.servicing && this.me.flips.ready && !this.carry && !this.drive.car && !this.drive.busy && !this.doorway.busy && !this.mowing.busy &&
      !this.doorway.pass.moving && !this.smack.boot && !this.smack.reach && this.w.rig.reveal > .98
  }

  get highDive(): boolean {
    const tower = this.w.town.tower
    return tower.standing && tower.board.above(this.me.pos)
  }
  get panorama(): boolean {
    return this.peal > 0 && this.w.town.tower.board.open && this.highDive
  }

  constructor(w: FlingWorld, gear: Gear, wear: Wear, hook: Grapple, then: Consequences) {
    this.w = w
    this.hook = hook
    this.gear = gear
    this.then = then
    this.exitWalk = new ExitWalk(w.town.buildings)
    this.doorway = new Doorway(w)
    this.drive = new Drive(w, this.doorway.pass)
    this.mowing = new Mowing(w)
    this.panels = new OpenPanel(w)
    this.fuel = new Refuel(w)
    this.pushCar = new PushCar(w)
    this.me = w.walker
    this.me.soles = w.doll?.soles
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

  get canHook(): boolean {
    return this.free && !this.smack.busy && !this.me.flips.attempted
  }

  control(c: Controls, heading: number, dt: number): void {
    this.stairHeading = this.fixture = undefined
    if (this.sitting) {
      this.sitting.control(c)
      return
    }
    const run = c.grab ? 1 : c.device === 'touch' ? c.sprint : 0
    if (this.hook.active || c.hook && this.canHook) {
      if (!this.hook.active) {
        this.exitWalk.stop()
        this.drive.nearby = null
        this.drive.intent.clear()
        this.doorway.stop()
        this.stopGestures()
        this.pulling = this.queued = false
        this.peal = 0
      }
      const jumped = this.hook.control(c)
      this.walk = { ...steer(c.x, c.y, heading), run, facing: Math.PI - heading, pose: null,
        jump: !jumped && !this.hook.winch && (c.flop || this.walk.jump) }
      this.w.doll.head.mood = this.hook.winch ? 'bite' : 'calm'
      return
    }
    const available = this.free && !this.smack.busy
    if (this.fuel.control(c, available, heading, dt) || this.pushCar.control(c, available && !this.fuel.action) ||
        this.panels.control(c, available)) {
      this.exitWalk.stop()
      this.drive.nearby = null
      this.drive.intent.clear()
      this.doorway.stop()
      this.smack.stop()
      this.wave.stop()
      this.mowing.stop()
      this.pulling = this.queued = false
      this.walk = { ...steer(c.x, c.y, heading), run: 0, jump: false, pose: null }
      this.w.doll.head.mood = 'calm'
      return
    }
    const free = !this.drive.car && !this.drive.busy && !this.mowing.busy && !this.me.flips.active
    const door = free && !this.carry ? this.doorway.offer(heading) : 0
    if (!this.carry && !this.mowing.busy && this.drive.control(c, dt, heading, door, this.panels.preferred)) {
      this.exitWalk.stop()
      this.doorway.stop()
      this.mowing.stop()
      this.stopGestures()
      this.walk = { x: 0, z: 0, run: 0, pose: null, jump: false }
      return
    }
    const flip = c.flop && !c.tantrum && !c.smack && this.canFlip
    if (flip) {
      this.me.flips.begin(c.y < -.28, this.me.yaw)
      this.w.sound.play('swish', { at: this.me.pos, k: .64 })
    }
    const stunt = STUNTS[c.stunt]
    // A fast display can submit two input frames before the next physics step.
    this.walk = { ...steer(c.x, c.y, heading), run, jump: !flip && (c.flop || this.walk.jump), jumpHeld: c.jumpHeld, pose: stunt?.pose ?? null }
    const p = this.me.pos
    if (Math.abs(c.y) < .12) this.looking = false
    else if ((c.lookX || c.lookY) && nearStair(p)) this.looking = true
    if (free && !this.doorway.busy && !this.w.rig.calm && !this.looking &&
      Math.abs(c.x) < .17 && !c.lookX && !c.lookY && (this.me.grounded || Math.abs(this.me.vel.y) < 2.7)) {
      this.stairHeading = followStair(p, this.walk, c.y)
      if (c.flop || c.smack || c.kick || c.wave || c.lift || c.use || this.me.recovering) this.exitWalk.stop()
      else this.stairHeading ??= this.exitWalk.follow(p, this.walk, c.y)
    } else this.exitWalk.stop()
    if (p.y < TIDE + .79 && shallows(p.x, p.z)) {
      this.walk.x *= .68
      this.walk.z *= .68
      this.walk.run *= .58
    }
    if (this.carry) this.carry.control(c)
    else if (c.lift && this.free && this.me.grounded && !this.smack.busy && !c.use && !this.walk.jump && !c.tantrum && !c.tow) {
      const actor = this.w.town.life.company(p, Math.PI - heading).pickup
      if (actor) {
        this.drive.nearby = null
        this.doorway.stop()
        this.stopGestures()
        this.carry = new CarryPerson(this.w, actor, this.then.thrown)
        this.checked = -Infinity
      }
    }
    if (this.carry) {
      this.walk.jump = this.pulling = false
      this.w.doll.head.mood = 'bite'
      return
    }
    this.mowing.control(c, free && !this.drive.nearby && !this.doorway.action && !this.doorway.busy && !this.doorway.pass.moving, this.walk)
    if (available && !this.drive.nearby && !this.doorway.action && !this.mowing.action && !this.mowing.busy &&
        !this.fuel.action && !this.walk.jump && !this.carry && !c.tantrum && !c.smack) {
      this.fixture = closestFixture(this.w, heading)
      if (this.fixture && c.use) {
        const target = this.fixture
        this.stopGestures()
        this.exitWalk.stop()
        this.doorway.stop()
        this.drive.intent.clear()
        this.sitting = new Sitting(this.w, target)
        this.w.doll.head.mood = 'smug'
        return
      }
    }
    if (this.mowing.busy) {
      this.doorway.stop()
      this.stopGestures()
    } else if (free && !this.drive.nearby) this.doorway.use(!!c.use, this.walk)
    if (c.use || c.tantrum) this.wave.stop()
    else if (c.flop || stunt) this.wave.lower()
    if (this.free && !c.use && !c.tantrum) {
      if (c.smack) {
        this.wave.lower()
        const { whirl } = this.w.town.playground
        const aim = this.me.underfoot === whirl.disc ? Math.PI - (whirl.pumpAt(p) ?? this.me.yaw) : heading
        if (this.smack.start(aim, this.w)) this.w.town.striker.aim(p)
      } else if (!this.walk.jump && c.kick) {
        if (this.smack.kick(heading, this.w)) this.wave.lower()
      } else if (!this.walk.jump && !stunt && c.wave && !this.smack.busy) this.wave.start(heading, this.w)
    }
    if (this.pulling) {
      const { x, z } = this.w.town.tower.bell.home.p, p = this.me.pos
      if (Math.hypot(p.x - x, p.z - z - PULL) > .63) this.pulling = false
    }
    this.sore -= dt
    if (this.peal > 0) {
      this.peal -= dt
      if (c.lookX || c.lookY || c.flop || !this.highDive || (this.panorama && Math.hypot(c.x, c.y) > 0.2)) this.peal = 0
    }
    this.w.doll.head.mood = this.sore > 0 ? 'hurt' :
      this.w.town.carts.mood ?? (stunt || this.wave.active ? 'smug' : !this.me.grounded && this.me.vel.y < -6 ? 'scream' : 'calm')
    if (c.tantrum || this.queued) {
      const plunge = this.highDive
      // A press during the short unlatched swing still counts. Walking
      // away cancels it instead of sending you into the clockwork.
      if (plunge && !this.w.town.tower.board.open) { this.queued = true; return }
      this.queued = false
      if (plunge || c.tantrum) this.dive(plunge)
    }
  }
  step(h: number): void {
    if (this.sitting) {
      if (this.sitting.seat.thing.displaced) this.then.topple(new THREE.Vector3(0, .4, 0), false)
      else if (this.sitting.step(h)) this.sitting = undefined
      return
    }
    if (this.drive.car || this.drive.transfer) {
      const exit = this.drive.transfer
      this.drive.step(h, this)
      if (exit?.leaving && !this.drive.car && this.me.on) this.panels.remember(exit.car, exit.path.door)
      return
    }
    const wish = this.hook.active ? this.walk : this.carry?.wish(this.walk) ??
      this.panels.step(h) ?? this.pushCar.step(h) ?? this.fuel.step(h, this.walk) ?? this.mowing.step(h) ?? this.doorway.step(h, this.walk)
    if (this.doorway.busy || this.doorway.reach || this.doorway.pass.moving) this.stopGestures()
    const { wheel, railway, playground: { whirl } } = this.w.town
    const riding = this.me.underfoot === whirl.disc
    const carrier = railway.carrier(this.me.pos)
    const boot = this.smack.boot ?? wish.boot
    const facing = this.smack.facing ?? this.wave.facing ?? (carrier && !this.carry && !wish.x && !wish.z ? railway.van.yaw - Math.PI / 2 : wish.facing)
    const plant = boot && facing !== undefined
    this.me.want(this.hook.winch ? { ...wish, suspended: true } :
      boot || facing !== undefined ? { ...wish, facing, boot, x: plant ? 0 : wish.x, z: plant ? 0 : wish.z } : wish)
    this.walk.jump = false
    const deck = this.deck
    const aisle = this.w.town.harbour.ferry.aisle.floor(this.me.pos, this.me.underfoot)
      ?? this.w.town.districts.boatyard.aisle.floor(this.me.pos, this.me.underfoot)
    this.me.step(h, this, carrier ?? wheel.carrier(this.me.pos) ?? whirl.carrier(this.me.pos) ?? aisle, this.hop)
    // Open decks don't cage the rider like a train. Keep the velocity
    // at takeoff through the jump, even if the boat subsequently slows.
    if (deck && !this.me.grounded && this.me.on) {
      this.hop = { deck, drift: deck.before.clone() }
      this.me.vel.add(this.hop.drift)
    } else if (this.hop && (this.me.grounded || !this.me.on)) {
      if (this.me.underfoot === this.hop.deck) this.me.vel.sub(V.copy(this.hop.deck.before).setY(0))
      this.hop = undefined
    }
    if (this.me.on && riding) {
      if (this.me.underfoot !== whirl.disc) whirl.release(this.me.pos, this.me.vel, this.me.vel.y > 0)
      else this.smack.turn(whirl.sweep)
    }
    if (carrier && this.me.on && !railway.carrier(this.me.pos)) railway.disembark(this.me.vel)
    if (this.hook.active) this.hook.pose(h)
    else if (this.carry) {
      this.carry.step(h)
      if (!this.carry.busy) this.carry = undefined
    } else if (this.me.on && !this.doorway.busy) {
      this.smack.step(h, this.w, this.then.smack)
      this.wave.step(h, this.w, this.smack.reach)
    }
  }

  limit(move: { x: number; y: number; z: number }): void {
    this.carry?.limit(move)
    this.fuel.limit(move)
  }

  pull(h: number): boolean {
    return this.hook.haul(h, this.walk)
  }

  /** Include the gunwale, steps and seats outside the flat aisle. */
  private get deck(): Thing | undefined {
    const floor = this.me.underfoot, { harbour, districts } = this.w.town
    if (floor === harbour.ferry.boat || floor === districts.boatyard.boat.body) return floor
  }

  /** Nobody is going to throw them, so they do it themselves. */
  private dive(plunge: boolean): void {
    const { yaw, vel } = this.me, k = THROW.on * this.gear.boost
    this.w.sound.play('flop')
    this.w.sound.scream(1)
    if (plunge) {
      this.w.rig.yaw = Math.PI
      this.w.rig.pitch = -0.48
      this.w.sound.play('boing', { at: this.me.pos })
      this.w.town.spout.salute(true)
      return this.then.topple(this.w.town.tower.board.throw(this.me.pos), false)
    }
    const launch = new THREE.Vector3(Math.sin(yaw) * k + vel.x * THROW.run, Math.max(0, vel.y) + THROW.up * this.gear.spring, Math.cos(yaw) * k + vel.z * THROW.run)
    const train = this.w.town.railway.carrier(this.me.pos)
    if (train) launch.add(train.body.before)
    const deck = this.deck
    if (deck) launch.add(deck.before)
    else if (this.hop) launch.addScaledVector(V.copy(this.hop.drift).setY(0), 1 - THROW.run)
    const { whirl } = this.w.town.playground
    if (this.me.underfoot === whirl.disc) whirl.release(this.me.pos, launch, false)
    this.then.topple(launch, false)
  }

  bump(t: Thing, into: number): number | null {
    const { nature, tally, spring } = t.spec, door = tally?.what === 'doors'
    if (t.state === 'gone') return 1
    if (t === this.w.town.pitch.ball) {
      if (!this.smack.boot && into > .35 && this.me.grounded) {
        this.then.push(t)
        this.w.town.pitch.nudge(this.me.vel)
      }
      return 1
    }
    if (t.brittle) return t.spec.solidGlass && into < DOOR ? null : this.hit(t, Math.max(into, 3), 0.85)
    if (nature === 'fixed') return into > WALL && !spring ? this.splat(t, into) : 1
    if (t.state === 'loose' || nature === 'loose') {
      if (into > CLUTTER && !t.knocked) return this.hit(t, into, 0.9)
      // out of the way with it, without anybody being hurt
      if (into > 0.2) this.then.push(t)
      return 1
    }
    if (door) {
      if (into > DOOR) {
        const keep = this.hit(t, into, 0.8)
        if (t.knocked) this.w.town.doors.splinter(t, this.me.vel, this.w.particles, this.w.sound)
        return keep
      }
      if (this.hook.active || this.carry || this.servicing || this.mowing.busy || !this.me.grounded || this.me.flips.active || into <= .05) return null
      return this.doorway.approach(t, this.walk) ? 1 : null
    }
    if (t.spec.mark === 'bell' && into > .45) {
      if (this.pulling) return 1
      this.pulling = true
      const speed = t.knocked ? into : Math.max(2.6, into)
      this.w.town.tower.ring(speed, true)
      if (t.knocked) return .9
      const keep = this.hit(t, speed, 0.9)
      if (t.knocked) {
        this.w.rig.kick(0.55)
        this.peal = 3.75
      }
      return keep
    }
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
    // A runner can plant their feet and recoil. A turning body hits
    // the wall with its spin intact, even at a full sprint.
    if (me.flips.attempted) {
      this.then.topple(v, true)
      return 1
    }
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
    const { particles } = this.w, { pos } = this.me
    if (on?.state === 'home') on.spec.onLand?.(pos, fall)
    if (on?.spec.spring && fall > 2.5) {
      const back = bounce(on.spec.spring, fall, !!this.walk.jumpHeld || this.lastMat !== on)
      this.lastMat = back ? on : null
      const at = pos.clone().setY(pos.y - .88)
      if (on.spec.onStrike) on.spec.onStrike(on, { at, v: new THREE.Vector3(0, -fall, 0), speed: fall, by: null })
      else this.w.sound.play('boing', { at, k: clamp(fall / 8, .25, 1) })
      return back
    }
    this.lastMat = null
    if (fall < 3) return 0
    const surface = this.tread(V.copy(pos).setY(pos.y - .83), clamp(fall / 9, .4, 1))
    if (fall > 6 && surface !== TREAD.pool) particles.burst('puff', V, {
      n: 5, speed: 2, size: .13, life: .45, color: surface === TREAD.snow ? 0xf2f6ff : surface === TREAD.wet ? 0xadd9e3 : 0xf5e6cf,
    })
    return 0
  }
  jumped(): void {
    this.lastMat = null
    this.w.sound.play('hop', { at: this.me.pos })
  }
  private tread(at: THREE.Vector3, k: number, left?: boolean): number {
    const { town, sound } = this.w
    this.me.underfoot?.spec.onTread?.(at, k)
    const step = this.me.onStairs ? TREAD.stairs : town.indoors(this.me.pos) ? TREAD.indoor
      : town.spout.wade(at, .39 + k * 1.19) || town.harbour.water.wade(at, .39 + k * 1.19) ? TREAD.pool
      : town.wash.splash(at, k) || town.railway.sprinkler.splash(at, k) || town.districts.works.splash(at, k) ? TREAD.wet
      : this.me.grip < .2 ? TREAD.snow : this.me.grip < .8 ? TREAD.wet : TREAD.pavement
    town.footprints.strike(at, this.me.yaw, step, left, this.me.soles)
    let cue = treadOf(step, this.me.soles?.kind)
    if (cue === TREAD.pavement) {
      const floor = this.me.underfoot
      if (floor === town.harbour.ferry.boat || floor === town.railway.van.body || floor === town.districts.boatyard.boat.body) cue = TREAD.boards
      else if (at.y < .12) {
        if (gravel(at.x, at.z)) cue = TREAD.gravel
        else if (town.meadow.brushing(at.x, at.z)) cue = TREAD.grass
      }
    }
    sound.play('step', { k, at, step: cue })
    return step
  }
  foot = (hard: number, at: THREE.Vector3, left: boolean): void => { this.tread(at, .18 + hard * .3, left) }
}
