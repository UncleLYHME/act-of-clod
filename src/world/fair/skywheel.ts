import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import type { Carrier } from '../../physics/carry.ts'
import type { Site } from '../context.ts'
import { Gondola } from './gondola.ts'
import { passengers } from './passengers.ts'
import { platform } from './platform.ts'
import { Queue } from './queue.ts'
import { Wheelwork } from './wheelwork.ts'
import { AXLE, Revolution, SPACING, WHEEL } from './revolution.ts'

const { floor, z, radius, hanger } = WHEEL
const axis = new THREE.Vector3(0, 0, 1)
const { cos, sin, abs } = Math

/** The carriage is a moving room. Its sill doubles as a walkable floor
 * and retains normal collision and jump controls throughout the ride. */
export class Skywheel {
  private readonly s: Site
  private readonly wheel: Wheelwork
  private readonly cars: Gondola[]
  readonly first: Gondola
  readonly queue = new Queue()
  private readonly deck: Carrier
  private readonly seats: (dt: number) => void
  private readonly run = new Revolution()
  private readonly at = new THREE.Vector3()
  private readonly tilt = new THREE.Quaternion()
  private last = -1
  private crashed = false
  private damaged = false
  private aboard = false
  private arrived = false

  constructor(s: Site) {
    this.s = s
    this.wheel = new Wheelwork(s)
    platform(s)
    this.cars = Array.from({ length: WHEEL.pods }, (_, i) => new Gondola(s, i, () => this.press()))
    this.first = this.cars[0]!
    this.deck = { body: this.first.body }
    this.seats = passengers(s, this.cars)
  }

  get open(): boolean { return this.run.phase === 'ready' }
  get unloading(): boolean { return this.open && this.arrived }
  get inService(): boolean { return !this.crashed && !this.damaged }

  reset(): void {
    this.run.reset()
    this.queue.reset(this.s)
    this.last = -1
    this.crashed = this.damaged = this.arrived = this.aboard = false
    this.first.panel(0, 0)
    for (const { body } of this.cars) body.before.setScalar(0)
    this.wheel.reset()
    this.wheel.draw(0, this.s.time)
  }

  /** A fallen rider's chest may be below the seat cushion. */
  cabin(p: THREE.Vector3, eye: THREE.Vector3): { cabin: THREE.Vector3Like; ramp: boolean } | undefined {
    // The doors can be opening while the rider is still down.
    if (abs(p.z - z) > 1.18 || this.first.body.state !== 'home') return
    const cabin = this.first.body.body.translation()
    // A chase camera on the ramp can see in through the open doorway.
    // A lens off to one side stays with its ordinary collision sweep.
    const ramp = !this.run.bar && eye.z < z - .77 && eye.z > z - 7.8 && abs(eye.x - cabin.x) < .82
    if (!ramp && this.run.phase !== 'rolling' &&
      (abs(eye.x - cabin.x) > 1.17 || abs(eye.z - z) > .9 || eye.y < cabin.y + 1 || eye.y > cabin.y + 2.05)) return
    if (abs(cabin.x - p.x) < 1.4 && p.y > cabin.y && p.y < cabin.y + 2.18) return { cabin, ramp }
  }

  inside(p: THREE.Vector3): boolean {
    if (abs(p.z - z) > 1.14 || this.first.body.state !== 'home') return false
    const q = this.first.body.body.translation()
    return abs(q.x - p.x) < 1.4 && p.y > q.y + .53 && p.y < q.y + 2.18
  }

  carrier(p: THREE.Vector3): Carrier | undefined {
    // A dive forfeits the prize. Standing up on the moving floor must
    // still put both feet in the cabin's frame.
    if (this.inside(p)) return this.run.phase === 'rolling' ? this.first : this.deck
  }

  incline(p: THREE.Vector3, yaw: number): number | null {
    if (!this.inside(p)) return null
    const front = clamp(-cos(yaw) * 2 - 1)
    return this.run.phase === 'ready' ? -clamp((p.z - z + .31) * 1.17) * front : 0
  }

  /** Turn first, then lean to the glass. Ease back before the bar opens. */
  lookout(p: THREE.Vector3) {
    const { phase, height, elapsed } = this.run
    if (phase !== 'rolling' || !this.inside(p)) return
    const weight = THREE.MathUtils.smoothstep(Math.min(elapsed, WHEEL.seconds - elapsed), .9, 2.62)
    const near = THREE.MathUtils.smoothstep(height, 1, 8)
    return { weight, sill: z - .38 - .42 * near, ceiling: this.first.ceiling, down: .034 + .0116 * height }
  }

  hint(p: THREE.Vector3): string | undefined {
    if (abs(p.z - z) > 12.4 || abs(p.x) > radius + 2) return
    if (this.crashed) return 'Skywheel out of service'
    if (this.inside(p)) {
      if (this.run.phase === 'closing') return 'Stand clear of the bar'
      if (this.run.phase === 'rolling') return 'Skywheel · ' + Math.round(this.run.height + floor) + ' m'
      if (this.run.phase === 'opening') return 'Mind the step'
      if (this.unloading) return 'Skywheel · Walk out onto the ramp'
      if (p.y > floor + 1.14 || abs(p.x) >= .78) return 'Stand on the cabin floor'
      return p.z > z - .011 && abs(p.x) < .47 ? 'Face the red button' : 'Walk up to the red button'
    }
    if (p.z < z && abs(p.x) < 4.862 && p.y < 3.25) return this.run.phase === 'ready' ? 'Skywheel · Walk aboard' : 'Wait for the wheel to stop'
  }

