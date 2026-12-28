import * as THREE from 'three'
import { makeRng } from '../../core/math.ts'
import type { Carrier } from '../../physics/carry.ts'
import type { Thing } from '../../physics/thing.ts'
import { perform } from '../../life/acts.ts'
import { somebody } from '../../life/looks.ts'
import type { Site } from '../context.ts'
import { FloralClock } from './clock.ts'
import { halt } from './halt.ts'
import { CROSSINGS, Journey, LAP, nearest, railAt, RAIL, round, WEST } from './line.ts'
import { parterre } from './parterre.ts'
import { Signals } from './signals.ts'
import { Sprinkler } from './sprinkler.ts'
import { Steam } from './steam.ts'
import { NOSE, Stock } from './stock.ts'
import { track } from './track.ts'
import { Topiary } from './topiary.ts'
import { Van } from './van.ts'

const UP = new THREE.Vector3(0, 1, 0)

function passengers(s: Site, engine: Thing, coach: Thing) {
  const rng = makeRng(1493)
  const seats = [[0, -1.651], [.32, .8], [-.324, .8], [.36, -.215], [-.233, -1.171]] as const
  const riders = seats.map(([x, z], i) => {
    const { look, gait } = somebody(rng, i ? { prop: 'none', build: i % 2 ? 2 : 6 } :
      { hat: 'cap', build: 0, prop: 'none', coat: 0x24608c, legs: 0x213852, pattern: 0 })
    const fig = s.crowd.add(look)
    fig.seated = true
    const seat = new THREE.Vector3(x, i ? .982 : 1.01, z)
    const turn = new THREE.Quaternion().setFromAxisAngle(UP, x * .52)
    return { fig, gait, seat, turn, car: i ? coach : engine, phase: rng.range(0, 9.4) }
  })
  return (dt: number) => {
    for (const { fig, seat, turn, gait, car, phase } of riders) {
      const o = car.spec.object!, was = fig.shown
      fig.shown = car.state !== 'gone' && s.eye.distanceToSquared(o.position) < 92 ** 2
      if (!fig.shown) continue
      fig.p.copy(seat).applyQuaternion(o.quaternion).add(o.position)
      fig.q.copy(o.quaternion).multiply(turn)
      const t = s.time + phase, driver = car === engine
      const act = car.state !== 'home' ? 'duck' : driver ? 'sit' : t % 6.1 < 1.82 ? 'wave' : 'chat'
      const gaze = { turn: (driver ? .307 : .721) * Math.sin(t * .881), nod: .087 * Math.cos(t * 1.23) }
      perform(fig.limbs, act, t, gait, 'none', 9, was ? dt : 1, gaze, true)
      fig.face.react(act, t, dt)
      fig.blink = Math.max(0, 1 - Math.abs(t % 4.1 - 2) * 11)
    }
  }
}

export class Railway {
  readonly run = new Journey()
  readonly loco: Stock
  readonly van: Van
  readonly coach: Stock
  readonly signals: Signals
  readonly clock: FloralClock
  readonly topiary: Topiary
  readonly sprinkler: Sprinkler
  private readonly steam: Steam
  private readonly seats: (dt: number) => void
  private readonly s: Site
  private arrived = false
  get unloading(): boolean { return this.run.phase === 'ready' && this.arrived }
  private aboard = false
  private riding = false
  private onLine = false
  private jumped?: { heading: number; until: number }
  private last = -1
  private distance = 0
  private readonly cars: Thing[]

