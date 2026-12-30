import * as THREE from 'three'
import { clamp, type Rng, wrap } from '../core/math.ts'
import type { Site } from '../world/context.ts'
import type { Thing } from '../physics/thing.ts'
import type { Building } from '../world/building.ts'
import { STREET_START } from '../world/ground.ts'
import { Actor } from './actor.ts'
import type { Act } from './acts.ts'
import type { Prop } from './body.ts'
import { FEET } from './actor.ts'
import { somebody, type Character, type Order } from './looks.ts'
import { Frontages, groundAt, onRoad, Pavement } from './pavement.ts'
import { rhythm, type Rhythm } from './rhythm.ts'
import { Walker } from './walker.ts'

type Mind =
  | { kind: 'walk' }
  | { kind: 'visiting' }
  | { kind: 'idle'; act: Act; left: number; prop: Prop | null }
  | { kind: 'chat'; with: Citizen; left: number }
  | { kind: 'flee'; from: THREE.Vector3; left: number; wind: number }
  | { kind: 'puff'; left: number }
  | { kind: 'watch'; at: () => THREE.Vector3 | null; act: Act; left: number }
  | { kind: 'cross'; left: number }

interface Citizen {
  actor: Actor
  feet: Walker
  mind: Mind
  route: number[]
  from: number
  /** Stares at anything, or has seen it all before. */
  nosy: boolean
  /** Seconds before they look round again. */
  think: number
  /** How far off the middle of the pavement they like to walk. */
  aside: number
  /** Seconds spent at the kerb. Nobody waits for ever. */
  kerb: number
  /** Times their usual walk, and whether that is a run. */
  pace: number
  jog: boolean
}
const NAMES = ['Innocent bystander', 'Guilty bystander', 'Man looking at phone', 'Part-time witness', 'Somebody\'s uncle', 'Local critic', 'Dog walker, no dog', 'Expert witness', 'Lost tourist', 'Somebody\'s landlord', 'Off-duty clown', 'Person of interest', 'Third party', 'Fourth party'] as const
const SHOCK = ['Watch it!', 'Not the face!', 'I have a dentist appointment!', 'RUN!', 'I only came out for milk!', 'Every single day!', 'My good trousers!', 'Put me down as a witness!', 'Is that covered?', 'I just paid that off!'] as const
const AFTER = ['I am fine. I am fine.', 'Did you get the number plate?', 'My knees!', 'Who threw that?', 'I want a lawyer.', 'I give it a six.', 'Did my hair move?', 'Send me the replay!'] as const
const IDLE: readonly [Act, ...Act[]] = ['text', 'text', 'call', 'stand', 'scratch', 'stretch', 'drink', 'lookout', 'film', 'read']
const HANDS: Partial<Record<Act, Prop>> = { text: 'phone', call: 'phone', film: 'phone', drink: 'mug', read: 'paper' }
const V = new THREE.Vector3()
const OUTWARD = new THREE.Vector3(0, 0, 1.08)
const pair = new THREE.Vector3()

/** Everybody who is out. They know where they are going, and will run for it if you land there first. */
export class Streets {
  readonly people: Citizen[] = []
  private readonly buildings: readonly Building[]
  private pavement: Pavement | null = null
  /** Set by whoever knows about the traffic. */
  coming: (x: number, z: number) => boolean = () => false
  private readonly site: Site
  private readonly fronts: Frontages
  private readonly population: number

  constructor(site: Site, n: number, buildings: readonly Building[], shop: { readonly standing: boolean }) {
    this.site = site
    this.buildings = buildings
    this.fronts = new Frontages(buildings, shop)
    this.population = n
    for (let i = 0; i < n; i++) this.add()
  }

  private add(): Citizen {
    const actor = new Actor(this.site, this.site.crowd, { indoors: false })
    const c: Citizen = { actor, feet: new Walker(this.site, actor, this.fronts), mind: { kind: 'walk' }, route: [], from: 0, nosy: true, think: 0, aside: 0, kerb: 0, pace: 1, jog: false }
    this.people.push(c)
    return c
  }

