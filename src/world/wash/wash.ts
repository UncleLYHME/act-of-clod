import * as THREE from 'three'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Yards } from '../streets/yards.ts'
import { WASH } from '../layout.ts'
import { carSpec } from '../vehicles.ts'
import { bay } from './bay.ts'
import { runoff } from './runoff.ts'
import { pump } from './pump.ts'
import { Finish } from './finish.ts'
import { jets } from './jets.ts'
import { brushes } from './brushes.ts'
import { Cycle, onRails, OVER, SIDE, type Visitor } from './cycle.ts'

const { x, z, gate, start } = WASH

function atBrush(o: Visitor): boolean {
  return Math.abs(o.z - OVER) < o.half + .8 || Math.abs(o.z - SIDE) < o.half + .74
}

export function courtesyCar() {
  return { ...carSpec([x, 0, start], Math.PI, 0x159a9b), name: 'Courtesy car' }
}

export class Wash {
  readonly pump: ReturnType<typeof pump>
  private readonly s: Site
  private readonly bay: ReturnType<typeof bay>
  private readonly brushes = brushes()
  private readonly jets = jets()
  private readonly floor = runoff()
  private readonly finish: Finish
  private readonly visitor: Visitor = { id: -1, x: 0, z: 0, y: 0, width: 0, half: 0, top: 0 }
  private readonly obstacle: Visitor = { ...this.visitor }
  private parked: Thing | null = null
  private inside: Visitor | null = null
  private motor = 0
  private hiss = 0
  private readonly soundAt = new THREE.Vector3(x, 1, z)
  readonly cycle = new Cycle()

  constructor(s: Site, courtesy: Thing, yards: Yards) {
    this.finish = new Finish(courtesy, yards)
    this.s = s
    this.bay = bay(s)
    this.pump = pump(s, this.cycle)
    this.bay.house.add(this.brushes.object, this.jets.object, this.floor.object)
  }

  reset(): void {
    this.cycle.reset()
    this.finish.reset()
    this.hiss = this.motor = 0
    this.inside = this.parked = null
    this.draw()
  }

  /** Keep the standard chase camera below the spray bars until the
   * rear bumper and the lens itself have come out the other side. */
  view(at: THREE.Vector3): number {
    if (Math.abs(at.x - x) > 4.5) return 0
    return (1 - THREE.MathUtils.smoothstep(Math.abs(at.z - z), gate + 8, gate + 14)) *
      (1 - THREE.MathUtils.smoothstep(Math.abs(at.x - x), 2.16, 4.5))
  }

  hint(at: THREE.Vector3, driving: boolean): string | undefined {
    if (!driving && this.pump.near(at)) return this.cycle.extra ? 'Extra foam · Walk through the wash' : 'Smack for extra foam'
    const near = Math.abs(at.x - x) < 3.21 && at.y < 2.88
    if (!near) return
    if (Math.abs(at.z - z) < gate + 1.2) return 'Splash & Dash · Keep moving'
    if (at.z > z + gate && at.z < start - 2.1) return driving ? 'Rollers ahead · Stay between the lines' : 'Splash & Dash · Walk through'
  }

  /** A broken hydrant can wet the paint and start the wipers even
   * far from the wash. It doesn't run the rollers or award the wash. */
  douse(car: Thing, dt: number, amount: number): void {
    if (car.state === 'home' && car.spec.axles) this.finish.douse(dt, car, amount)
  }

  splash(at: THREE.Vector3, k: number): boolean {
    if (at.y > .39 || !onRails(at)) return false
    this.s.particles.burst('drop', at, { n: 6, color: [0x98d4e8, 0xc8edff], spread: .096, life: .25, size: .014 + k * .012,
      speed: .51 + k, push: { x: 0, y: 1.09 * k, z: 0 } })
    return true
  }

  /** A parked car still deflects the brushes. Its driver can leave
   * and return without the machine running unattended forever. */
  leave(car: Thing): void {
    if (onRails(car.body.translation())) this.parked = car
  }

  private sense(car: Thing | null, v: Visitor): Visitor | null {
    const p = car?.body.translation() ?? this.s.events.pedestrian()?.pos
    if (!p || Math.abs(p.x - x) > 3.22 || Math.abs(p.z - z) > gate + 4 || p.y > 4.22) return null
    v.id = car?.id ?? -1
    v.x = p.x - x
    v.y = p.y
    v.z = p.z - z
    if (car) {
      const q = car.body.rotation()
      const side = Math.abs(2 * (q.x * q.z + q.y * q.w)), front = Math.abs(1 - 2 * (q.x * q.x + q.y * q.y))
      const truck = car.spec.axles?.truck, width = truck ? 1 : .957, half = truck ? 2 : 1.79
      v.width = front * width + side * half
      v.half = front * half + side * width
      v.top = p.y + car.spec.axles!.roof
    } else {
      v.width = .315
      v.half = .36
      v.top = p.y + .85
    }
    return v
  }

  step(dt: number, car: Thing | null): void {
    const s = this.s, w = this.cycle, v = this.sense(car, this.visitor)
    const parked = this.parked && this.parked !== car && this.parked.state === 'home'
      ? this.sense(this.parked, this.obstacle) : null
    if (!parked || !this.parked || !onRails(this.parked.body.translation())) this.parked = null
    // Occupants at the rollers take priority over those by the arches.
    this.inside = parked && (!v || atBrush(parked) || !atBrush(v)) ? parked : v
    const start = !w.power
    if (w.step(v, dt, this.inside) && v) {
      const at = new THREE.Vector3(v.x + x, v.y, v.z + z)
      s.sound.play('ding', { at })
      if (!s.events.marked('wash')) {
        s.events.mark('wash')
        s.events.reward(car ? 'Clean getaway' : 'Spin cycle', 1750)
      }
    }
    this.finish.step(dt, car, v, w.spray)
    if (this.parked && parked) this.finish.rinse(dt, this.parked, parked, w.spray)
    this.motor -= dt
    if (w.power > .26 && this.inside && atBrush(this.inside) && this.motor < 0) {
      s.sound.play('scrub', { at: this.soundAt, k: w.power })
      this.motor = .53
    }
    if (start && w.power) s.sound.play('tick', { at: this.soundAt })
    this.hiss -= dt
    if (w.spray > .16 && this.hiss < 0) {
      s.sound.play('wash', { at: this.soundAt, k: .74 * w.spray })
      this.hiss = .54
    }
  }

  draw(): void {
    const w = this.cycle
    if (this.bay.top.position.y !== w.height) {
      this.bay.top.position.y = w.height
      this.bay.house.userData.stir++
    }
    this.bay.signal(this.parked ? 2 : w.power ? 1 : 0)
    this.pump.draw()
    this.brushes.set(w, this.inside)
    this.jets.set(this.s.time, w, this.inside)
    this.floor.state.set(this.s.time, w.spray, w.air)
  }
}
