import * as THREE from 'three'
import { damp, type Rng } from '../core/math.ts'
import type { Mood } from '../gfx/lights.ts'
import type { TimeId } from '../rules/conditions.ts'
import type { Site } from '../world/context.ts'
import { SOFTS } from '../world/rooms/items.ts'
import type { Suite } from '../world/shell.ts'
import { Actor } from './actor.ts'
import type { Act } from './acts.ts'
import type { Prop } from './body.ts'
import type { Crowd } from './crowd.ts'
import { Floor, type Spot } from './floor.ts'
import { JOBS } from './jobs.ts'
import { placeAt, type Stop } from './furniture.ts'
import { somebody, type Order } from './looks.ts'
import { rhythm, type Rhythm } from './rhythm.ts'
import type { Switchboard } from './switchboard.ts'
import { faceGuest, makeRoom } from './visitor.ts'

interface Resident {
  actor: Actor
  suite: Suite
  stops: Stop[]
  i: number
  wait: number
  walking: boolean
  pace: 'walk' | 'sneak' | 'carry'
  /** Seconds of alarm left, and what it looks like. */
  scare: number
  scared: Act
  aside?: THREE.Vector3 | null
  prop: Prop
  /** When they last did anything, whether they were near enough to be seen at it (-1 is out of the picture), and when they last struck a pose. */
  last: number
  near: -1 | 0 | 1 | 2
  posed: number
  told: boolean
  visiting?: boolean
  /** What they will do with the rest of the day, in a while: get up, or go to bed. */
  plan: { left: number; stops: Stop[]; mood: Mood } | null
  /** What they were doing before something came up at the window. */
  before?: Pick<Resident, 'stops' | 'i' | 'pace'> | null
}
type Scene = 'burglar' | 'quarrel' | 'party' | 'keepfit' | 'surprise' | 'bounce' | 'cleaner' | 'decorator'
/** Rooms with a story, by the hour. */
const SCENES: Record<TimeId, readonly [Scene, ...Scene[]]> = {
  morning: ['keepfit', 'keepfit', 'quarrel', 'bounce', 'cleaner', 'decorator'], day: ['burglar', 'quarrel', 'keepfit', 'surprise', 'bounce', 'cleaner', 'decorator', 'decorator', 'party'],
  sunset: ['party', 'party', 'surprise', 'quarrel', 'keepfit', 'bounce'], night: ['party', 'party', 'burglar', 'burglar', 'burglar', 'quarrel', 'surprise', 'bounce', 'cleaner'],
}
const GUEST = ['Can I help you?', 'We have a door!', 'I am in my socks!', 'Who are you?!', 'Not again.', 'Shoes off!', 'I was about to go to bed!', 'Is this about the rent?', 'You are not the pizza.', 'I just hoovered!'] as const
const SHOP = ['Can I help you?', 'Just browsing?', 'Mind the display!', 'Keep your receipt.', 'You break it, you buy it.'] as const
const VISIT = ['Oh, hello!', 'Shoes off!', 'Did you knock?', 'Is this about the rent?', 'Were we expecting you?', 'Close the door, please.'] as const
const AT_WINDOW: readonly [Act, ...Act[]] = ['wave', 'wave', 'wave', 'hail', 'lookout', 'film', 'gawp', 'drink', 'call', 'stretch']
const IN_ROOM: readonly [Act, ...Act[]] = ['stand', 'call', 'text', 'drink', 'scratch', 'stretch', 'read', 'dance', 'flex', 'sweep', 'gawp', 'sulk', 'jumps']
/** Before coffee. */
const RISING: readonly [Act, ...Act[]] = ['stretch', 'stretch', 'scratch', 'drink', 'drink', 'stand', 'text', 'read']
const HANDS: Partial<Record<Act, Prop>> = { call: 'phone', text: 'phone', film: 'phone', drink: 'mug', read: 'paper', sweep: 'broom', paint: 'brush' }
const V = new THREE.Vector3()
const CLOSE = 20, NEAR = 40
/** Metres from the player within which everybody is where they should be, seen or not. Nobody flies this far while the rest wait for their turn. */
const REACH = 15
/** Seconds between turns for whoever cannot be seen. Torches can be, from right across town. */
const UNSEEN = 0.5, TORCH = 0.1