  constructor(s: Site, vehicles: Thing[]) {
    this.s = s
    this.cars = vehicles
    track(s)
    halt(s)
    this.signals = new Signals(s)
    this.loco = new Stock(s, true)
    this.van = new Van(s, () => this.press())
    this.coach = new Stock(s, false)
    this.steam = new Steam(s, this.loco.body)
    this.clock = new FloralClock(s)
    this.topiary = new Topiary(s)
    parterre(s)
    this.sprinkler = new Sprinkler(s)
    this.seats = passengers(s, this.loco.body, this.coach.body)
  }
  reset(): void {
    this.last = -1
    this.distance = 0
    this.jumped = undefined
    this.arrived = this.aboard = this.riding = this.onLine = false
    this.run.reset()
    this.steam.reset()
    this.signals.reset()
    this.clock.reset()
    this.sprinkler.reset()
    this.loco.reset()
    this.coach.reset()
    this.van.reset()
  }
  hint(p: THREE.Vector3): string | undefined {
    const { van, run } = this
    if (run.waiting && this.onLine) return 'Step back from the tracks'
    if (van.body.state === 'home' && van.inside(p, this.riding ? 'rider' : 'near')) {
      if (run.phase === 'closing') return 'Stand clear of the gates'
      if (run.phase === 'rolling') return run.waiting ? 'Waiting for the line to clear' : 'Short Line · ' + Math.round(LAP - run.distance) + ' m'
      if (run.phase === 'opening') return 'Garden Halt · Mind the step'
      if (this.unloading) return 'Garden Halt · Walk onto the platform'
      if (run.phase === 'ready') return 'Face the whistle to ride'
      return 'End of the line'
    }
    if (Math.abs(p.z - RAIL.stop) > 7.6 || p.x - WEST > 2 || p.x < WEST - 9 || p.y > 4.5) return this.signals.hint(p) ?? this.clock.hint(p) ?? this.sprinkler.hint(p)
    if (run.phase === 'halted') return 'Short Line out of service'
    return run.phase === 'ready' ? 'Garden Halt · Walk aboard' : 'Garden Halt · Wait for the train'
  }
  carrier(p: THREE.Vector3): Carrier | undefined {
    if (this.run.phase === 'rolling' && this.van.inside(p, this.riding ? 'rider' : 'near')) return this.van
  }
  /** The velocity while walking is relative to the deck. Keep the
   * train's momentum after vaulting a rail, and look over the roof
   * until the last coach has gone by. */
  disembark(vel: THREE.Vector3): void {
    vel.add(this.van.body.before)
    this.jumped = { heading: Math.PI * 1.5 - this.van.yaw - .378, until: this.s.time + 1.13 }
  }
  /** Angle past the player's left shoulder while approaching the
   * whistle. The level camera would put it behind the player's back. */
  valve(p: THREE.Vector3, yaw: number): number | undefined {
    if (this.run.phase !== 'ready' || p.x < WEST - 2.3 || p.x > WEST + .59 || p.y < .93 || p.y > 2.1) return
    const side = Math.abs(p.z - RAIL.stop), turn = Math.sin(yaw)
    if (side > .81 || turn < .7) return
    const ease = THREE.MathUtils.smoothstep
    return ease(p.x - WEST, -2.3, -.066) * (1 - ease(side, .12, .81)) * ease(turn, .7, .95)
  }
  view(p: THREE.Vector3, down = false) {
    if (!down && this.jumped && this.s.time < this.jumped.until) {
      return { heading: this.jumped.heading, pitch: -1.126 }
    }
    if (!down && this.run.phase !== 'closing' && this.run.phase !== 'rolling') return
    if (this.van.body.state !== 'home' || !this.van.inside(p, down ? 'fallen' : this.riding ? 'rider' : 'near')) return
    // Rise above the platform before crossing either shelter. Turn
    // alongside the car as it comes to a stop so the exit stays visible.
    const d = Math.min(this.run.distance, LAP - this.run.distance)
    const turn = THREE.MathUtils.smoothstep(d, 0, 9)
    const gap = Math.min(Math.abs(CROSSINGS[0] - this.run.distance), Math.abs(CROSSINGS[1] - this.run.distance))
    const station = .559 * (1 - THREE.MathUtils.smoothstep(d, 9, 17.2))
    const signal = .452 * (1 - THREE.MathUtils.smoothstep(gap, 6.6, 14.2))
    return { heading: Math.PI - this.van.yaw + Math.PI / 2 - .378 * turn,
      pitch: down ? -1.047 : -.433 - Math.max(station, signal) }
  }
  private press() {
    const { run, s, van } = this, person = s.events.pedestrian()
    if (!person?.grounded || !van.clear(person.pos)) return
    s.sound.play('tick', { at: person.pos })
    if (run.phase === 'ready' && run.start()) {
      this.arrived = false
      s.sound.play('hinge', { at: person.pos })
    }
    if (s.time - this.last < .94 || run.phase === 'halted') return
    this.last = s.time
    this.steam.blow()
  }
  private stop() {
    this.run.stop()
    this.aboard = this.riding = false
    for (const { body: t } of [this.van, this.coach, this.loco]) if (t.state === 'home') {
      t.before.setScalar(0)
      t.body.setNextKinematicTranslation(t.body.translation())
      t.body.setNextKinematicRotation(t.body.rotation())
    }
    this.s.sound.play('snap', { at: this.van.body.body.translation() })
  }
  /** Look along the track, including round a bend. A car parked
   * beside the line is clear once both ends and the middle are clear. */
  private clearance() {
    const { run, s } = this
    const front = run.distance + NOSE, where = railAt(front)
    let gap = Infinity
    const see = (x: number, z: number, radius: number) => {
      const n = nearest(x, z)
      if (n.gap > .972 + radius) return
      const d = round(n.s - front + 1) - 1
      gap = Math.min(gap, d - radius - .8)
    }
    // A fall on the tracks must not give the driver the all clear.
    const walker = s.events.pedestrian(), p = walker?.pos ?? s.events.claimant()
    if (p && p.y < 3.1) see(p.x, p.z, walker ? .33 : .883)
    this.onLine = !!walker && gap < .08
    for (const t of this.cars) {
      if (t.state === 'gone') continue
      const b = t.body, a = b.translation()
      if (a.y > 3.42 || Math.abs(a.x - where.x) > 15 || Math.abs(a.z - where.z) > 15) continue
      const q = b.rotation(), dx = 2 * (q.w * q.y + q.x * q.z), dz = 1 - 2 * (q.x ** 2 + q.y ** 2)
      for (let i = -1; i <= 1; ++i) see(a.x + dx * 1.42 * i, a.z + dz * 1.42 * i, 1.137)
    }
    return gap
  }
  step(h: number) {
    const { van, run, loco, coach, s } = this
    if (run.phase !== 'halted' && (van.body.state !== 'home' || loco.body.state !== 'home' || coach.body.state !== 'home')) this.stop()
    this.topiary.step()
    this.sprinkler.step(h)
    this.clock.step(h)
    const signal = this.signals.step(run, h)
    if (run.phase !== 'halted') this.steam.step(this.distance, run.speed)
    if (run.phase === 'ready') {
      if (this.arrived) {
        const rider = s.events.pedestrian()
        this.arrived = !!rider && van.inside(rider.pos)
      }
      van.panel(0)
      return
    }
    const person = s.events.pedestrian()
    const safe = !!person?.grounded && van.clear(person.pos)
    // Preserve the last bit of travel for the arrival tick, and
    // cancel the deck velocity before the next step on the platform.
    if (run.phase === 'opening') {
      van.body.before.setScalar(0)
      loco.body.before.setScalar(0)
      coach.body.before.setScalar(0)
    }
    const was = run.phase === 'rolling'
    const previous = run.distance
    const event = run.step(h, safe, was ? Math.min(signal, this.clearance()) : Infinity)
    van.panel(run.gate)
    const at = van.body.body.translation()
    if (event === 'cancel' || event === 'open') s.sound.play('tick', { at })
    if (event === 'depart') {
      s.sound.play('latch', { at })
      this.aboard = this.riding = true
      this.steam.depart()
    }
    // Reattach after a fall or a second boarding. This restores the
    // moving floor without restoring a forfeited return ticket.
    if (this.riding && (!person || !van.inside(person.pos, 'rider'))) this.aboard = this.riding = false
    if (!this.riding && run.phase === 'rolling' && person?.grounded && van.inside(person.pos)) {
      this.riding = true
      this.jumped = undefined
    }
    if (event === 'arrive') {
      this.arrived = this.riding
      if (this.aboard && !s.events.marked('shortline')) {
        s.events.mark('shortline')
        s.events.reward('Return ticket', 2250)
      }
      s.sound.play('ding', { at })
      this.aboard = this.riding = false
    }
    if (!was) return
    // Mechanical phase persists between tickets, even though the
    // remaining distance on the sign starts over on a new lap.
    this.distance += run.distance - previous
    loco.move(this.distance, h)
    coach.move(this.distance, h)
    van.move(this.distance, h)
  }
  draw(dt: number): void {
    this.seats(dt)
    this.topiary.draw()
    this.sprinkler.draw()
    this.steam.draw()
    this.loco.draw()
    this.coach.draw()
    this.van.draw(this.distance)
  }
}
