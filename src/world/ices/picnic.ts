import * as THREE from 'three'
import { clamp, damp, makeRng, wrap } from '../../core/math.ts'
import { Actor } from '../../life/actor.ts'
import type { Act } from '../../life/acts.ts'
import type { Prop } from '../../life/body.ts'
import { somebody, type Character } from '../../life/looks.ts'
import type { Strike, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Yards } from '../streets/yards.ts'
import { BAYS } from './bays.ts'
import { MINT, ROSE } from './cornet.ts'
import { courts } from './courts.ts'
import { Draughts } from './draughts.ts'
import type { Ices } from './service.ts'
import { SEAT, table } from './table.ts'
import { birthday, setting, type Treat } from './treats.ts'

const LEAF = 0x2e8558, SUN = 0xffb325, BLUE = 0x297fbe
type Seat = readonly [side: number, along: number, item?: Prop]
interface Layout {
  stop: number
  x: number
  z: number
  angle: number
  stripe?: number
  goods: readonly [Treat, number][]
  seats: Seat[]
  game?: number
  cake?: boolean
}

const places: Layout[] = [
  { stop: 0, x: 57.68, z: -168.66, angle: .067, stripe: ROSE,
    goods: [['float', -.86], ['party', .42]], seats: [[1, -.46, 'cornet'], [-1, -.45], [-1, .53, 'mug']] },
  { stop: 0, x: 61.92, z: -166.81, angle: 1.525, stripe: MINT,
    goods: [['float', .94], ['float', -.89]], seats: [[1, .48], [-1, .496, 'cornet']] },
  { stop: 0, x: 65.99, z: -168.81, angle: -.21, stripe: ROSE,
    goods: [['picnic', .788]], seats: [[-1, -.325, 'phone']] },
  { stop: 1, x: 102.32, z: 36.04, angle: -.196,
    goods: [['party', -.852]], game: .11, seats: [[-1, .11], [1, .11]] },
  { stop: 1, x: 106.32, z: 38.21, angle: -1.473, stripe: SUN,
    goods: [['picnic', .916], ['float', -.556]], seats: [[-1, -.45, 'mug'], [1, -.41], [1, .46, 'cornet']] },
  { stop: 1, x: 103.76, z: 42.42, angle: .174, stripe: LEAF,
    goods: [['picnic', -.79]], seats: [[-1, .57, 'paper']] },
  { stop: 2, x: 44.28, z: 128.51, angle: -1.386, stripe: BLUE,
    goods: [['party', .864], ['picnic', -.418]], seats: [[1, -.46, 'phone'], [-1, -.46]] },
  { stop: 2, x: 48.45, z: 127.4, angle: -Math.PI / 2, cake: true,
    goods: [['party', .88]], seats: [[-1, .244], [1, .246]] },
  { stop: 2, x: 52.42, z: 129.49, angle: -1.68, stripe: SUN,
    goods: [['float', -.939], ['party', .831]], seats: [[-1, .448, 'cornet'], [1, .473], [-1, -.441]] },
  { stop: 3, x: -101.84, z: 60.18, angle: .218, stripe: LEAF,
    goods: [['books', .872]], seats: [[1, -.445, 'paper'], [-1, .457, 'mug']] },
  { stop: 3, x: -105.06, z: 62.19, angle: 1.654,
    goods: [['books', -.902], ['books', .881]], seats: [[1, .013, 'paper'], [-1, .041]] },
]

interface Guest { actor: Actor; who: Character; at: THREE.Vector3; face: number; phase: number; notice: number }
interface Meal {
  place: Layout
  bench: Thing
  plates: Thing[]
  game?: Draughts
  guests: Guest[]
  spilled: boolean
  startled: number
  watch?: THREE.Vector3
  warning: number
}

const identity = ['Seaside regular', 'Park picnicker', 'Birthday guest', 'Book club member']
const pose = (prop: Prop): Act => prop === 'paper' ? 'read' : prop === 'phone' ? 'text' : prop === 'mug' ? 'drink' : 'chat'

