import * as THREE from 'three'
import { clamp, makeRng, wrap, type Rng } from '../../core/math.ts'
import { Actor, FEET } from '../../life/actor.ts'
import type { Act } from '../../life/acts.ts'
import type { Prop } from '../../life/body.ts'
import { somebody, type Character, type Order } from '../../life/looks.ts'
import { Frontages, groundAt, onRoad } from '../../life/pavement.ts'
import { Walker } from '../../life/walker.ts'
import type { Site } from '../context.ts'

/** A prop changes hands partway through the stop. Waypoints without
 * a pause are bends in the path, traversed at walking pace. */
export type Stop = readonly [x: number, z: number, facing?: number, job?: Act, seconds?: number, take?: Prop]

export interface Round {
  name: string
  dress: Order
  stops: readonly [Stop, ...Stop[]]
  speed?: number
  welcome?: Act
  working?: () => Act | undefined
  /** A worker with one post can walk out to serve a customer, then return. */
  call?: () => Stop | undefined
  /** A queue can send another customer if one is stranded across the road. */
  relief?: () => THREE.Vector3 | undefined
}

class Kerb extends Frontages {
  override crosses(x: number, z: number, u: number, v: number): boolean {
    return onRoad(u, v) && !onRoad(x, z)
  }
}
const kerb = new Kerb([])

/** A worker keeps to a small circuit. The same shoulders, stride,
 * falls and reactions as the main street crowd apply out here too. */
class Resident {
  readonly round: Round
  readonly actor: Actor
  private readonly walk: Walker
  private readonly character: Character
  private readonly start = new THREE.Vector3()
  private from = 0
  private index = 0
  private waiting = 0
  private startled = 0
  private brush = 0
  private overdue = 0
  private visiting = 0
  private lost = false
  constructor(s: Site, round: Round, rng: Rng) {
    this.round = round
    this.actor = new Actor(s, s.crowd, { indoors: false, rng })
    this.character = somebody(rng, { prop: 'none', shorts: false, ...round.dress })
    this.walk = new Walker(s, this.actor, kerb)
    const [x, z] = round.stops[0]
    this.start.set(x, FEET + groundAt(x, z) + .011, z)
    s.extras.push(this.actor)
  }

  reset(s: Site, alert: (p: THREE.Vector3) => void, entry = this.start): void {
    const [x, z, yaw, job, pause] = this.round.stops[0]
    const next = this.round.stops[1]
    const facing = yaw ?? (next ? Math.atan2(next[0] - x, next[1] - z) : 0)
    this.actor.cast(this.character, entry, facing, this.round.name)
    this.actor.do(job ?? 'stand', s.time + this.actor.thing.id % 27)
    this.actor.onHit = () => alert(this.actor.at)
    this.walk.reset()
    this.lost = false
    this.from = this.round.stops.length - 1
    this.index = this.brush = this.overdue = this.visiting = this.startled = 0
    this.waiting = pause ?? 0
  }

  replace(s: Site, alert: (p: THREE.Vector3) => void): void {
    // Include a fall that ends on a roof, in the water or off stage.
    if (!this.lost && this.actor.shown && this.actor.down < 7) return
    const entry = this.round.relief?.()
    if (entry) this.reset(s, alert, entry)
  }

  flinch(p: THREE.Vector3): void {
    const d = this.actor.at.distanceToSquared(p)
    if (d < 64) this.startled = 1.04 + .017 * d
  }

  private recover(): void {
    const a = this.actor
    if (!a.shown || a.down < 3) return
    const { body, moving } = a.thing, p = body.translation(), vel = body.linvel()
    if (moving && Math.hypot(vel.x, vel.y, vel.z) > .69 || p.y > groundAt(p.x, p.z) + 1.23) return
    a.rise()
    this.walk.reset()
    this.waiting = this.startled = this.overdue = 0
    const { stops } = this.round, [x, z] = stops[this.from]!
    const [u, v] = stops[this.index]!, dx = u - x, dz = v - z
    const t = clamp(((p.x - x) * dx + (p.z - z) * dz) / Math.max(.001, dx * dx + dz * dz))
    // A long walk is still safe after a short fall. Do not march
    // back across traffic after being flung away from the path.
    this.lost = Math.hypot(p.x - x - t * dx, p.z - z - t * dz) > 7 || onRoad(p.x, p.z)
  }

