import * as THREE from 'three'
import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { letter } from './plates.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { Grandstand } from './grandstand.ts'
import { STUNT } from './layout.ts'
import { runway, takeoff } from './runway.ts'
import { carSpec } from './vehicles.ts'

const { x, start, goal, lip, half, lane, height, run } = STUNT

/** The outside lane has a car ready to go. Keep the inside lane
 * clear for drivers turning in off the tram tracks. */
export function stuntCar() {
  const spec = carSpec([x - 1.62, 0, start], Math.PI, 0x3a82af)
  spec.name = 'Stunt double'
  const axles = spec.axles!, cream = 0xfff4ce, ink = 0x1c2b42
  axles.stripes = prototype('rally-stripes', b => {
    for (const e of [-1, 1]) {
      const color = e < 0 ? cream : 0xffac31
      b.box(.208, .01, 1.404, e * .141, 1.091, -.33, color, LOOK.gloss, 0)
      b.box(.208, .011, .718, e * .141, .28, 1.29, color, LOOK.gloss, 0, { rx: .149, rz: -e * .034 })
      b.box(.039, .104, .24, .521 * e, 1.13, -1.01, ink, LOOK.metal, .012, { rx: .32 })
      b.box(.17, .119, .019, e * .421, .079, -1.744, color, LOOK.paint, 0)
    }
    b.box(1.46, .057, .236, 0, 1.198, -1.068, ink, LOOK.gloss, .029, { rx: .14 })
    b.box(1.35, .021, .023, 0, 1.207, -1.183, cream, LOOK.paint, .005)
  })
  axles.chassis.add(axles.stripes)
  for (const { side, leaf } of axles.doors) {
    const badge = prototype('rally-badge' + side, b => {
      b.box(.883, .118, .01, side * .041, -.061, 0, 0xf5a52c, LOOK.paint, 0)
      b.cyl(.199, .199, .012, 0, 0, .007, cream, LOOK.paint, 20, { rx: Math.PI / 2 })
      for (const e of [-1, 1]) b.put(letter(e < 0 ? '0' : '7'), ink, LOOK.paint, .083 * e, 0, .016, { s: .016 })
    })
    badge.position.set(side * .892, .001, .204)
    badge.rotation.y = side * Math.PI / 2
    leaf.add(badge)
  }
  return spec
}

/** Take-off and landing are measured where the tyres actually meet
 * the two surfaces. No impulse or steering correction during flight. */
export class Stunts {
  readonly stand: Grandstand
  last = 0
  best = 0
  private armed = false
  private airborne = false
  private time = 0
  private readonly s: Site
  private readonly road: Thing
  private readonly ramp: Thing
  private readonly display: ReturnType<typeof runway>
  private readonly hit = new THREE.Vector3()

  constructor(s: Site, road: Thing) {
    this.s = s
    this.road = road
    this.ramp = takeoff(s)
    this.display = runway(s)
    this.stand = new Grandstand(s)
  }

  /** Slide toward the empty side of the course as the front
   * axle climbs. Hand the view back in time to brake. */
  view(p: THREE.Vector3): number {
    if (!this.armed) return 0
    const d = lip - p.z, smooth = THREE.MathUtils.smoothstep
    return smooth(d, -run, 5) * (1 - smooth(d, 7, 19))
  }

  /** Upright arrivals hit the ground at about 9 m/s. Let the suspension
   * take that load. A roll cancels the flight before the next contact,
   * and walls or cars can still damage the engine at any point. */
  landing(floor: Thing, speed: number): boolean {
    return this.airborne && floor === this.road && speed < 12
  }

  cancel(): void {
    this.armed = this.airborne = false
    this.time = 0
  }

  reset(): void {
    this.cancel()
    this.stand.reset()
    if (this.best) this.display.write(['LANDING', '–  –  m'])
    this.last = this.best = 0
  }

  /** The chassis comes first, followed by the four tyre balls. Test
   * the solver manifold, which excludes speculative pairs in mid-air. */
  private touch(car: Thing, surface: Thing): boolean {
    const { world } = this.s.physics
    for (let i = car.colliders.length - 4; i < car.colliders.length; i++) {
      if (car.spec.axles?.tyres[i - car.colliders.length + 4]?.visible === false) continue
      let found = false
      world.contactPair(car.colliders[i]!, surface.colliders[0]!, m => {
        if (m.numSolverContacts() === 0) return
        const p = m.solverContactPoint(0)
        if (p) {
          this.hit.set(p.x, p.y, p.z)
          found = true
        }
      })
      if (found) return true
    }
    return false
  }

  step(car: Thing, dt: number): void {
    const p = car.body.translation(), d = lip - p.z
    if (d < -run - 1 || d > 35 || Math.abs(p.x - x) > lane || car.state !== 'home') return this.cancel()
    const q = car.body.rotation(), v = car.body.linvel()
    if (v.z > -3 || q.x * q.x + q.z * q.z > .115 || q.x * q.x + q.y * q.y < .86) return this.cancel()
    if (!this.armed) {
      if (d < -1 && d >= -run && Math.abs(p.x - x) < half && this.touch(car, this.ramp)) {
        this.armed = true
        this.s.sound.play('rumble', { at: p, k: .39 })
      }
      return
    }
    this.time += dt
    if (this.time > 3) return this.cancel()
    if (!this.airborne) {
      if (Math.abs(p.x - x) > half) return this.cancel()
      if (d < .92 || this.touch(car, this.ramp)) return
      if (p.y < height + .31 || v.z > -7) return this.cancel()
      this.airborne = true
      this.time = 0
      this.s.sound.play('swish', { at: p, k: .7 })
      return
    }
    if (p.y > 1.79 || !this.touch(car, this.road)) return
    const distance = lip - this.hit.z
    if (distance > 3 && this.time > .16 && Math.abs(this.hit.x - x) <= lane) this.finish(car, distance)
    this.cancel()
  }

  private finish(car: Thing, metres: number): void {
    const s = this.s
    this.last = Math.floor(metres * 10) / 10
    this.best = Math.max(this.last, this.best)
    const text = this.last.toFixed(1) + ' m'
    this.display.write(['LANDING       BEST', text + '     ' + this.best.toFixed(1) + ' m'])
    const at = this.hit.clone()
    s.sound.play('thud', { at, k: 1 })
    s.particles.burst('puff', at, { n: 12, size: .174, life: .57, spread: .43, speed: 1.93,
      color: [0x9e9688, 0xc9c7c3], push: { x: 0, y: .91, z: 2.46 } })
    s.events.shout(text, at.clone().setY(2.44))
    this.stand.respond(s, this.last >= goal)
    if (this.last < goal) return
    s.sound.play('roar', { at, k: .73 })
    for (const e of [-1, 1]) s.particles.burst('paper', at.clone().setX(x + e * lane), {
      n: 32, color: [0xffcd3f, 0xde322a, 0xffeecc], size: .13, life: 2.8, speed: 4.2,
      push: { x: -e * 3.76, y: 6.21, z: car.before.z * .29 },
    })
    if (!s.events.marked('stunt')) {
      s.events.mark('stunt')
      s.events.reward('Stunt double · ' + text, 3000)
    }
  }
}