  /** The driver becomes an ordinary pedestrian. At rush hour every
   * street actor may be visible, so never recast one in sight. */
  motorist(who: Character, at: THREE.Vector3, yaw: number): Actor {
    const c = this.people.find(c => !c.actor.shown) ?? this.add()
    c.feet.reset()
    c.jog = false
    c.pace = this.day.hurry
    c.aside = c.kerb = 0
    const actor = c.actor.cast(who, at, yaw, 'Disgruntled driver')
    this.rejoin(c)
    c.mind = { kind: 'cross', left: 2 }
    actor.do('argue', 0)
    this.site.sound.play('oi', { at })
    this.site.events.shout(this.site.rng.pick(['That’s my car!', 'I was using that!', 'Oi! My keys!']), at.clone().setY(at.y + 1.24))
    return actor
  }

  /** Where people walk. The town has to have been standing for a moment first. */
  get map(): Pavement {
    this.pavement ??= new Pavement(this.site.physics)
    return this.pavement
  }

  /** A room visit starts beyond the threshold. The slab under a pair
   * of shoes starts right at the wall, including the doorway itself. */
  groundFloor(at: THREE.Vector3): Building | undefined {
    return this.buildings.find(b => {
      if (b.spec.base || !b.structure.standing || at.y < 0) return false
      const { x, z } = b.local(at)
      return Math.abs(x) < b.spec.w / 2 && z < 0 && z > -b.spec.d && at.y < b.shell.bay(0).y1
    })
  }

  /** Where the camera is. Nobody comes or goes while they are being looked at. */
  readonly eye = new THREE.Vector3()
  private order: Order = {}
  private day: Rhythm = rhythm('day', 'clear')
  private age = 0
  private tick = 0

  cast(r: Rng, o: Order, day: Rhythm): void {
    this.order = o
    this.day = day
    this.age = this.tick = 0
    const n = Math.max(3, Math.round(this.population * day.out))
    this.people.forEach((c, i) => { if (i < n) this.enter(c, r, false); else c.actor.leave() })
  }
  /** Somebody comes out, or was out already. `unseen` keeps them away from the camera. */
  private enter(c: Citizen, r: Rng, unseen: boolean): void {
    const { map, day } = this
    for (let i = 0; i < 6; i++) {
      const from = map.any(r), a = map.corner(from), b = map.corner(a.next[r.int(0, a.next.length - 1)] ?? from), k = r()
      const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, jog = r.chance(day.joggers), work = !jog && r.chance(day.commuters)
      if (unseen && Math.hypot(x - this.eye.x, z - this.eye.z) < 38) continue
      if (!unseen && Math.hypot(x - STREET_START.x, z - STREET_START.z) < 1.9) continue
      c.feet.reset()
      Object.assign(c, { mind: { kind: 'walk' }, from, route: [], nosy: r.chance(0.65), think: r() * 2, aside: r.range(-0.2, 0.2), jog, pace: jog ? 1 : day.hurry * r.range(0.92, 1.1) } satisfies Partial<Citizen>)
      const order: Order = jog ? { garment: 'bib', shorts: true, prop: 'none', hat: r.pick(['headphones', 'cap', 'none'] as const), fit: 0.9 } : work ? { ...this.order, wear: 'office', prop: this.order.rain ? 'umbrella' : r.pick(['case', 'case', 'phone', 'mug'] as const) } : this.order
      c.actor.cast(somebody(r, order), V.set(x, groundAt(x, z) + FEET, z), Math.atan2(b.x - a.x, b.z - a.z), jog ? 'Jogger, smug' : work ? 'Commuter, late' : r.pick(NAMES))
      return
    }
  }
  /** The streets fill up or empty as the day goes on, somewhere out of sight. */
  private drift(h: number): void {
    this.age += h
    if ((this.tick -= h) > 0) return
    this.tick = 1.6
    const { day, people } = this, want = Math.max(3, Math.round(this.population * (day.out + (day.later - day.out) * Math.min(1, this.age / 110)))), out = people.filter((c) => c.actor.shown)
    if (out.length < want) {
      const c = people.find((p) => !p.actor.shown)
      if (c) this.enter(c, this.site.rng, true)
    } else if (out.length > want) out.find((c) => c.actor.up && c.actor.at.distanceTo(this.eye) > 42)?.actor.leave()
  }