export class Picnic {
  readonly cake: Thing
  readonly meals: Meal[] = []
  private readonly s: Site
  private readonly ices: Ices
  private readonly flicker: (time: number) => void
  private party = -9
  constructor(s: Site, y: Yards, ices: Ices) {
    this.s = s
    this.ices = ices
    courts(s, y)
    let sponge: ReturnType<typeof birthday> | undefined
    for (const place of places) {
      const { x, z, angle, stripe, goods, cake } = place
      const bench = table(s, x, z, angle, stripe, (_, hit) => this.thump(meal, hit))
      const game = place.game === undefined ? undefined : new Draughts(s, bench, place.game)
      const meal: Meal = { place, bench, game, plates: [], guests: [], spilled: false, startled: -9, warning: -9 }
      for (const [kind, offset] of goods)
        meal.plates.push(setting(s, bench, kind, offset, () => { meal.startled = s.time }))
      if (game) meal.plates.push(game.board)
      if (cake) {
        sponge = birthday(s, bench, () => {
          this.party = s.time
          s.later(.234, () => {
            if (this.meals.some(m => m.place.stop === 2 && m.guests.some(g => g.actor.up)))
              s.sound.play('roar', { at: bench.home.p, k: .69 })
          })
        })
        meal.plates.push(sponge.cake)
      }
      this.meals.push(meal)
    }
    if (!sponge) throw Error('No birthday table')
    this.cake = sponge.cake
    this.flicker = sponge.flicker
  }

  fill(): void {
    const r = makeRng(821), { s } = this
    for (const { place, bench, guests } of this.meals) for (const [side, offset, prop] of place.seats) {
      const actor = new Actor(s, s.crowd, { indoors: false, rng: r, seated: true })
      s.extras.push(actor)
      const who = somebody(r, {
        hat: place.stop === 2 ? 'party' : r.pick(['cap', 'sun', 'glasses', 'none', 'none']),
        garment: r.pick(['none', 'none', 'dungarees', 'tie', 'coat']), prop: prop ?? 'none',
        build: r.pick([0, 1, 3, 5]),
      })
      // Their reach is fitted to two adjacent squares. The usual
      // variation in arm length is almost a whole square.
      if (place.game !== undefined) {
        who.look = { ...who.look, wide: 1.2, tall: .97, belly: 1,
          coat: side < 0 ? 0x267f99 : 0xc04336, hat: side < 0 ? 'cap' : 'glasses',
          garment: side < 0 ? 'none' : 'dungarees', cut: side < 0 ? 'short' : 'quiff' }
      }
      const at = new THREE.Vector3(offset, 0, side * .754).applyQuaternion(bench.home.q).add(bench.home.p)
      at.y = SEAT + .473
      guests.push({ actor, who, at, face: place.angle + (side > 0 ? Math.PI : 0), phase: r() * 6.28, notice: 0 })
    }
  }

  reset(): void {
    this.party = -9
    for (const m of this.meals) {
      m.spilled = false
      m.startled = m.warning = -9
      m.watch = undefined
      for (const [i, guest] of m.guests.entries()) {
        const { actor, who, at, face, phase } = guest
        guest.notice = 0
        actor.cast(who, at, face, identity[m.place.stop]!)
        actor.fig.seated = true
        actor.do(pose(actor.fig.prop), phase)
        actor.onHit = () => { m.startled = this.s.time }
        if (m.game) actor.gesture = pose => m.game!.reach(i, pose)
      }
    }
  }

