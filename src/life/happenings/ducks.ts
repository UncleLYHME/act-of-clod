import * as THREE from 'three'
import { clamp, damp, lerp, type Rng } from '../../core/math.ts'
import { RAPIER } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import { BAKERY_ZEBRA } from '../../world/layout.ts'
import { Duck } from '../duck.ts'
import { groundAt } from '../pavement.ts'
import type { Happening, Player, Stage } from './stage.ts'

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0)
const REST = [.95, .15, .15, -.41, -.41, -.96], DURATION = (12.8 + REST.length * .72) / 1.05

/** One duck, five ducklings, zero road sense. */
export class DuckCrossing implements Happening {
  readonly id = 'ducks'
  readonly news = ['Ducks crossing. Everything has stopped', 'Family of ducks holding up traffic', 'Ducks have right of way. They checked'] as const
  private readonly stage: Stage
  private readonly ducks: Thing[] = []
  private readonly birds = REST.map((_, i) => new Duck(i > 0))
  private readonly crossing = new RAPIER.Cuboid(7.89, .55, .82)
  private row = 0
  private lane = 0
  private drift = 0
  private check = 0
  private warden: Player | null = null
  private t = 0
  private z = 0
  private way = 1
  private talk = 0
  constructor(stage: Stage) {
    this.stage = stage
    const { site } = stage
    this.birds.forEach((bird, i) => {
      const k = i ? 0.42 : 1
      // taller than they look, so that drivers notice
      this.ducks.push(site.add({
        name: i ? 'Duckling' : 'Mother duck', cover: 'street', value: i ? 220 : 700, nature: 'moved', offstage: true, at: [0, 0.5, -36 - i], mass: i ? 3 : 9, grip: 4, bounce: 0.6, shapes: [{ kind: 'post', r: 0.32 * k + 0.08, h: 0.96 }],
        debris: { bit: 'paper', color: [0xf2cf3a, 0xf5f2ea], n: 10 }, onKnock: (t) => site.sound.play('quack', { at: t.body.translation() }),
        object: bird.root,
      }))
    })
  }

  /** The manhole covers and parked cars leave three good places to cross.
   * A cone can be kicked into one of them while the family is on its way. */
  private clear(z: number): boolean {
    const { physics } = this.stage.site
    let free = true
    physics.world.intersectionsWithShape(V.set(0, .59, z), Q.identity(), this.crossing, c => {
      const item = physics.ownerOf(c)
      if (item?.kind === 'thing') {
        const t = item.thing
        const obstacle = t.state === 'loose' || (t.state === 'home' && t.spec.nature === 'loose')
        if (obstacle && !t.spec.offstage && t.before.lengthSq() < 1) free = false
      }
      return free
    })
    return free
  }

  private look(): void {
    this.check = .16
    if (this.clear(this.lane)) return
    for (const shift of [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.6, -1.6, 2, -2]) {
      const z = this.row + shift
      if (z === this.lane || !this.clear(z)) continue
      this.lane = z
      return
    }
  }

  private pose(i: number, h: number): boolean {
    const d = this.ducks[i], bird = this.birds[i]
    if (!d || !bird || (h && d.state !== 'home')) return false
    // Two abreast on each pavement, stretching into a file out in the road.
    const u = clamp(this.t / DURATION), spread = Math.sin(Math.PI * u) ** 2
    const start = REST[i] ?? 0, along = 12.9 * u + (1.75 - .7 * i - start) * spread
    const x = this.way * (-6.45 + start + along)
    const offset = i && i < 5 ? (i % 2 ? .3 : -.3) * (1 - spread * .48) : 0
    const z = this.z + offset + .14 * Math.sin(x * .68)
    const curb = clamp((Math.abs(x) - 4.79) / .32)
    V.set(x, .49 + lerp(groundAt(4.6, z), groundAt(5.3, z), curb), z)
    if (h) {
      const was = d.body.translation()
      bird.advance(Math.hypot(x - was.x, z - was.z))
      d.before.set(x - was.x, V.y - was.y, z - was.z).divideScalar(h)
      Q.setFromAxisAngle(UP, Math.atan2(d.before.x, d.before.z))
      d.body.setNextKinematicTranslation(V)
      d.body.setNextKinematicRotation(Q)
    } else {
      bird.start(i * .07)
      d.body.setRotation(Q.setFromAxisAngle(UP, this.way * Math.PI / 2), true)
      d.appear(V)
    }
    return true
  }

  begin(r: Rng): boolean {
    if (this.ducks.some((d) => d.state !== 'gone')) return false
    this.row = this.lane = r.pick([BAKERY_ZEBRA, 24.9, 41.5])
    this.look()
    this.z = this.lane
    this.drift = 0
    this.way = r.chance(0.5) ? 1 : -1
    this.t = 0
    this.talk = 1
    this.ducks.forEach((_, i) => this.pose(i, 0))
    this.warden = this.stage.hire(this.way * -1.2, this.z + 1.5, 0, 'Traffic warden, for once', { hat: 'cap', garment: 'hivis', prop: 'mallet' })
    return true
  }
  step(h: number): boolean {
    const { site, rng } = this.stage
    this.t += h
    if (this.t >= DURATION) return false
    if ((this.check -= h) <= 0) this.look()
    this.drift = damp(this.drift, clamp((this.lane - this.z) * 2.6, -1, 1), 8, h)
    this.z += this.drift * h
    let left = 0
    for (let i = 0; i < this.ducks.length; i++) if (this.pose(i, h)) left++
    if (this.warden?.actor.up) {
      const { actor: { at }, feet } = this.warden
      if (at.z < this.lane + 1.42) feet.go(at.x, this.lane + 1.5, 1.8, 'walk', h)
      else feet.wait('hail', h)
    }
    if ((this.talk -= h) < 0) {
      this.talk = 1.2 + rng() * 2
      const d = this.ducks[0]
      if (d?.state === 'home') site.sound.play('quack', { at: d.body.translation() })
    }
    return left > 0
  }
  end(): void {
    for (const d of this.ducks) if (d.state === 'home') d.remove()
    if (this.warden) this.stage.dismiss(this.warden)
    this.warden = null
  }
}