  /** Everybody within `radius` finds somewhere else to be. */
  scare(at: THREE.Vector3, radius: number): void {
    for (const c of this.people) if (c.actor.up && c.actor.at.distanceToSquared(at) < radius ** 2) this.run(c, at)
  }
  private run(c: Citizen, from: THREE.Vector3): void {
    if (c.mind.kind === 'visiting') return
    if (c.mind.kind === 'flee') {
      c.mind.from.copy(from)
      c.mind.left = Math.max(c.mind.left, 2)
      return
    }
    c.mind = { kind: 'flee', from: from.clone(), left: 2.5 + this.site.rng() * 4, wind: c.actor.who.gait.puff }
    if (this.site.rng.chance(0.16)) this.site.events.shout(this.site.rng.pick(SHOCK), V.copy(c.actor.at).setY(c.actor.at.y + 1.3).clone())
  }
  /** Something worth stopping for. */
  gather(at: () => THREE.Vector3 | null, radius: number, seconds: number, acts: readonly [Act, ...Act[]] = ['film', 'gawp', 'point', 'hail']): void {
    const p = at()
    if (p) for (const c of this.people) if (c.actor.up && !onRoad(c.actor.at.x, c.actor.at.z) && c.nosy && (c.mind.kind === 'walk' || c.mind.kind === 'idle') && c.actor.at.distanceToSquared(p) < radius ** 2) c.mind = { kind: 'watch', at, act: this.site.rng.pick(acts), left: seconds * (0.6 + this.site.rng() * 0.6) }
  }

  step(h: number, entrance?: Thing, exiting?: THREE.Vector3, passenger?: THREE.Vector3): void {
    // People make room for an ordinary shopper. A shoulder charge or a
    // runaway vehicle still causes a panic.
    const visitor = this.site.events.pedestrian()
    const walking = visitor && Math.hypot(visitor.vel.x, visitor.vel.z) < 5.3
    // A passer-by can see the load even with its collider out of play.
    const centre = visitor && passenger ? pair.copy(visitor.pos).lerp(passenger, .6) : visitor?.pos
    const door = walking && entrance && entrance.home.p.distanceToSquared(visitor.pos) < 11 ? entrance : null
    const you = walking ? null : this.site.events.claimant()
    this.drift(h)
    for (const c of this.people) {
      const { actor } = c
      if (actor.thing.state === 'loose') {
        if (c.mind.kind !== 'visiting') this.fallen(c)
      }
      else if (actor.up) {
        if (c.mind.kind === 'visiting') {
          actor.do('lookout')
          continue
        }
        if (door && c.mind.kind !== 'flee' && c.feet.letThrough(door, visitor!.pos, h)) continue
        // Wait for a greeting on the pavement. Leave room to walk
        // past, and never hold up a crossing or a doorway.
        if (actor.reply && walking && (actor.at.distanceToSquared(visitor.pos) > .9 ** 2 || Math.hypot(visitor.vel.x, visitor.vel.z) < .15) &&
            (c.mind.kind === 'walk' || c.mind.kind === 'idle') && !onRoad(actor.at.x, actor.at.z) &&
            (!exiting || actor.at.distanceToSquared(exiting) >= 4)) {
          actor.turn(Math.atan2(visitor.pos.x - actor.at.x, visitor.pos.z - actor.at.z), 7, h)
          c.feet.wait('stand', h)
          continue
        }
        if (walking && centre && c.mind.kind !== 'flee' && c.feet.giveWay(centre, visitor.vel, h)) {
          const next = c.route[0]
          if (next !== undefined && c.feet.passed(this.map.corner(next))) c.from = c.route.shift() ?? c.from
          continue
        }
        if (exiting && c.mind.kind !== 'flee' && actor.at.distanceToSquared(exiting) < 4 &&
            c.feet.giveWay(exiting, OUTWARD, h)) continue
        this.live(c, h, you)
      }
    }
  }