  /** A low dish sits behind the edge of the table. A thump on that
   * end tosses it up, even when the hand only reaches the wood. */
  private thump(m: Meal, { at, v }: Strike): void {
    if (m.bench.state !== 'home' || at.y < SEAT + .11) return
    if (m.game && m.game.board.state === 'home') return m.game.thump(this.s)
    let closest: Thing | undefined, near = .67 ** 2
    for (const plate of m.plates) {
      if (plate === this.cake || plate.state !== 'home') continue
      const d = at.distanceToSquared(plate.home.p)
      if (d < near) { closest = plate; near = d }
    }
    if (!closest) return
    const t = closest
    t.loosen()
    t.body.setLinvel(v.clone().multiplyScalar(.33).setY(2.26), true)
    t.body.setAngvel({ x: v.z, y: .72, z: -v.x }, true)
    if (!t.knocked) t.spec.onKnock?.(t, 3)
    this.s.events.wrecked([t], at)
  }

  /** Unseat everyone and carry some momentum into the tableware.
   * Already airborne guests and plates keep their own velocities. */
  private tip(m: Meal): void {
    m.spilled = true
    const { bench, guests, plates } = m
    // Follow the commotion next door, even if it happened behind us.
    for (const other of this.meals) if (!other.spilled && other.place.stop === m.place.stop) {
      other.warning = this.s.time
      other.watch = bench.home.p
    }
    const tipped: Thing[] = []
    const kick = (t: Thing, up: number) => {
      if (t.state !== 'home') return
      const v = new THREE.Vector3().copy(bench.body.linvel()).multiplyScalar(.54).clampLength(0, 7.2)
      const spread = new THREE.Vector3().copy(t.body.translation()).sub(bench.home.p)
      v.y = up + Math.max(0, v.y)
      v.x += spread.x * 1.71
      v.z += spread.z * 1.71
      t.loosen()
      t.body.setLinvel(v, true)
      t.body.setAngvel({ x: spread.z * 4.54, y: 1.7, z: -spread.x * 3.64 }, true)
      if (!t.knocked) {
        t.spec.onKnock?.(t, v.length())
        tipped.push(t)
      }
    }
    for (const plate of plates) kick(plate, 2.21)
    for (const { actor } of guests) kick(actor.thing, 2.78)
    this.s.events.wrecked(tipped, bench.home.p)
  }

  /** Brace just before a car crosses the benches. Ordinary traffic
   * along the kerb, however fast, leaves lunch in peace. */
  private lookOut(cars: readonly Thing[]): void {
    const car = cars.find(t => t.spec.axles?.occupied)
    if (!car || car.state !== 'home') return
    const { x, z } = car.before, speed2 = x * x + z * z
    if (speed2 < 5.5 ** 2) return
    const p = car.body.translation()
    if (p.y > 2.46 || p.y < -.12) return
    const horizon = .48 + 1.84 / Math.sqrt(speed2)
    for (const m of this.meals) {
      if (m.spilled || this.s.time - m.warning < 1.86) continue
      const dx = m.place.x - p.x, dz = m.place.z - p.z
      const time = (dx * x + dz * z) / speed2
      if (time <= 0 || time > horizon || (dx - time * x) ** 2 + (dz - time * z) ** 2 > 2.02 ** 2) continue
      if (!m.guests.some(g => g.actor.up)) continue
      m.watch = new THREE.Vector3().copy(p)
      m.warning = this.s.time
      this.s.sound.play('oi', { at: m.bench.home.p, k: .62 })
    }
  }

