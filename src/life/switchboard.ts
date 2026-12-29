import * as THREE from 'three'
import { POOLED, shine, warm, type RoomLights, type Light, type Mood } from '../gfx/lights.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from '../world/context.ts'
import type { Suite } from '../world/shell.ts'

interface Circuit {
  suite: Suite
  room: number
  mood: Mood
  /** What it goes back to. */
  usual: Mood
  seed: number
  now: Light
  /** Where the light is, for lights that are somewhere. */
  source: THREE.Vector3
  reach: number
  /** Seconds left of whatever is wrong with it. */
  tripped: number
  painted: number
  /** Where the light was at the time. */
  from: THREE.Vector3
  /** Close enough to see it flicker, and flickering. */
  busy: boolean
}
/** How far each of them gets, in metres. */
const REACH: Partial<Record<Mood, number>> = { lamp: 4.6, telly: 4.8, candle: 3.6, fire: 6, torch: 2.6 }
const out = (t: Thing): boolean => t.state !== 'home' || t.knocked
const NEXT: Light = { r: 0, g: 0, b: 0, lamp: 0 }, V = new THREE.Vector3()

/** Every light switch in town. */
export class Switchboard {
  private readonly lights: RoomLights
  private readonly circuits = new Map<Suite, Circuit>()
  private readonly list: Circuit[] = []
  private readonly site: Site
  private t = 0
  private frame = 0
  private fade = 4
  /** Hold flicker and colour effects steady while keeping switches live. */
  calm = false
  /** Share of empty rooms with a light left on, at this hour. */
  left = 0.4
  /** Seconds of a power cut left. */
  private cut = 0

  constructor(site: Site, suites: readonly Suite[]) {
    this.site = site
    this.lights = site.lighting
    suites.forEach((suite, i) => {
      const c: Circuit = { suite, room: suite.room.decor.room ?? 0, mood: 'on', usual: 'on', seed: (i * 7.31) % 13, now: { r: 1, g: 1, b: 1, lamp: 1 }, source: suite.at.clone(), reach: 0, tripped: 0, painted: -1, from: suite.at.clone(), busy: true }
      this.circuits.set(suite, c)
      this.list.push(c)
    })
  }
  private of(s: Suite): Circuit {
    const c = this.circuits.get(s)
    if (!c) throw new Error('A room with no electricity')
    return c
  }

  set(s: Suite, mood: Mood): void {
    const c = this.of(s)
    c.mood = c.usual = mood
    c.reach = REACH[mood] ?? 0
    const at = s.goods.find((g) => g.put.key === (mood === 'telly' ? 'telly' : 'candles'))
    if (at) c.source.copy(at.thing.home.p).y += 0.4
    else c.source.copy(s.spot(s.w * 0.28 * (c.seed > 6 ? 1 : -1), s.front ? 1.7 : s.deep - 1.7))
    if (POOLED.has(mood)) this.lights.pool(c.room, c.source.x, c.source.y, c.source.z, c.reach)
    else this.lights.pool(c.room, s.at.x, s.at.y, s.at.z, -s.w)
  }
  mood(s: Suite): Mood {
    return this.of(s).mood
  }
  /** Hold a torch somewhere. */
  carry(s: Suite, at: THREE.Vector3): void {
    const c = this.of(s)
    c.source.copy(at)
    this.lights.pool(c.room, at.x, at.y, at.z, c.reach)
  }
  /** It was a very big bang. */
  trip(s: Suite, seconds: number): void {
    this.of(s).tripped = seconds
  }
  /** Somebody heard something and found the switch. */
  startle(s: Suite): void {
    const c = this.of(s)
    if (c.mood === 'off' || c.mood === 'torch' || c.mood === 'lamp') this.set(s, 'on')
  }
  /** The whole town, for a while. */
  outage(seconds: number): void {
    this.cut = seconds
  }
  get dark(): boolean {
    return this.cut > 0
  }

  powered(s: Suite): boolean {
    return !s.lost && !this.dark && this.of(s).tripped <= 0
  }

  /** The share of the light that gets as far as `at`. People are lit a bit further out than furniture: `spare`. */
  private fall(c: Circuit, at: THREE.Vector3, spare = 0): number {
    return POOLED.has(c.mood) ? 0.05 + 1.1 * (1 - Math.min(1, V.copy(at).distanceTo(c.source) / (c.reach + spare))) ** 2 : 1
  }
  /** How well somebody at `at` is lit. */
  glow(s: Suite, at: THREE.Vector3): number {
    const c = this.of(s)
    return Math.max(c.now.r, c.now.g, c.now.b) * this.fall(c, at, 0.6)
  }

  update(dt: number, eye: THREE.Vector3): void {
    this.t += dt
    this.cut -= dt
    const frame = this.frame++, r = this.site.rng
    // somewhere, somebody is always going to bed
    if ((this.fade -= dt) < 0) {
      this.fade = r.range(0.25, 1.4)
      const c = this.list[r.int(0, this.list.length - 1)]
      if (c && !c.suite.shop && !c.suite.people.length && !c.suite.room.secret) this.set(c.suite, r.chance(this.left) ? r.pick(['on', 'lamp', 'cool']) : 'off')
    }
    for (let i = 0; i < this.list.length; i++) {
      const c = this.list[i]
      if (!c || (!c.busy && (frame + i) % 6)) continue
      const near = c.suite.at.distanceToSquared(eye) < 34 ** 2
      c.tripped -= c.busy ? dt : dt * 6
      const mood: Mood = c.suite.lost || this.cut > 0 ? 'off' : c.tripped > 0 ? 'dodgy' : c.mood
      // An idle circuit is polled every sixth frame. Start a visible fade
      // with one frame of light, even when it just woke up.
      c.busy = warm(c.now, shine(mood, this.calm ? 0 : this.t, c.seed, NEXT), near ? dt : dt * 6) && near
      this.lights.set(c.room, c.now.r, c.now.g, c.now.b, c.now.lamp)
      this.furniture(c)
    }
  }

  private furniture(c: Circuit): void {
    // only when it can be seen to have changed
    let sum = Math.round(c.now.r * 14) * 961 + Math.round(c.now.g * 14) * 31 + Math.round(c.now.b * 14)
    // out in the street there is daylight
    for (const g of c.suite.goods) if (out(g.thing)) sum += 29791
    if (sum === c.painted && c.source.distanceToSquared(c.from) < 0.04) return
    c.painted = sum
    c.from.copy(c.source)
    for (const g of c.suite.goods) {
      const away = out(g.thing), k = this.fall(c, g.thing.home.p)
      const lit = (x: number): number => away ? 1 : 0.32 + 0.68 * Math.min(1, x * k)
      this.site.goods.tint(g.piece, lit(c.now.r), lit(c.now.g), lit(c.now.b))
      if (g.parts) for (const id of g.parts) this.site.goods.tint(id, lit(c.now.r), lit(c.now.g), lit(c.now.b))
    }
  }

  reset(): void {
    this.cut = 0
    for (const c of this.list) {
      c.tripped = 0
      c.painted = -1
    }
  }
}