/** Everybody who lives or works here. Dealt out again every time the town is put back, so no two evenings are the same. */
export class Residents {
  readonly people: Resident[] = []
  private readonly pool: Actor[] = []
  private readonly free: Actor[] = []
  private readonly suites: readonly Suite[]
  private readonly floors = new Map<Suite, Floor>()
  private readonly lights: Switchboard
  private readonly site: Site
  private readonly crowd: Crowd
  private readonly surprises: { suite: Suite; t: number; lit: boolean }[] = []
  /** Rooms that are dark because whoever lives there is still in bed next door. */
  private readonly dawn: { suite: Suite; left: number }[] = []
  private frame = 0
  private t = 0
  private waited = 0

  constructor(site: Site, crowd: Crowd, suites: readonly Suite[], lights: Switchboard, most: number) {
    this.site = site
    this.crowd = crowd
    this.suites = suites
    this.lights = lights
    for (const s of suites) this.floors.set(s, new Floor(s))
    for (let i = 0; i < most; i++) this.pool.push(new Actor(site, crowd, { indoors: true }))
  }

  private floor(s: Suite): Floor {
    const f = this.floors.get(s)
    if (!f) throw new Error('A room with no floor')
    return f
  }

  /** Decide who is in. */
  cast(r: Rng, time: TimeId, day: Rhythm): void {
    this.time = time
    this.day = day
    for (const p of this.people) {
      p.actor.leave()
      p.suite.people.length = 0
    }
    this.people.length = 0
    this.surprises.length = this.dawn.length = 0
    this.lights.left = day.left
    this.free.length = 0
    this.free.push(...this.pool)
    // whoever is dealt last may find nobody left, so it should not always be the same building
    const order = [...this.suites]
    for (let i = order.length - 1; i > 0; i--) {
      const j = r.int(0, i), a = order[i], b = order[j]
      if (a && b) [order[i], order[j]] = [b, a]
    }
    order.sort((a, b) => Number(b.front) - Number(a.front))
    for (const s of order) this.fill(s, r)
  }

  private time: TimeId = 'day'
  private day: Rhythm = rhythm('day', 'clear')

  private fill(s: Suite, r: Rng): void {
    const { day, time } = this, night = time === 'night'
    if (s.room.secret) return this.lights.set(s, 'on')
    if (s.room.vacant) return this.lights.set(s, 'lamp')
    if (s.shop) return this.shop(s, r)
    const inn = day.home[s.tenants] * (s.front ? 1 : 0.62), work = s.tenants !== 'flats' && s.tenants !== 'hotel'
    if (!this.free.length || !r.chance(inn)) return this.lights.set(s, r.chance(day.left) ? r.pick(['on', 'on', 'lamp', 'dodgy'] as const) : 'off')
    if (r.chance(0.1) && this.scene(s, r)) return
    if (!work && !s.goods.some((g) => JOBS[g.put.key]?.lie) && r.chance(day.asleep * 0.75)) {
      if (r.chance(day.rising)) this.dawn.push({ suite: s, left: r.chance(0.2) ? r.range(1, 8) : r.range(6, 110) })
      return this.lights.set(s, r.chance(0.1) ? 'lamp' : 'off')
    }
    // Sleep is decided by the clock. Including the bed again as a
    // daytime activity sent awake tenants straight back to sleep.
    const bed = s.goods.find(g => JOBS[g.put.key]?.lie)
    const jobs = s.goods.filter(g => JOBS[g.put.key] && !JOBS[g.put.key]?.lie)
    const telly = s.goods.some(g => g.put.key === 'telly'), soft = jobs.find(g => SOFTS.has(g.put.key))
    const usual = (): Mood => r.pick(work ? ['cool', 'cool', 'cool', 'on', 'on', 'dodgy'] as const : ['on', 'on', 'on', 'on', 'lamp', 'lamp', 'cool', 'dodgy', 'candle'] as const)
    if (bed && r.chance(day.asleep)) {
      const job = JOBS[bed.put.key], p = this.enter(s, r, [this.at(s, bed, [1e9, 1e9])!], { ...job?.order }, job?.name ?? 'Somebody asleep')
      // the alarm goes off at a different time in every room
      if (p && r.chance(day.rising)) {
        const stops: Stop[] = []
        this.wander(s, r, stops, r.int(2, 4), RISING)
        if (stops[0]) p.plan = { left: r.chance(0.3) ? r.range(1, 8) : r.range(6, 95), stops, mood: r.pick(['on', 'on', 'lamp'] as const) }
      }
      return this.lights.set(s, r.pick([job?.mood ?? 'off', 'off', 'off', 'lamp', 'telly'] as const))
    }
    if (telly && soft && r.chance(0.7)) {
      this.enter(s, r, [{ ...this.at(s, soft, [1e9, 1e9])!, act: r.pick(['sit', 'slump', 'cheer'] as const), prop: r.pick(['none', 'mug'] as const) }], { wear: 'home' }, 'Somebody watching telly')
      return this.lights.set(s, r.chance(0.75) ? 'telly' : usual())
    }
    const wear: Order = { wear: work ? 'office' : night && r.chance(0.4) ? 'bed' : 'home' }
    const item = jobs[0] && r.chance(.72) ? r.pick([jobs[0], ...jobs]) : undefined, job = item && JOBS[item.put.key]
    const stops: Stop[] = []
    const stop = item && this.at(s, item, r.chance(0.45) ? [1e9, 1e9] : [6, 16])
    if (stop) stops.push(stop)
    if (stops[0]?.secs[0] !== 1e9) this.wander(s, r, stops, r.int(2, 4))
    const p = this.enter(s, r, stops, { ...wear, ...job?.order }, job?.name ?? r.pick(['Resident', 'Somebody pacing up and down', 'Somebody at home', 'Nosy neighbour', 'Somebody minding their own business']))
    this.lights.set(s, job?.mood ?? usual())
    if (p && bed && r.chance(day.retiring)) p.plan = { left: r.range(8, 100), stops: [this.at(s, bed, [1e9, 1e9])!], mood: r.chance(0.8) ? 'off' : 'lamp' }
    else if (r.chance(0.24)) this.company(s, r, wear)
  }