  private fallen(c: Citizen): void {
    const { actor } = c, { body } = actor.thing, p = body.translation()
    if (actor.down < 2.6 || actor.thing.moving && Math.hypot(body.linvel().x, body.linvel().z) > 0.6 || p.y > groundAt(p.x, p.z) + 1.3) return
    actor.rise()
    this.rejoin(c)
    if (this.site.rng.chance(0.4)) this.site.events.shout(this.site.rng.pick(AFTER), actor.at.clone().setY(1.9))
  }

  /** A route belongs to the pavement where they landed. Never ease
   * somebody on an upper storey down through the intervening floors. */
  putDown(actor: Actor): boolean | undefined {
    const c = this.people.find(c => c.actor === actor)
    if (!c) return
    const { x, y, z } = actor.at
    c.feet.reset()
    if (!actor.up || Math.abs(y - groundAt(x, z) - FEET) > .23 || this.groundFloor(actor.at)) c.mind = { kind: 'visiting' }
    else this.rejoin(c)
    return c.mind.kind === 'visiting'
  }

  private rejoin(c: Citizen): void {
    const p = c.actor.at
    c.from = this.map.nearest(p.x, p.z)
    c.route = [c.from]
    c.feet.stuck = 0
    c.mind = { kind: 'cross', left: 3 }
  }

  private live(c: Citizen, h: number, you: THREE.Vector3 | null): void {
    const { actor, feet, mind } = c, { rng } = this.site
    c.think -= h
    if (you) this.notice(c, you, h)
    else actor.eyes.turn *= 0.97
    switch (mind.kind) {
      case 'visiting': return
      case 'walk': return this.walk(c, h)
      case 'idle':
        actor.hold(mind.prop ?? actor.who.prop)
        feet.wait(mind.act, h)
        if ((mind.left -= h) < 0) this.onward(c)
        return
      case 'chat': {
        const o = mind.with.actor
        actor.turn(Math.atan2(o.at.x - actor.at.x, o.at.z - actor.at.z), 6, h)
        feet.wait(actor.who.gait.swing > 0.6 ? 'argue' : 'chat', h)
        if ((mind.left -= h) < 0 || mind.with.mind.kind !== 'chat' || !o.up) this.onward(c)
        return
      }
      case 'watch': {
        const p = mind.at()
        if (p) actor.turn(Math.atan2(p.x - actor.at.x, p.z - actor.at.z), 6, h)
        actor.hold(HANDS[mind.act] ?? actor.who.prop)
        feet.wait(mind.act, h)
        if (!p || (mind.left -= h) < 0) this.onward(c)
        return
      }
      case 'flee': {
        mind.left -= h
        mind.wind -= h
        if (mind.wind < 0) return void (c.mind = { kind: 'puff', left: 2.5 + rng() * 2 })
        if (mind.left < 0) return this.onward(c)
        V.copy(actor.at).sub(mind.from).setY(0)
        if (V.lengthSq() < 0.01) V.set(1, 0, 0)
        V.normalize()
        const a = Math.atan2(V.x, V.z) + Math.sin(c.aside * 20) * 0.5
        feet.go(actor.at.x + Math.sin(a) * 5, actor.at.z + Math.cos(a) * 5, actor.who.gait.run, 'flee', h)
        return
      }
      case 'puff':
        feet.wait('puff', h)
        if ((mind.left -= h) < 0) this.onward(c)
        return
      case 'cross':
        if (you) actor.turn(Math.atan2(you.x - actor.at.x, you.z - actor.at.z), 6, h)
        feet.wait(mind.left > 2 ? 'scratch' : 'argue', h)
        if ((mind.left -= h) < 0) this.onward(c)
        return
      default: { const never: never = mind; throw new Error(String(never)) }
    }
  }