  step(h: number, cars: readonly Thing[]): void {
    const { s, ices } = this
    this.lookOut(cars)
    if (this.cake.state === 'home' && s.eye.distanceToSquared(this.cake.home.p) < 21 ** 2) this.flicker(s.time)
    for (const m of this.meals) {
      if (m.spilled) continue
      if (m.bench.state !== 'home') {
        const run = s.events.attribute(m.bench)
        if (run) run(() => this.tip(m))
        else this.tip(m)
        continue
      }
      if (s.eye.distanceToSquared(m.bench.home.p) > 47 ** 2) continue
      const alarm = s.time - Math.max(m.startled, m.warning)
      const trouble = m.warning > m.startled && m.watch ? m.watch : m.bench.home.p
      m.game?.step(s, h, m.guests, alarm < 1.84)
      const queue = ices.serving && ices.current === BAYS[m.place.stop] && ices.current?.stand
      const near = s.events.claimant()
      const party = m.place.stop === 2
      for (const guest of m.guests) {
        const { actor: a, phase } = guest
        if (!a.up) continue
        const join = s.time - this.party - phase * .073
        const focus = alarm < 1.84 ? trouble : party && join > 0 && join < 2.43 ? this.cake.home.p :
          queue || (near && a.at.distanceToSquared(near) < 3.24 ** 2 ? near : null)
        const off = focus ? wrap(Math.atan2(focus.x - a.at.x, focus.z - a.at.z) - a.yaw) : 0
        const see = focus && Math.abs(off) < 1.96
        const prop = a.fig.prop
        guest.notice = see ? guest.notice + h : 0
        const wave = see && prop === 'none' && guest.notice > .067 * phase && guest.notice < 1.42 + .173 * phase
        const act = alarm < .56 + .033 * phase ? 'duck' : alarm < 1.84 ? 'gawp' :
          m.game && s.time - m.game.upset < 2.7 ? 'argue' :
          m.game?.board.state === 'home' ? 'sit' :
          party && join > 0 && join < 2.43 ? prop === 'phone' ? 'film' : 'cheer' :
          see && prop === 'phone' ? 'film' : wave ? 'wave' : pose(prop)
        a.do(act, act === 'cheer' ? .19 : phase)
        a.eyes.turn = damp(a.eyes.turn, see ? clamp(off, -.94, .94) : Math.sin(s.time * .57 + phase) * .135, 6.84, h)
        a.eyes.nod = damp(a.eyes.nod, see ? clamp((a.at.y - focus.y) / 5, -.25, .283) : 0, 7.35, h)
      }
    }
  }

  /** Look along the end of the table. Keep the gap open for a moment
   * after the cake leaves the palm, even if it flies out of sight. */
  side(p: THREE.Vector3, yaw: number, focus?: THREE.Vector3): number | undefined {
    for (const { bench, game, plates, startled, place } of this.meals) {
      if (bench.state !== 'home' || p.distanceToSquared(bench.home.p) > 3.59 ** 2) continue
      const c = game?.board ?? (place.cake ? this.cake : plates.find(t => p.distanceToSquared(t.home.p) < 1.5 ** 2))
      if (!c) continue
      const when = game ? game.upset : place.cake ? this.party : startled
      if (c.state !== 'home' && this.s.time - when > 1.633) continue
      const far = game ? 3.04 : place.cake ? 2.63 : 1.5
      const near = game ? 1.92 : place.cake ? 1.25 : .82
      const d = p.distanceTo(c.home.p)
      if (d >= far || d < .08) continue
      const look = ((c.home.p.x - p.x) * Math.sin(yaw) - (c.home.p.z - p.z) * Math.cos(yaw)) / d
      if (look < .41) continue
      const ease = THREE.MathUtils.smoothstep
      const hold = c.state === 'home' ? 1 : 1 - ease(this.s.time - when, 1.1, 1.633)
      const weight = (1 - ease(d, near, far)) * ease(look, .41, .917) * hold
      // Leave space for both opponents, even in a narrow phone view.
      if (game) focus?.lerp(c.home.p, .43 * weight)
      return (game ? -.934 : 1.223) * weight
    }
  }

  underRoof(p: THREE.Vector3): boolean {
    if (p.y >= 2.37) return false
    return this.meals.some(({ place: { stripe, x, z }, bench }) => stripe && bench.state === 'home' &&
      (p.x - x) ** 2 + (p.z - z) ** 2 < 1.612 ** 2)
  }

  hint(p: THREE.Vector3): string | undefined {
    if (this.cake.state === 'home' && p.distanceToSquared(this.cake.home.p) < 2.52 ** 2) return 'Smack the birthday cake'
    for (const { game } of this.meals)
      if (game?.board.state === 'home' && p.distanceToSquared(game.board.home.p) < 2.042 ** 2) return 'Smack the draughts table'
  }
}