  /** Somebody to talk to, or at least somebody else. */
  private company(s: Suite, r: Rng, wear: Order): void {
    const spot = this.floor(s).pair(r)
    if (spot && r.chance(0.6)) {
      const act = r.pick(['chat', 'chat', 'chat', 'argue', 'dance'] as const)
      for (const p of spot) this.enter(s, r, [{ ...p, act, secs: [1e9, 1e9], prop: 'none', on: null, window: false }], wear, act === 'argue' ? 'Half of an argument' : act === 'dance' ? 'Dance partner' : 'Somebody with gossip')
      return
    }
    const stops: Stop[] = []
    this.wander(s, r, stops, 3)
    this.enter(s, r, stops, wear, 'Flatmate')
  }

  /** Fill `stops` up to `n` places that can be walked between without climbing over anything. */
  private wander(s: Suite, r: Rng, stops: Stop[], n: number, acts: readonly [Act, ...Act[]] = IN_ROOM): void {
    const floor = this.floor(s), look = floor.window(r)
    // the best place in any room is where you can see out of it
    if (look && r.chance(Math.min(0.95, (s.front ? 0.65 : 0.35) + this.day.staring)) && stops.every((p) => floor.clear(p, look))) {
      const act = r.pick(AT_WINDOW)
      stops.push({ ...look, act, secs: [4, 11], prop: HANDS[act] ?? 'none', on: null, window: true })
    }
    for (let i = 0; i < 24 && stops.length < n; i++) {
      const p = floor.any(r)
      if (!p) break
      if (stops.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 1 || !floor.clear(p, q))) continue
      const act = r.pick(acts)
      stops.push({ ...p, act, secs: [2, 8], prop: HANDS[act] ?? 'none', on: null, window: false })
    }
  }

  private at(s: Suite, g: Suite['goods'][number], secs: readonly [number, number]): Stop | null {
    return placeAt(this.floor(s), s, g, secs)
  }

  private enter(s: Suite, r: Rng, stops: Stop[], order: Order, name: string, pace: Resident['pace'] = 'walk'): Resident | null {
    if (s.through && !stops.length) return null
    if (!stops.length) this.wander(s, r, stops, 2)
    if (!stops.length) return null
    const actor = this.free.pop()
    if (!actor) return null
    const i = r.int(0, stops.length - 1), stop = stops[i]!, who = somebody(r, { wear: 'home', ...order })
    actor.cast(who, s.spot(stop.x, stop.z), stop.yaw, name)
    const p: Resident = { actor, suite: s, stops, i, wait: r.range(...stop.secs) * r(), walking: false, pace, scare: 0, scared: 'cower', prop: pace === 'sneak' ? 'sack' : 'none', last: this.t - r() * UNSEEN, near: -1, posed: this.t - 1, told: false, plan: null }
    this.settle(p, stop, 1e3)
    this.people.push(p)
    s.people.push(actor.thing)
    return p
  }

  private shop(s: Suite, r: Rng): void {
    // shut. Somebody may still be counting the money
    if (!this.day.shops && !r.chance(0.2)) return this.lights.set(s, r.pick(['off', 'off', 'lamp', 'dodgy'] as const))
    this.lights.set(s, r.chance(0.12) ? 'dodgy' : 'on')
    const g = s.goods.find((x) => JOBS[x.put.key])
    const at = g && this.at(s, g, [1e9, 1e9])
    if (g && at) this.enter(s, r, [at], { ...JOBS[g.put.key]?.order }, JOBS[g.put.key]?.name ?? 'Shopkeeper')
    for (let i = r.chance(0.35 + this.day.out * 0.65) ? r.int(0, 2) : 0; i > 0; i--) {
      const stops: Stop[] = []
      this.wander(s, r, stops, 4, ['stand', 'scratch', 'peer', 'text', 'gawp'])
      this.enter(s, r, stops, { wear: 'street' }, r.pick(['Customer', 'Somebody just looking', 'Window shopper']))
    }
  }

  /** Rooms with a story. */
  private scene(s: Suite, r: Rng): boolean {
    const floor = this.floor(s), scene = r.pick(SCENES[this.time]), still = (p: Spot, act: Act, prop: Prop = 'none'): Stop[] => [{ ...p, act, secs: [1e9, 1e9], prop, on: null, window: false }]
    switch (scene) {
      case 'burglar': {
        const stops: Stop[] = []
        this.wander(s, r, stops, 4, ['peer', 'peer', 'lookout'])
        if (stops.length < 2) return false
        for (const stop of stops) Object.assign(stop, { act: stop.window ? 'lookout' : 'peer', prop: 'sack', secs: [1.5, 4] })
        const p = this.enter(s, r, stops, { hat: 'balaclava', garment: 'none', coat: 0x2b2c38, legs: 0x2b2c38, prop: 'sack' }, 'Burglar, at work', 'sneak')
        if (p) p.actor.onHit = () => this.site.events.reward('Interrupted a burglary', 1500)
        this.lights.set(s, 'torch')
        return true
      }
      case 'quarrel': case 'party': {
        const spots = scene === 'party' ? floor.some(r, r.int(3, 5)) : floor.pair(r)
        if (!spots || spots.length < 2) return false
        for (const p of spots) this.enter(s, r, still(p, scene === 'quarrel' ? 'argue' : r.pick(['dance', 'dance', 'disco', 'twist', 'jumps', 'drink'] as const)), { wear: 'street', hat: scene === 'party' ? r.pick(['party', 'party', 'none', 'top'] as const) : 'none', prop: 'none' }, scene === 'party' ? 'Party guest' : 'Half of an argument')
        this.lights.set(s, scene === 'party' ? 'party' : 'on')
        return true
      }
      case 'keepfit': {
        const act = r.pick(['jumps', 'stretch', 'jog', 'twist'] as const), spots = floor.some(r, 3)
        if (spots.length < 2) return false
        for (const p of spots) this.enter(s, r, still({ ...p, yaw: s.yaw }, act), { garment: 'none', hat: 'none', shorts: true }, 'Keep fit class')
        this.lights.set(s, 'on')
        return true
      }
      case 'surprise': {
        const spots = floor.some(r, 4)
        if (spots.length < 3) return false
        for (const p of spots) this.enter(s, r, still({ ...p, yaw: s.yaw }, 'cower'), { hat: 'party', garment: 'none' }, 'Surprise party guest')
        this.lights.set(s, 'off')
        this.surprises.push({ suite: s, t: r.range(2, 9), lit: false })
        return true
      }
      case 'bounce': {
        const bed = s.goods.find((g) => g.put.key === 'bed' || g.put.key === 'sofa' || g.put.key === 'waterbed')
        if (!bed) return false
        const p = this.enter(s, r, [{ x: bed.put.x, z: bed.put.z, yaw: s.yaw, act: 'jumps', secs: [1e9, 1e9], prop: 'none', on: { support: bed.thing, x: bed.put.x, z: bed.put.z, lift: 0.55, lie: false }, window: false }], { wear: 'bed' }, 'Grown adult jumping on the furniture')
        this.lights.set(s, 'on')
        return p !== null
      }
      case 'cleaner': case 'decorator': {
        const stops: Stop[] = [], job = scene === 'cleaner' ? 'sweep' as const : 'paint' as const
        this.wander(s, r, stops, 4, [job])
        if (stops.length < 2) return false
        for (const p of stops) Object.assign(p, { act: job, prop: scene === 'cleaner' ? 'broom' : 'brush', secs: [3, 7] })
        this.enter(s, r, stops, { garment: scene === 'cleaner' ? 'apron' : 'dungarees', hat: scene === 'cleaner' ? 'none' : 'cap' }, scene === 'cleaner' ? 'Night cleaner' : 'Decorator')
        this.lights.set(s, 'on')
        return true
      }
      default: { const never: never = scene; throw new Error(String(never)) }
    }
  }

  /** Everybody in a room to the window, doing `act`. */
  toWindow(s: Suite, act: Act): void {
    const spots = [-0.45, 0.5]
    let n = 0
    for (const p of this.people) if (!p.visiting && p.suite === s) {
      const x = spots[n++]
      if (x === undefined || !p.actor.up) continue
      p.before ??= { stops: p.stops, i: p.i, pace: p.pace }
      p.stops = [{ x, z: 0.62, yaw: s.yaw, act, secs: [1e9, 1e9], prop: 'none', on: null, window: false }]
      p.i = 0
      p.pace = 'walk'
      p.scare = 0
      p.walking = true
    }
  }
  /** It is over. As you were. */
  asYouWere(s: Suite): void {
    for (const p of this.people) if (p.suite === s && p.before) {
      Object.assign(p, p.before)
      p.before = null
      p.walking = true
    }
  }

  /** Something went off, or somebody did. */
  scare(at: THREE.Vector3, radius: number): void {
    for (const p of this.people) if (!p.visiting && p.actor.up && p.actor.at.distanceToSquared(at) < radius ** 2) {
      p.scare = 2.5 + this.site.rng() * 4
      p.scared = this.site.rng.chance(0.75) ? 'cower' : 'gawp'
      if (this.site.rng.chance(0.35)) this.lights.trip(p.suite, p.scare)
    }
  }

  /** Only resume the walk to the old stop in the same room. */
  putDown(actor: Actor): boolean {
    const p = this.people.find(r => r.actor === actor)
    if (!p) return false
    const { suite: s } = p
    const d = actor.at.clone().sub(s.spot(0, s.deep / 2)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -s.yaw)
    p.visiting = s.lost || Math.abs(d.y) > .25 || Math.abs(d.x) > s.w / 2 || Math.abs(d.z) > s.deep / 2
    const i = s.people.indexOf(actor.thing)
    if (p.visiting && i >= 0) s.people.splice(i, 1)
    if (!p.visiting && i < 0) s.people.push(actor.thing)
    p.walking = true
    p.aside = null
    actor.do(p.visiting ? 'lookout' : 'scratch')
    return p.visiting
  }

  /** Once a frame. Whoever is too far away to see gets fewer frames, not less time, and whoever is not in the picture only gets to where they are going. */
  update(dt: number, camera: THREE.PerspectiveCamera): void {
    const you = this.site.events.claimant(), frame = this.frame++, now = this.t += dt, eye = camera.position
    this.waited += dt
    if (frame % 8 === 0) {
      this.life(this.waited)
      this.waited = 0
    }
    this.crowd.look(camera)
    for (let k = 0; k < this.people.length; k++) {
      const p = this.people[k]
      if (!p?.actor.shown) continue
      const { actor } = p, seen = this.crowd.sees(actor.fig.p) || this.crowd.inMirror(actor.fig.p)
      if (!seen) {
        p.near = -1
        if (now - p.last < (p.pace === 'sneak' ? TORCH : UNSEEN) && !(you && actor.at.distanceToSquared(you) < REACH ** 2)) continue
      // everybody in reach of the eye gets every frame, across the street every other one, and the rest take turns. Whoever has just come into view goes first
      } else if ((p.near === 0 || p.near === 1) && (frame + k) % (p.near ? 2 : 6)) continue
      const h = Math.min(UNSEEN + 0.1, now - p.last)
      p.last = now
      if (actor.up && !p.visiting) this.live(p, h, you, dt)
      else actor.fig.shade = 1
      // or that step may just have taken them into it
      if (!seen && !this.crowd.sees(actor.fig.p) && !this.crowd.inMirror(actor.fig.p)) continue
      const d = actor.at.distanceToSquared(eye)
      p.near = d < CLOSE ** 2 || actor.thing.state === 'loose' ? 2 : d < NEAR ** 2 ? 1 : 0
      // all the time they were out of the picture in one go, so that they are found in the middle of it
      actor.animate(now - p.posed)
      p.posed = now
    }
  }

  private life(dt: number): void {
    const r = this.site.rng
    for (const p of this.people) if (p.plan && !p.visiting && !p.before && p.actor.up && p.scare <= 0 && (p.plan.left -= dt) < 0) {
      if (!p.suite.lost) this.lights.set(p.suite, p.plan.mood)
      p.stops = p.plan.stops
      p.i = 0
      p.walking = true
      p.plan = null
    }
    for (let i = this.dawn.length - 1; i >= 0; i--) {
      const d = this.dawn[i]
      if (!d || (d.left -= dt) > 0) continue
      this.dawn.splice(i, 1)
      if (d.suite.lost) continue
      const stops: Stop[] = []
      this.wander(d.suite, r, stops, r.int(2, 4), RISING)
      this.enter(d.suite, r, stops, { wear: r.chance(0.6) ? 'bed' : 'home' }, 'Somebody who has just got up')
      this.lights.set(d.suite, r.pick(['on', 'on', 'on', 'lamp', 'cool'] as const))
    }
    for (const s of this.surprises) if ((s.t -= dt) < 0 && !s.suite.lost) {
      s.lit = !s.lit
      s.t = s.lit ? 4.5 : r.range(6, 14)
      this.lights.set(s.suite, s.lit ? 'party' : 'off')
      for (const p of this.people) if (!p.visiting && p.suite === s.suite) for (const stop of p.stops) {
        stop.act = s.lit ? 'hail' : 'cower'
        p.actor.do(stop.act)
      }
    }
  }

  /** `gaze` is what they would rather look at than what they came here for. */
  private settle(p: Resident, s: Stop, rate: number, dt = 1, gaze: { yaw: number; act: Act } | null = null): void {
    const { actor, suite } = p, k = 1 - Math.exp(-rate * dt)
    const to = s.on ?? s
    const spot = suite.spot(to.x, to.z)
    if (s.on) spot.y += s.on.lift
    actor.at.lerp(spot, k)
    actor.turn(gaze?.yaw ?? s.yaw, gaze ? 5 : rate, dt)
    actor.recline(s.on?.lie ?? false, dt)
    actor.fig.seated = !!s.on?.seat
    actor.eyes.turn = 0
    actor.do(gaze?.act ?? s.act)
    actor.hold(p.pace === 'sneak' ? 'sack' : s.prop)
    actor.place()
  }

  private live(p: Resident, dt: number, you: THREE.Vector3 | null, frame: number): void {
    const { actor, suite } = p, stop = p.stops[p.i], lit = this.lights.glow(suite, actor.at)
    actor.fig.shade = 0.34 + 0.66 * Math.min(1, lit)
    actor.fig.glow = lit * 0.12
    if (!stop) return
    if (stop.on?.support.displaced) {
      stop.on = null
      stop.act = 'stand'
      stop.prop = 'none'
      actor.fig.seated = false
      actor.hold('none')
      p.walking = true
    }
    if (you) this.meet(p, stop, you)
    actor.brace = actor.eyes.nod = 0
    p.scare -= dt
    if (p.scare > 0) {
      // A guest can keep someone startled for minutes. They still
      // settle onto the floor if their furniture has been swept away.
      const inBed = !p.walking && !!stop.on?.lie
      if (p.walking) {
        actor.fig.seated = false
        actor.at.y = damp(actor.at.y, suite.spot(0, 0).y, 10, dt)
      }
      actor.recline(inBed, dt)
      if (actor.fig.prop === 'paper') actor.hold('none')
      actor.eyes.turn = 0
      const guest = !inBed && you ? this.site.events.pedestrian()?.pos : undefined
      // Start a reaction on this frame. Catch-up time from before
      // the visitor arrived mustn't propel a shopper across the room.
      if (!guest || p.before || !makeRoom(p, stop, guest, this.floor(suite), this.site, frame)) {
        actor.do(inBed ? 'wake' : p.scared)
        if (!inBed && you) faceGuest(p, you, guest, dt)
      }
      actor.place()
      return
    }
    p.aside = undefined
    if (!p.walking) {
      this.settle(p, stop, 9, dt, you && stop.window ? this.gaze(actor, you) : null)
      p.wait -= dt
      if (p.wait > 0 || p.stops.length < 2) return
      p.i = (p.i + this.site.rng.int(1, p.stops.length - 1)) % p.stops.length
      p.walking = true
      return
    }
    const to = suite.spot(stop.x, stop.z), dx = to.x - actor.at.x, dz = to.z - actor.at.z, far = Math.hypot(dx, dz), v = p.pace === 'sneak' ? 0.8 : actor.who.gait.walk, d = Math.min(far, v * dt)
    actor.recline(false, dt)
    actor.fig.seated = false
    actor.eyes.turn = 0
    actor.do(p.pace)
    actor.at.y = damp(actor.at.y, to.y, 10, dt)
    actor.turn(Math.atan2(dx, dz), 9, dt)
    if (far > 0.001) actor.at.addScaledVector(V.set(dx / far, 0, dz / far), d)
    actor.paces(d)
    actor.place()
    if (p.pace === 'sneak') this.lights.carry(suite, V.copy(actor.at).setY(actor.at.y + 0.2))
    if (far < 0.08) {
      p.walking = false
      p.wait = this.site.rng.range(...stop.secs)
    }
  }

  /** You have arrived, or are about to. */
  private meet(p: Resident, stop: Stop, you: THREE.Vector3): void {
    const { actor, suite } = p, d = actor.at.distanceTo(you)
    if (d < 6.5 && Math.abs(you.y - actor.at.y) < 2.2 && you.distanceTo(suite.at) < Math.max(suite.w, suite.deep) * 0.62) {
      const visitor = this.site.events.pedestrian()
      const walking = visitor && visitor.vel.lengthSq() < 5.3 ** 2 && !suite.lost
      if (p.scare <= 0) p.scared = walking && suite.shop && this.day.shops
        ? this.site.rng.pick(['wave', 'wave', 'gawp']) : this.site.rng.pick(['cower', 'cower', 'hail', 'argue'])
      p.scare = Math.max(p.scare, 2.5)
      this.lights.startle(suite)
      if (!p.told && !suite.people.some((t) => this.people.some((q) => q.actor.thing === t && q.told))) {
        p.told = true
        const greeting = !walking ? GUEST : !suite.shop ? VISIT : this.day.shops ? SHOP : ['We’re closed!', 'I just locked that.'] as const
        const line = p.pace === 'sneak' ? 'I live here! Honest!' : stop.on?.lie ? 'Zzz... what?!' : this.site.rng.pick(greeting)
        this.site.events.shout(line, actor.at.clone().setY(actor.at.y + 1.3))
      }
    }
  }
  /** Somebody is flying past the window. */
  private gaze({ at }: Actor, you: THREE.Vector3): { yaw: number; act: Act } | null {
    const d = at.distanceTo(you)
    return d < 24 ? { yaw: Math.atan2(you.x - at.x, you.z - at.z), act: d < 13 ? 'gawp' : 'point' } : null
  }

  /** For the tests, and for whoever is counting. */
  tally(): { people: number; walking: number; acts: Record<string, number> } {
    const acts: Record<string, number> = {}
    for (const p of this.people) acts[p.actor.act] = (acts[p.actor.act] ?? 0) + 1
    return { people: this.people.length, walking: this.people.filter((p) => p.stops.length > 1).length, acts }
  }
}