  clear(): boolean {
    const foot = this.s.events.pedestrian()
    return !!foot?.grounded && abs(foot.pos.x) < .78 && foot.pos.z > z - .526 && foot.pos.z < z + .761 &&
      abs(foot.pos.y - (floor + .88)) < .15
  }

  private press(): void {
    if (this.crashed || !this.clear() || !this.run.start()) return
    this.arrived = false
    this.last = this.s.time
    this.s.sound.play('tick', { at: this.first.body.home.p })
    this.s.sound.play('ding', { at: this.first.body.home.p })
    this.s.sound.play('hinge', { at: this.first.body.home.p, k: .5 })
  }

  private stop(): void {
    this.crashed = true
    this.aboard = false
    this.run.phase = 'halted'
    this.last = this.s.time
    for (const { body } of this.cars) if (body.state === 'home') {
      body.before.setScalar(0)
      body.body.setNextKinematicTranslation(body.body.translation())
      body.body.setNextKinematicRotation(body.body.rotation())
    }
    this.s.sound.play('snap', { at: this.first.body.body.translation() })
  }

  step(h: number): void {
    const { run, cars, s } = this
    this.queue.step(s, run, h)
    if (this.crashed) {
      // Let the loose car land before releasing the catch. Even a
      // wreck rocking on debris must eventually let its rider out.
      if (!run.bar) return
      const elapsed = s.time - this.last, body = this.first.body.body
      if (this.last >= 0) {
        if (elapsed < .3 || elapsed < 3 && this.at.copy(body.linvel()).lengthSq() > 1) return
        s.sound.play('latch', { at: body.translation() })
        this.last = -1
      }
      run.release(h)
      this.first.panel(run.bar, 0)
      return
    }
    // With a damaged neighbour, finish bringing an occupied car down.
    // A carriage that has broken loose is under gravity from here on.
    if (!this.damaged || this.first.body.state !== 'home') {
      const broken = cars.find(c => c.body.state !== 'home')
      if (broken) {
        this.damaged = true
        this.queue.startle(s.time, broken.body)
      }
    }
    if (this.damaged && (run.phase === 'ready' || this.first.body.state !== 'home')) return this.stop()
    if (run.phase === 'ready') {
      if (this.arrived) {
        const rider = s.events.pedestrian()
        this.arrived = !!rider && this.inside(rider.pos)
      }
      return
    }
    const person = s.events.pedestrian()
    const was = run.angle
    const change = run.step(h, run.phase !== 'closing' || !this.damaged && this.clear())
    const dt = s.time - this.last
    this.first.panel(run.bar, clamp(Math.min(dt / .054, 1 - (dt - .054) / .163)))
    const at = this.first.body.body.translation()
    if (change === 'dispatch') {
      this.aboard = true
      s.sound.play('latch', { at, k: .78 })
    }
    if (change === 'cancel' || change === 'open') s.sound.play('tick', { at })
    if (this.aboard && (!person || !this.inside(person.pos))) this.aboard = false
    if (change === 'arrive') {
      this.arrived = !!person && this.inside(person.pos)
      s.sound.play('ding', { at })
      s.sound.play('hinge', { at, k: .58 })
      if (this.aboard && !this.damaged && !s.events.marked('skywheel')) {
        s.events.mark('skywheel')
        s.events.reward('Full circle', 1500)
      }
      this.aboard = false
    }
    if (run.phase !== 'rolling' && !change) return
    this.wheel.turn(run.angle)
    const spin = change === 'open' ? 0 : (run.angle - was) / h
    // Four drive-tyre joints per sector. Their cadence and weight
    // follow the speed of the rim, slowing to silence at the platform.
    const joint = SPACING / 4
    if (Math.floor(run.angle / joint) > Math.floor(was / joint) && spin > .042) {
      s.sound.play('roller', { at, k: spin * 1.35 })
    }
    for (let i = 0; i < cars.length; i++) {
      const t = cars[i]!.body, a = run.angle + SPACING * i
      if (t.state !== 'home') continue
      // The counterweighted accessible cabin stays level. The others
      // swing from their roof bearings under centripetal acceleration.
      const lean = i && run.phase === 'rolling' ? sin(a) * radius * spin ** 2 / 9.81 : 0
      this.at.set(sin(a) * radius + sin(lean) * hanger, AXLE - cos(a) * radius - cos(lean) * hanger, z)
      t.before.copy(this.at).sub(t.body.translation()).multiplyScalar(1 / h)
      t.body.setNextKinematicTranslation(this.at)
      t.body.setNextKinematicRotation(this.tilt.setFromAxisAngle(axis, lean))
    }
  }

  draw(dt: number): void {
    this.seats(dt)
    this.wheel.draw(this.run.angle, this.s.time)
  }
}
