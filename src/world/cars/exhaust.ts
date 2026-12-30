import * as THREE from 'three'
import { clamp, makeRng } from '../../core/math.ts'
import { vapour } from '../../gfx/vapour.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { shallows, TIDE } from '../harbour/chart.ts'
import { dent } from './panels.ts'

const COUNT = 384
const origin = new THREE.Vector3(), orientation = new THREE.Quaternion()

/** Idle, a fresh start and a broken radiator all leave different trails.
 * Emit from the actual deformed panel at the physics rate. The gas loses
 * the vehicle's velocity quickly and the prevailing wind takes over. */
export class Exhaust {
  private readonly site: Site
  private readonly plume
  private engines: { car: Thing; next: number; vent: number; running: number; heat: number; damage: number }[] = []
  private readonly wisps = Array.from({ length: COUNT }, () => ({
    start: new THREE.Vector3(), kick: new THREE.Vector3(), air: new THREE.Vector3(),
    born: -10, life: 0, seed: 0, size: 0, alpha: 0, dark: 0, rise: 0,
  }))
  private rng = makeRng(4412)
  private cursor = 0
  private until = 0

  constructor(site: Site) {
    this.site = site
    this.plume = vapour(COUNT, site.scene)
  }

  reset(cars: readonly Thing[]): void {
    // Climate resets at each fling, but Five flings and Bowling keep
    // the wrecks. Only a repaired radiator gets a fresh start.
    const previous = new Map(this.engines.map(e => [e.car, e]))
    this.engines = cars.map(car => {
      const wear = car.spec.axles?.wear.engine ?? 0
      const old = wear ? previous.get(car) : undefined
      return { car, next: 0, vent: 0, running: 0, heat: old?.heat ?? 0, damage: old?.damage ?? wear }
    })
    for (const w of this.wisps) w.born = -10
    this.until = this.cursor = 0
    this.rng = makeRng(4412)
    this.plume.mesh.visible = false
    this.plume.mesh.geometry.instanceCount = 0
  }

  step(h: number, cold: number): void {
    const { site: s, rng } = this
    for (const e of this.engines) {
      const { car } = e, { axles: a, motor } = car.spec
      if (!a || car.state === 'gone') {
        e.running = e.heat = e.damage = 0
        continue
      }
      const on = !a.tank?.empty && (a.occupied || car.spec.nature === 'moved' && car.state === 'home')
      const damage = a.wear.engine
      const leaking = damage >= .115
      const start = damage > e.damage + .08 && leaking
      e.damage = damage
      e.running = on ? e.running + h : 0
      // A recently abandoned car keeps hissing, then cools down.
      e.heat = !leaking ? 0 : on || start ? 1 : Math.max(0, e.heat - h / (4 + 14 * damage))
      const vent = e.heat > 0 && (start || s.time >= e.vent)
      const mist = on && cold && !motor?.electric && s.time >= e.next
      if (!mist && !vent) continue
      const p = car.body.translation()
      const range = a.occupied ? 1 : clamp((52 - s.eye.distanceTo(p)) / 21)
      if (!range || car.spec.burning?.()) {
        e.next = e.vent = s.time + .18
        continue
      }
      const v = Math.min(32, car.before.length())
      const load = a.occupied ? a.revs : clamp(v / 15)
      orientation.copy(car.body.rotation() as THREE.Quaternion).multiply(a.chassis.quaternion)
      if (mist) {
        // The short clear jet becomes visible as it mixes with cold air.
        const burst = 1 + .73 * Math.exp(-e.running * 1.54)
        const pulse = .89 + .11 * Math.sin(e.running * 23)
        e.next = s.time + rng.range(.052, .078) / (1 + load * .75)
        dent(origin, a.wear, a.truck, .524, a.truck ? -.48 : -.343, a.truck ? -2.05 : -1.87)
        origin.applyQuaternion(orientation).add(p)
        if (origin.y > .08 && !(origin.y < TIDE && shallows(origin.x, origin.z))) {
          this.emit(car, -.53, -(2.36 + load * 2.6) * pulse, .35 + .21 * load, 1.19,
            .187 * burst * cold * range * pulse / (1 + v * .051), .014, .21)
        }
      }
      if (!vent) continue
      const side = a.wear.front.bias || .42
      const x = Math.sign(side) * (.28 + Math.abs(side) * .31) + rng.range(-.123, .123)
      dent(origin, a.wear, a.truck, x, a.truck ? .571 : .247, a.truck ? 1.936 : 1.41)
      origin.applyQuaternion(orientation).add(p)
      e.vent = s.time + rng.range(.038, .071) / (.63 + .49 * damage + .39 * load)
      if (start) s.sound.play('drains', { at: origin, k: .38 + .46 * damage })
      const soot = motor?.electric ? .22 : clamp((damage - .18) * 1.35 + .23 * load)
      this.emit(car, .85 + .71 * damage, .06, .42 + .41 * damage, 1.26 + damage * .78,
        (.23 + .33 * damage) * range * e.heat, .19 + soot * rng.range(.51, .76), .42 + .31 * damage)
    }
  }

  private emit(car: Thing, dy: number, dz: number, size: number, life: number, alpha: number, dark: number, rise: number): void {
    const { site: s, rng } = this, w = this.wisps[this.cursor]!
    this.cursor = (this.cursor + 1) % COUNT
    w.start.copy(origin)
    w.kick.set(rng.range(-.27, .27), dy * rng.range(.83, 1.13), dz + rng.range(-.19, .19))
      .applyQuaternion(orientation).addScaledVector(car.before, .85)
    w.air.copy(s.breeze).multiplyScalar(.63)
    w.air.x += rng.range(.14, .58)
    w.air.z += rng.range(-.18, .26)
    w.born = s.time
    w.life = life * rng.range(.84, 1.16)
    w.seed = rng.range(0, 9)
    w.size = size * rng.range(.81, 1.28)
    w.alpha = alpha
    w.dark = dark
    w.rise = rise
    this.until = Math.max(this.until, w.born + w.life)
  }

  draw(): void {
    const { centre, curl, soot, mesh } = this.plume, t = this.site.time
    if (t >= this.until) {
      mesh.visible = false
      mesh.geometry.instanceCount = 0
      return
    }
    let n = 0
    for (const w of this.wisps) {
      const age = t - w.born
      if (age < 0 || age >= w.life) continue
      const u = age / w.life, jet = .29 * (1 - Math.exp(-age / .29)), drift = age - jet
      const { start: p, kick: k, air: b } = w
      centre.setXYZ(n, p.x + k.x * jet + b.x * drift, p.y + k.y * jet + w.rise * drift, p.z + k.z * jet + b.z * drift)
      const steam = w.dark < .1
      const fade = (steam ? clamp((age - .055) * 7) : Math.min(1, age * 22)) * (1 - u) ** 1.34
      curl.setXYZW(n, (steam ? .036 : .078) + w.size * (u + jet * (steam ? 1.58 : 2.05)), w.alpha * fade, w.seed, u)
      soot.setX(n++, w.dark * (1 - .46 * u))
    }
    mesh.geometry.instanceCount = n
    mesh.visible = n > 0
    centre.needsUpdate = curl.needsUpdate = soot.needsUpdate = true
  }
}
