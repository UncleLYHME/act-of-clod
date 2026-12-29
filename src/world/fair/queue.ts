import * as THREE from 'three'
import { clamp, makeRng, wrap } from '../../core/math.ts'
import { PATTERN } from '../../gfx/surface.ts'
import { Actor, FEET } from '../../life/actor.ts'
import type { Act } from '../../life/acts.ts'
import { somebody, type Order } from '../../life/looks.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { type Revolution, WHEEL } from './revolution.ts'
import { GOLD, OCEAN, RED } from './wheelwork.ts'

/** Two pairs waiting either side of the rail. Leave the crossing in
 * front of the arch and the whole ramp clear in both directions. */
const places: [number, number, number, Order][] = [
  [-2.09, 145.23, 2.14, { hat: 'cap', coat: RED, legs: OCEAN, pattern: 0, garment: 'tie', build: 1 }],
  [2.53, 146.35, 1.01, { hat: 'none', coat: 0x009d96, pattern: PATTERN.dots, garment: 'dress', build: 5 }],
  [3.75, 146.91, -1.85, { hat: 'sun', coat: GOLD, garment: 'rucksack', build: 3 }],
  [-4.04, 147.54, .36, { hat: 'none', coat: 0x854cb1, garment: 'dungarees', build: 6, prop: 'balloon' }],
  [-5.76, 147.16, .85, { hat: 'glasses', coat: 0xdb6853, pattern: PATTERN.stripes, garment: 'none', build: 0, prop: 'phone' }],
]

export class Queue {
  private readonly people: Actor[] = []
  private readonly focus = new THREE.Vector3()
  private readonly hub = new THREE.Vector3(0, 12, WHEEL.z)
  private readonly entrance = new THREE.Vector3(0, FEET, 142)
  private lastHit = -Infinity
  private fallen?: Thing

  /** Called after the rest of the street has been cast. */
  fill(s: Site): void {
    for (let i = 0; i < places.length; i++) {
      const person = new Actor(s, s.crowd, { indoors: false })
      this.people.push(person)
      s.extras.push(person)
    }
  }

  reset(s: Site): void {
    this.lastHit = -Infinity
    this.fallen = undefined
    const rng = makeRng(254)
    this.people.forEach((a, i) => {
      const [x, z, facing, clothes] = places[i]!
      a.cast(somebody(rng, { prop: 'none', shorts: false, ...clothes }), new THREE.Vector3(x, FEET, z), facing,
        i ? 'Fairgoer' : 'Ride attendant')
      a.onHit = () => this.startle(s.time)
    })
  }

  step(s: Site, run: Revolution, h: number): void {
    const p = s.events.pedestrian()?.pos
    const near = p && Math.abs(p.x) < 6 && Math.abs(p.z - 146) < 8 && p.y < 5
    const age = s.time - this.lastHit
    const rolling = run.phase === 'rolling'
    if (!rolling && !near && age > 2 && s.eye.distanceToSquared(this.hub) > 70 ** 2) return
    const car = this.focus.set(Math.sin(run.angle) * WHEEL.radius, WHEEL.floor + run.height + 1.5, WHEEL.z)
    if (this.fallen) {
      if (this.fallen.state === 'gone') car.copy(this.hub)
      else car.copy(this.fallen.body.translation()).y += 1.3
    }
    for (let i = 0; i < this.people.length; i++) {
      const a = this.people[i]!
      if (!a.up) continue
      const t = s.time + i * 1.65
      let aim = car, act: Act = 'stand'
      if ((a.act === 'cower' || age >= .064 * i) && age < 1.18 + i * .137) {
        act = 'cower'
      } else if (this.fallen) {
        act = 'gawp'
      } else if (rolling) {
        // Follow the occupied cabin, then lose interest while it is
        // high overhead. The photographer waits for the descent.
        const start = run.elapsed, end = WHEEL.seconds - start
        if (i === 4) act = start < 6.3 || end < 9 ? 'film' : 'text'
        else if (i === 3) act = (start > .38 && start < 5.3) || end < 5.8 ? 'hail' : 'gawp'
        else if (i === 0) act = start < 2.5 || end < 1.6 ? 'wave' : 'stand'
        else if (start > .7 && start < 4.5 && i === 2) act = 'point'
        else if ((start > .27 && start < 5.4 && i === 1) || end < 4.2 - i) act = 'wave'
        else if (start > 6.2 && end > 4.2 && this.people[3 - i]!.up) { aim = this.people[3 - i]!.at; act = 'chat' }
      } else if (i === 0) {
        if (near) {
          aim = p
          act = p.z < 145.1 ? 'wave' : p.z < 149 ? 'present' : 'stand'
        } else aim = this.entrance
      } else if (i < 3 && this.people[3 - i]!.up) {
        aim = this.people[3 - i]!.at
        act = t % 6.3 < 3.8 ? 'chat' : 'stand'
      } else {
        aim = this.hub
        act = i !== 4 ? 'gawp' : t % 11 < 5 ? 'film' : 'text'
      }
      const dx = aim.x - a.at.x, dz = aim.z - a.at.z
      const turn = wrap(Math.atan2(dx, dz) - a.yaw)
      if (Math.abs(turn) > .29) {
        a.turn(a.yaw + clamp(turn, -.52, .52), 3.6, h)
        a.place(h)
      }
      a.eyes.turn = act === 'text' ? 0 : clamp(turn, -.79, .79)
      const up = aim.y - FEET - (aim === car || aim === this.hub ? .65 : 0)
      a.eyes.nod = act === 'text' ? 0 : clamp(-Math.atan2(up, Math.hypot(dx, dz)), act === 'gawp' ? -.24 : -.53, .32)
      a.do(act, i * 1.13)
    }
  }

  startle(time: number, fallen?: Thing): void {
    this.lastHit = time
    if (fallen) this.fallen = fallen
  }
}