  private stroke(s: Site, h: number): void {
    const { at, yaw, fig } = this.actor
    const turn = fig.limbs.waist
    const was = this.brush
    this.brush = turn
    if (was >= .36 || turn < .36 || Math.abs(turn - was) > h * 9 || s.eye.distanceToSquared(at) > 17 ** 2) return
    const a = yaw + turn
    const x = at.x + .423 * Math.sin(a) - .546 * Math.cos(a), z = at.z + .423 * Math.cos(a) + .546 * Math.sin(a)
    const p = new THREE.Vector3(x, groundAt(x, z) + .061, z)
    s.sound.play('swish', { at: p, k: .28 })
    s.particles.burst('puff', p, { n: 3, speed: .32, size: .12, life: .341, color: [0xc8ad75, 0xcfc3a7],
      push: { x: Math.cos(yaw) * 1.5, y: .7, z: -Math.sin(yaw) * 1.5 } })
  }

  step(s: Site, h: number, visitor: THREE.Vector3 | undefined, velocity: THREE.Vector3 | undefined): void {
    const { round: r, actor: a, walk } = this
    if (!a.up) return this.recover()
    const call = r.call?.()
    const [x, z, yaw, job, pause, take] = call ?? r.stops[this.index]!
    const near = visitor && a.at.distanceToSquared(visitor) < 10 && Math.abs(a.at.y - visitor.y) < 1.41
    a.eyes.turn *= .94
    a.eyes.nod *= .94
    if (this.startled > 0) {
      this.startled -= h
      walk.wait(this.startled > .58 ? 'duck' : 'gawp', h)
      return
    }
    if (this.lost) return walk.wait('scratch', h)
    const fixed = r.stops.length === 1
    if (fixed && r.call && Math.hypot(a.at.x - x, a.at.z - z) > .043) {
      walk.go(x, z, r.speed ?? a.who.gait.walk, 'walk', h)
      return
    }
    if (!fixed && near && velocity && Math.hypot(velocity.x, velocity.z) < 5.3 &&
      walk.giveWay(visitor, velocity, h)) {
      // The visitor can be standing right on a bend in the route. Do
      // not make the pedestrian turn back to step on the same spot.
      if (this.waiting <= 0 && walk.passed({ x, z })) {
        if (pause) this.waiting = pause
        else this.next()
      }
      return
    }
    if (this.waiting > 0 || fixed) {
      const attention = r.working?.()
      const look = near && r.welcome && !attention
      this.visiting = look ? this.visiting + h : 0
      const greet = look && this.visiting < 2.33
      const want = greet ? Math.atan2(visitor.x - a.at.x, visitor.z - a.at.z) : yaw ?? a.yaw
      if (Math.abs(wrap(want - a.yaw)) > .02) a.turn(want, 5.1, h)
      if (near) a.eyes.turn = clamp(wrap(Math.atan2(visitor.x - a.at.x, visitor.z - a.at.z) - a.yaw), -.64, .64)
      const act = attention ?? (greet ? r.welcome : job) ?? 'stand'
      if (act === 'sweep') this.stroke(s, h)
      walk.wait(act, h)
      if (fixed) return
      this.waiting -= h
      if (take && this.waiting < (pause ?? 0) * .49) a.hold(take)
      if (this.waiting > 0) return
      this.next()
      return
    }
    const speed = r.speed ?? a.who.gait.walk
    const gap = walk.go(x, z, speed, speed > 2.5 ? 'run' : 'walk', h)
    this.overdue += h
    if (gap < .16) {
      if (pause) this.waiting = pause
      else this.next()
    } else if (walk.stuck > 2 || this.overdue > 6 + 2.7 * this.span() / speed) {
      // Go back to the last good stop if a van blocks the way.
      const end = this.index
      this.index = this.from
      this.from = end
      this.overdue = 0
      walk.reset()
    }
  }

  private span(): number {
    const steps = this.round.stops, last = steps[this.from]!
    const now = steps[this.index]!
    return Math.hypot(now[0] - last[0], now[1] - last[1])
  }

  private next(): void {
    this.from = this.index
    this.index = (this.index + 1) % this.round.stops.length
    this.overdue = 0
  }
}

export class Rounds {
  readonly people: Resident[] = []
  private readonly rng = makeRng(29812)
  private readonly alert = (p: THREE.Vector3) => {
    for (const person of this.people) person.flinch(p)
  }
  add(s: Site, round: Round): Actor {
    const resident = new Resident(s, round, this.rng)
    this.people.push(resident)
    return resident.actor
  }

  reset(s: Site): void {
    for (const p of this.people) p.reset(s, this.alert)
  }

  step(s: Site, h: number): void {
    const visitor = s.events.pedestrian()
    for (const p of this.people) {
      if (p.round.relief) p.replace(s, this.alert)
      const { at, up } = p.actor
      if (up && s.eye.distanceToSquared(at) > 85 ** 2 && (!visitor || visitor.pos.distanceToSquared(at) > 66 ** 2)) continue
      p.step(s, h, visitor?.pos, visitor?.vel)
    }
  }
}