  private onward(c: Citizen): void {
    c.actor.hold(c.actor.who.prop)
    c.mind = { kind: 'walk' }
    if (Math.hypot(c.actor.at.x - this.map.corner(c.from).x, c.actor.at.z - this.map.corner(c.from).z) > 6) {
      c.from = this.map.nearest(c.actor.at.x, c.actor.at.z)
      c.route = [c.from]
    }
  }

  private walk(c: Citizen, h: number): void {
    const { actor, feet, route } = c, { rng } = this.site, { map } = this
    if (!route.length) {
      c.route = map.route(c.from, map.near(rng, c.from, 42))
      if (!c.route.length) c.route = [c.from]
      return
    }
    const to = map.corner(route[0] ?? c.from), from = map.corner(c.from), way = Math.atan2(to.x - from.x, to.z - from.z)
    if (onRoad((to.x + from.x) / 2, (to.z + from.z) / 2) && !onRoad(actor.at.x, actor.at.z)) {
      // look left, look right, lose patience
      if (c.kerb < 6 && this.coming((actor.at.x + to.x) / 2, (actor.at.z + to.z) / 2)) {
        c.kerb += h
        actor.turn(way, 6, h)
        feet.wait('lookout', h)
        return
      }
    } else c.kerb = 0
    const left = feet.go(to.x + Math.cos(way) * c.aside, to.z - Math.sin(way) * c.aside, c.jog ? actor.who.gait.run * 0.72 : actor.who.gait.walk * c.pace, c.jog ? 'run' : 'walk', h)
    if (left < 0.5) {
      c.from = route.shift() ?? c.from
      if (rng.chance(c.jog ? 0.05 : 0.2 / this.day.hurry ** 3)) {
        const act = c.jog ? 'stretch' : rng.pick(IDLE)
        c.mind = { kind: 'idle', act, left: 3 + rng() * 7, prop: HANDS[act] ?? null }
      }
    } else if (feet.stuck > 1.2) {
      feet.stuck = 0
      c.route = [c.from]
      c.aside = -c.aside
    } else if (c.think < 0) {
      c.think = 1.5 + rng() * 2
      // running into somebody you know
      const o = this.people.find((p) => p !== c && p.mind.kind === 'walk' && p.actor.up && p.actor.at.distanceToSquared(actor.at) < 3.2)
      if (o && !c.jog && !o.jog && rng.chance(0.2) && !onRoad(actor.at.x, actor.at.z) && !onRoad(o.actor.at.x, o.actor.at.z)) {
        const left = 4 + rng() * 8
        c.mind = { kind: 'chat', with: o, left }
        o.mind = { kind: 'chat', with: c, left }
      }
    }
  }

  /** A person in the air is worth looking at, up to a point. */
  private notice(c: Citizen, you: THREE.Vector3, _h: number): void {
    const { actor, mind } = c, d = actor.at.distanceTo(you)
    if (d < 5.5 && you.y < 5 && mind.kind !== 'flee' && mind.kind !== 'puff' && mind.kind !== 'cross') return this.run(c, you)
    if (d > 26) return void (actor.eyes.turn *= 0.97)
    const off = wrap(Math.atan2(you.x - actor.at.x, you.z - actor.at.z) - actor.yaw)
    actor.eyes.turn += (clamp(off, -1.2, 1.2) - actor.eyes.turn) * 0.05
    if (c.nosy && c.think < 0 && !onRoad(actor.at.x, actor.at.z) && (mind.kind === 'walk' || mind.kind === 'idle')) {
      c.think = 3
      c.mind = { kind: 'watch', at: () => this.site.events.claimant(), act: this.site.rng.pick(['point', 'film', 'gawp', 'gawp', 'hail', 'point']), left: 1.5 + this.site.rng() * 2.5 }
    }
  }

  animate(dt: number): void {
    for (const c of this.people) if (c.actor.shown) c.actor.animate(dt)
  }
  tally(): Record<string, number> {
    const out: Record<string, number> = {}
    for (const c of this.people) out[c.actor.up ? c.mind.kind : 'down'] = (out[c.actor.up ? c.mind.kind : 'down'] ?? 0) + 1
    return out
  }
}
