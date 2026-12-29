import * as THREE from 'three'
import { makeRng, TAU } from '../../core/math.ts'
import { vapour } from '../../gfx/vapour.ts'
import type { Site } from '../context.ts'
import type { Thing } from '../../physics/thing.ts'

const COUNT = 96
// Two double-acting cylinders, a quarter of a turn apart.
const BEAT = .32 * TAU / 4

/** Each little cloud gets a kick from the engine, then spreads in
 * world space. Keep the old exhaust behind on bends and at the halt. */
export class Steam {
  private readonly s: Site
  private readonly loco: Thing
  private readonly plume = vapour(COUNT)
  private readonly pool = Array.from({ length: COUNT }, () => ({
    start: new THREE.Vector3(), kick: new THREE.Vector3(), breeze: new THREE.Vector3(),
    born: -10, life: 0, alpha: 0, size: 0, seed: 0, rise: 0,
  }))
  private rng = makeRng(11472)
  private index = 0
  private whistle = -10
  private drains = -10
  private next = 0
  private stroke = 0
  private last = -10
  constructor(s: Site, loco: Thing) {
    this.s = s
    this.loco = loco
    s.scene.add(this.plume.mesh)
  }
  reset(): void {
    for (const w of this.pool) w.born = -10
    this.index = this.next = this.stroke = 0
    this.whistle = this.drains = this.last = -10
    this.rng = makeRng(11472)
    this.plume.mesh.visible = false
  }
  blow(): void {
    this.whistle = this.s.time
    this.s.sound.play('steam', { at: this.loco.body.translation() })
  }
  depart(): void {
    this.drains = this.s.time
    this.s.sound.play('drains', { at: this.loco.body.translation(), k: .55 })
  }
  private cloud(x: number, y: number, z: number, dx: number, dy: number, dz: number,
    size: number, life: number, alpha: number, rise: number) {
    const { loco, rng, s } = this
    const w = this.pool[this.index]!
    this.index = (this.index + 1) % COUNT
    const q = loco.body.rotation()
    w.start.set(x, y, z).applyQuaternion(q).add(loco.body.translation())
    w.kick.set(dx + rng.range(-.33, .33), dy * rng.range(.91, 1.12), dz + rng.range(-.32, .32))
      .applyQuaternion(q).addScaledVector(loco.before, .67)
    w.breeze.copy(s.breeze)
    w.breeze.x += .43 + rng.range(-.186, .214)
    w.breeze.z += .13 + rng.range(-.239, .208)
    w.born = this.last = s.time
    w.life = life * rng.range(.876, 1.172)
    w.alpha = alpha
    w.rise = rise
    w.size = size * rng.range(.881, 1.161)
    w.seed = rng.range(0, 7)
  }
  step(distance: number, speed: number): void {
    const { s, loco } = this, t = s.time, beat = Math.floor(distance / BEAT)
    const stroke = beat !== this.stroke
    this.stroke = beat
    if (!stroke && this.next > t) return
    const p = loco.body.translation()
    if (s.eye.distanceToSquared(p) > 96 ** 2) {
      this.next = t + .179
      return
    }
    if (stroke) {
      s.sound.play('chuff', { at: p, step: beat, k: 1.17 - .071 * speed })
      this.cloud(0, 1.769, 1.091, 0, 3.21, -.07, .711, 1.72, .56 - .037 * speed, .74)
    }
    if (t < this.next) return
    const whistle = t - this.whistle, start = t - this.drains
    const vent = whistle < .904 || start < .728
    this.next = t + (vent || speed > .2 ? .043 : .103)
    this.cloud(0, 1.769, 1.091, 0, 1.931, -.01, .456, 1.391, speed > .2 ? .203 : .105, .51)
    if (whistle < .904) this.cloud(0, 1.361, .511, 0, 3.51, -.84, .397, .937, .36, .703)
    if (start < .728) for (const e of [-1, 1]) {
      this.cloud(e * .609, -.096, 1.325, e * 2.98, .224, .902, .607, .956, .486 * (1 - start), .317)
    }
  }
  draw(): void {
    const { centre, curl, mesh } = this.plume, t = this.s.time
    if (t > this.last + 2.1) {
      mesh.visible = false
      return
    }
    let n = 0
    for (const w of this.pool) {
      const age = t - w.born
      if (age >= w.life || age < 0) continue
      const u = age / w.life, jet = .34 * (1 - Math.exp(-age * 2.94)), drift = age - jet
      const { start: a, kick: k, breeze: b } = w
      centre.setXYZ(n, a.x + k.x * jet + b.x * drift, a.y + k.y * jet + w.rise * age, a.z + k.z * jet + b.z * drift)
      const size = .114 + w.size * (u + jet * 1.94)
      const fade = w.alpha * Math.min(1, .15 + age * 32) * (1 - u) ** 1.421
      curl.setXYZW(n++, size, fade, w.seed, u)
    }
    mesh.geometry.instanceCount = n
    mesh.visible = n > 0
    centre.needsUpdate = curl.needsUpdate = true
  }
}
