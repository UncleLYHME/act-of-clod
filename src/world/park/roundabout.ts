import * as THREE from 'three'
import { clamp, TAU } from '../../core/math.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { circle, rotor } from './disc.ts'
import { confine, DISC, Spin } from './spin.ts'

const { x, z, line, deck, radius, boss } = DISC
const up = new THREE.Vector3(0, 1, 0)
const { abs, hypot, sign } = Math
const distance = (p: THREE.Vector3) => hypot(p.x - x, p.z - z)
const READY = 3.84

/** Walk straight onto the turntable. A smack on the pump winds
 * the clutch. Hitting a rail transfers the tangential component. */
export class Roundabout {
  readonly disc: Thing
  readonly spin = new Spin()
  private readonly s: Site
  private readonly parts = rotor()
  private readonly turn = new THREE.Quaternion()
  sweep = 0
  private beats = 0
  private press = 0
  private inAir = false
  private cheers = 0

  constructor(s: Site) {
    this.s = s
    circle(s)
    const { frame, shapes } = this.parts
    this.disc = s.add({ name: 'Roundabout', at: [x, 0, z], nature: 'moved', mass: 244,
      grip: Infinity, cover: 'street', value: 350, shapes, object: frame, pivot: DISC,
      overhand: (p, at) => this.overhand(p, at),
      onSmack: (t, hit) => {
        if (t.state !== 'home' || hit.at.y < deck + .26) return
        const { at, v } = hit
        const torque = (at.z - z) * v.x - (at.x - x) * v.z
        if (distance(at) < boss + .095) {
          this.spin.pump()
          this.press = .274
        } else {
          const dir = sign(torque) || sign(this.spin.rate) || 1
          this.spin.shove(dir * (1.271 + abs(torque) * .126))
        }
        s.sound.play('latch', { at, k: .81 })
      },
      onStrike: (t, hit) => {
        if (t.state === 'home') {
          const { at, v } = hit
          const shove = this.spin.strike(at.x - x, at.z - z, v.x, v.z, hit.by?.mass ?? hit.limbMass ?? 0)
          if (shove || abs(v.y) > 1.72) s.sound.play('clatter', { at, k: .61 })
        }
        return 0
      } })
    this.reset()
  }

  reset(): void {
    this.spin.reset()
    this.sweep = this.beats = this.press = this.cheers = 0
    this.inAir = false
    this.parts.handle.position.y = 1.31
    this.parts.ready.visible = false
  }

  get body() { return this.disc }

  carrier(p: THREE.Vector3) {
    // Include a leading stride so the toe can clear the lip before
    // the walker has reached it.
    if (abs(p.x - x) < radius + 1 && distance(p) < radius + 1 && p.y < 2.66 && this.disc.state === 'home') return this
  }

  enclose(p: THREE.Vector3, heel: number, half: number, planted: boolean, rise: number): boolean {
    return confine(p, heel, half, planted, rise, this.spin.angle, this.sweep)
  }

  /** Keep the camera over the same point of ground as someone
   * goes round, including for reduced camera movement. */
  view(p: THREE.Vector3) {
    if (abs(p.x - x) > 6.54 || this.disc.state !== 'home') return
    const d = distance(p)
    if (d > 6.54 || p.y > 7) return
    return { x, z, weight: (1 - THREE.MathUtils.smoothstep(d, radius + .27, 6.54)) *
      (1 - THREE.MathUtils.smoothstep(p.y, 3.97, 7)) }
  }

  hint(p: THREE.Vector3): string | undefined {
    if (this.disc.state !== 'home' || abs(p.x - x) > 6.39 || p.y > 4.46) return
    const d = distance(p)
    if (d > 6.39) return
    if (this.cheers > 0) return 'Clear of the gold line!'
    if (this.inAir) return 'Roundabout · Stick the landing'
    if (d > radius + .29) return 'Roundabout · Step between the rails'
    if (this.parts.ready.visible) return 'Jump past the gold line'
    if (d <= boss + .775) return abs(this.spin.rate) > .25 ? 'Smack again for more speed' : 'Smack the red hub to spin'
    return 'Smack the rails or the red hub'
  }

  /** Aim for the cap if the pump is within reach. */
  pumpAt(p: THREE.Vector3): number | undefined {
    if (distance(p) > boss + .772 || p.y > deck + 1.24) return
    return Math.atan2(x - p.x, z - p.z)
  }

  /** After the reach test hits the hub, bring the palm just over
   * the lip. The fingers land flat on the red cap, clear of its nut. */
  private overhand(p: THREE.Vector3, at: THREE.Vector3): boolean {
    const r = distance(p)
    if (distance(at) > boss + .045 || r < boss || r > boss + .666 || p.y > deck + 1.223) return false
    const dx = (p.x - x) / r, dz = (p.z - z) / r
    const near = clamp(r - .554, .692, .796)
    at.set(x + dx * near - dz * .114, 1.428, z + dz * near + dx * .114)
    return true
  }

  release(p: THREE.Vector3, v: THREE.Vector3, jump: boolean): void {
    if (this.disc.state !== 'home') return
    const rate = this.spin.rate
    // Straighten the legs against the pump on take-off. A dive already
    // has its own forward launch and a walk off the edge gets no kick.
    const r = distance(p)
    const kick = jump && r > .2 && r < boss + .79 ? 1.746 * clamp(abs(rate) / READY) / r : 0
    v.x += (p.z - z) * rate + (p.x - x) * kick
    v.z += (x - p.x) * rate + (p.z - z) * kick
    this.inAir = jump && abs(rate) > 1.5
    if (this.inAir) this.s.sound.play('swish', { at: p })
  }

  private score(p: THREE.Vector3): void {
    const { s } = this
    if (distance(p) < line || p.y > 1.33 || this.disc.state !== 'home') return
    this.cheers = 1.615
    s.sound.play('roar', { at: p, k: .54 })
    s.particles.burst('star', p, { n: 19, speed: 3.96, size: .126, life: 1.31, color: [0xf9c34a, 0xffefc6] })
    if (s.events.marked('whirl')) return
    s.events.mark('whirl')
    s.events.reward('Flying colours', 1750)
  }

  step(h: number): void {
    const { s, disc, spin, parts } = this
    if (disc.state !== 'home') {
      parts.ready.visible = this.inAir = false
      return
    }
    const p = s.events.pedestrian()
    if (this.cheers > 0) this.cheers -= h
    if (this.inAir && (!p || p.grounded)) {
      this.inAir = false
      if (p) this.score(p.pos)
    }
    const on = p?.underfoot === disc, r = on ? distance(p.pos) : 0
    const tangent = r && p ? ((p.pos.z - z) * p.vel.x - (p.pos.x - x) * p.vel.z) / r : 0
    const da = this.sweep = spin.step(h, r, tangent)
    if (this.press > 0) {
      this.press = Math.max(0, this.press - h)
      parts.handle.position.y = 1.31 - .056 * Math.sin(Math.PI * this.press / .274)
    }
    if (!da) return
    disc.body.setNextKinematicRotation(this.turn.setFromAxisAngle(up, spin.angle))
    const ready = abs(spin.rate) >= READY
    if (ready && !parts.ready.visible) s.sound.play('coin', { at: disc.home.p, k: .48 })
    parts.ready.visible = ready
    // A squeak at the bearing, twice per revolution, speeds up with it.
    this.beats += abs(da)
    if (this.beats > TAU / 2) {
      this.beats -= TAU / 2
      s.sound.play('roller', { at: disc.home.p, k: clamp(abs(spin.rate) * .189, .19, .82) })
    }
  }
}
