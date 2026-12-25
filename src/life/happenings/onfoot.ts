import * as THREE from 'three'
import { clamp, type Rng } from '../../core/math.ts'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import { groundAt } from '../pavement.ts'
import type { Act } from '../acts.ts'
import type { Hat } from '../body.ts'
import type { Happening, Player, Stage } from './stage.ts'

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0)

/** Out of a shop with the takings, on foot, in broad daylight or otherwise. */
export class Robbery implements Happening {
  readonly id = 'robbery'
  readonly news = ['Robbery in progress. Please form a queue', 'Shop robbed. Again', 'Thief on foot. Very much on foot', 'Alarm going off. Nobody has the code'] as const
  private readonly stage: Stage
  private thief: Player | null = null
  private officer: Player | null = null
  private keeper: Player | null = null
  private t = 0
  private alarm = 0
  private held = false
  constructor(stage: Stage) { this.stage = stage }

  begin(r: Rng): boolean {
    const { stage } = this, shops = stage.homes.filter((h) => h.suite.shop && h.building.standing && Math.abs(h.building.spec.x) < 37 && h.building.spec.z < 45)
    const shop = shops[r.int(0, shops.length - 1)]
    if (!shop) return false
    const door = shop.suite.spot(0, -1.4), yaw = shop.suite.yaw
    this.thief = stage.hire(door.x, door.z, yaw, 'Shoplifter, ambitious', { hat: 'balaclava', coat: 0x33343f, garment: 'none', prop: 'sack', fit: 0.9 })
    if (!this.thief) return false
    const { map } = stage.streets
    const to = map.corner(map.near(r, map.nearest(door.x, door.z), 70))
    this.thief.toward(to.x, to.z)
    this.thief.actor.onHit = () => { stage.site.events.reward('Citizen\'s arrest', 2000); stage.site.events.mark('arrest') }
    this.officer = this.keeper = null
    this.t = this.alarm = 0
    this.held = false
    stage.site.sound.play('alarm', { at: door })
    stage.streets.gather(() => this.thief?.actor.up ? this.thief.actor.at : null, 20, 5, ['point', 'film', 'gawp'])
    const p = stage.hire(door.x + Math.cos(yaw) * 0.8, door.z - Math.sin(yaw) * 0.8, yaw, 'Shopkeeper, robbed', { garment: 'apron', prop: 'broom', fit: 0.3 })
    if (p) {
      this.keeper = p
      stage.say(r.pick(['Stop! Thief!', 'That is my till!', 'He took the good doughnuts!', 'I have your face on camera! Sort of!']), p.actor.at)
    }
    return true
  }
  step(h: number): boolean {
    const { stage, thief, officer, keeper } = this, { rng, site } = stage
    if (!thief) return false
    this.t += h
    if (keeper?.actor.up) keeper.feet.wait('argue', h)
    if (!officer && this.t > 1.6) {
      const c = thief.actor.at, { map } = stage.streets, from = map.corner(map.near(rng, map.nearest(c.x, c.z), 14))
      this.officer = stage.hire(from.x, from.z, 0, 'Police officer', { hat: 'police', garment: 'tunic', coat: 0x24345c, legs: 0x1d2233, prop: 'baton' })
      if (this.officer) {
        this.officer.actor.onHit = () => site.events.reward('Assaulting an officer', 900)
        site.sound.play('whistle', { at: { x: from.x, y: 1.5, z: from.z } })
      }
    }
    if (this.t < 7 && (this.alarm -= h) < 0) {
      this.alarm = 1.4
      if (keeper) site.sound.play('alarm', { at: keeper.actor.at })
    }
    if (!thief.actor.up) {
      if (officer?.actor.up && officer.after(thief.actor.thing.body.translation(), 4.6, 'chase', h) < 1.3) officer.feet.wait('point', h)
      return this.t < 26
    }
    const { at } = thief.actor, d = officer?.actor.up ? officer.actor.at.distanceTo(at) : 99
    if (this.held || d < 1.15) {
      if (!this.held) {
        this.held = true
        this.t = Math.max(this.t, 24)
        stage.say(rng.pick(['You are nicked!', 'Got you! Finally!', 'It is only a loan!']), at)
        site.events.news('Thief caught. Officer needs a sit down')
      }
      thief.feet.wait('cower', h)
      officer?.feet.wait(this.t > 26 ? 'puff' : 'point', h)
      return this.t < 30
    }
    if (!thief.run(4.5, 'rob', h)) {
      const { map } = stage.streets, c = map.corner(map.near(rng, map.nearest(at.x, at.z), 60))
      thief.toward(c.x, c.z)
    }
    if (rng() < h * 3.5) site.particles.burst('cash', at, { n: 1, speed: 2, size: 0.13, life: 3, color: [0x7fb069, 0x9fc98a] })
    // everybody gets tired, but the officer has had breakfast
    if (officer?.actor.up) officer.after(at, 3.7 + this.t * 0.1, 'chase', h)
    if (this.t < 32) return true
    site.events.news('Thief got away. Prices to rise')
    return false
  }
  end(): void {
    for (const p of [this.thief, this.officer, this.keeper]) if (p) this.stage.dismiss(p)
    this.thief = this.officer = this.keeper = null
  }
}

/** One duck, five ducklings, zero road sense. */
export class DuckCrossing implements Happening {
  readonly id = 'ducks'
  readonly news = ['Ducks crossing. Everything has stopped', 'Family of ducks holding up traffic', 'Ducks have right of way. They checked'] as const
  private readonly stage: Stage
  private readonly ducks: Thing[] = []
  private warden: Player | null = null
  private s = 0
  private z = 0
  private way = 1
  private talk = 0
  constructor(stage: Stage) {
    this.stage = stage
    const { site } = stage
    for (let i = 0; i < 6; i++) {
      const k = i ? 0.42 : 1
      // taller than they look, so that drivers notice
      this.ducks.push(site.add({
        name: i ? 'Duckling' : 'Mother duck', cover: 'street', value: i ? 220 : 700, nature: 'moved', offstage: true, at: [0, 0.5, -36 - i], mass: i ? 3 : 9, grip: 4, bounce: 0.6, shapes: [{ kind: 'post', r: 0.32 * k + 0.08, h: 0.96 }],
        debris: { bit: 'paper', color: [0xf2cf3a, 0xf5f2ea], n: 10 }, onKnock: (t) => site.sound.play('quack', { at: t.body.translation() }),
        object: prototype(i ? 'duckling' : 'mother', (b) => {
          const c = i ? 0xf2cf3a : 0xf5f2ea
          b.at(0, -0.49, 0, 0, () => {
            b.ball(0.34 * k, 0, 0.36 * k + 0.05, 0, c, LOOK.matte, { s: [0.85, 0.8, 1.2] }).ball(0.21 * k, 0, 0.82 * k + 0.05, 0.24 * k, c, LOOK.matte).ball(0.12 * k, 0, 0.78 * k + 0.05, 0.46 * k, 0xe8702a, LOOK.gloss, { s: [1.1, 0.45, 1] })
            for (const e of [-1, 1]) b.ball(0.04 * k, e * 0.1 * k, 0.88 * k + 0.05, 0.42 * k, 0x1d1b2b, LOOK.gloss).box(0.13 * k, 0.03, 0.2 * k, e * 0.13 * k, 0.02, 0.04, 0xe8702a, LOOK.matte, 0)
            b.cyl(0.08 * k, 0.12 * k, 0.4 * k, 0, 0.6 * k + 0.05, 0.16 * k, c, LOOK.matte, 8)
          })
        }),
      }))
    }
  }
  private pose(i: number): boolean {
    const d = this.ducks[i], s = this.s - i * 0.72
    if (!d || d.state !== 'home') return false
    const x = this.way * (-6.4 + s), waddle = Math.sin(this.s * 9 + i * 1.7)
    V.set(clamp(x, -6.4, 6.4), groundAt(x, this.z) + 0.49 + Math.abs(waddle) * 0.04, this.z + Math.sin(s * 0.8) * 0.25)
    d.before.set(this.way * 0.9, 0, 0)
    d.body.setNextKinematicTranslation(V)
    d.body.setNextKinematicRotation(Q.setFromAxisAngle(UP, (this.way * Math.PI) / 2 + waddle * 0.2))
    return true
  }
  begin(r: Rng): boolean {
    if (this.ducks.some((d) => d.state !== 'gone')) return false
    // between the parked cars and past the manhole covers, not through them
    this.z = r.pick([19.5, 24.9, 41.5])
    this.way = r.chance(0.5) ? 1 : -1
    this.s = 0
    this.talk = 1
    this.ducks.forEach((d, i) => d.appear(V.set(this.way * (-6.4 - i * 0.1), 0.63, this.z)))
    const w = this.stage.hire(0, this.z + 1.5, 0, 'Traffic warden, for once', { hat: 'cap', garment: 'hivis', prop: 'mallet' })
    if (w) w.actor.at.x = this.way * -1.2
    this.warden = w
    return true
  }
  step(h: number): boolean {
    const { site, rng } = this.stage
    this.s += h * 1.05
    let left = 0
    for (let i = 0; i < this.ducks.length; i++) if (this.pose(i)) left++
    if (this.warden?.actor.up) this.warden.feet.wait('hail', h)
    if ((this.talk -= h) < 0) {
      this.talk = 1.2 + rng() * 2
      const d = this.ducks[0]
      if (d?.state === 'home') site.sound.play('quack', { at: d.body.translation() })
    }
    return left > 0 && this.s < 12.8 + this.ducks.length * 0.72
  }
  end(): void {
    for (const d of this.ducks) if (d.state === 'home') d.remove()
    if (this.warden) this.stage.dismiss(this.warden)
    this.warden = null
  }
}

/** Neither fun nor, by the end, much of a run. */
export class FunRun implements Happening {
  readonly id = 'funrun'
  readonly news = ['Fun run. It is not fun', 'Annual fun run underway. Two have already stopped', 'Runners on the road. Please overtake politely'] as const
  private readonly stage: Stage
  private pack: { p: Player; side: number; lag: number; pace: number }[] = []
  private t = 0
  constructor(stage: Stage) { this.stage = stage }
  begin(r: Rng): boolean {
    this.t = 0
    for (let i = 0; i < 8; i++) {
      const side = r.range(-1.1, 1.1), p = this.stage.hire(side, 40 + i * 1.2, Math.PI, 'Fun runner', { garment: 'bib', shorts: true, prop: 'none', hat: r.pick(['none', 'none', 'cap', 'headphones', 'crown', 'party'] as const satisfies readonly Hat[]) })
      if (p) this.pack.push({ p, side, lag: i * 1.2, pace: r.range(3.1, 4.1) })
    }
    this.stage.traffic.clear(16)
    return this.pack.length > 3
  }
  step(h: number): boolean {
    this.t += h
    for (const m of this.pack) if (m.p.actor.up) {
      const { actor } = m.p, tired = Math.sin(this.t * 0.35 + m.lag * 3) > 0.93
      if (tired) m.p.feet.wait('puff', h)
      else m.p.after({ x: m.side, z: actor.at.z - 6 }, m.pace, 'run', h)
      if (actor.at.z < -39) {
        this.stage.dismiss(m.p)
        this.pack = this.pack.filter((q) => q !== m)
      }
    }
    if (Math.floor(this.t / 4) !== Math.floor((this.t - h) / 4)) {
      this.stage.traffic.clear(4.5)
      const m = this.pack[this.stage.rng.int(0, Math.max(0, this.pack.length - 1))]
      if (m) this.stage.say(this.stage.rng.pick(['Is it far?', 'I was told there would be cake!', 'My laces!', 'Personal best! Of anything!', 'Why am I doing this?']), m.p.actor.at)
    }
    return this.pack.some((m) => m.p.actor.up) && this.t < 40
  }
  end(): void {
    for (const m of this.pack) this.stage.dismiss(m.p)
    this.pack = []
  }
}

/** It is every cheese for itself. */
export class RunawayCheese implements Happening {
  readonly id = 'cheese'
  readonly news = ['Large cheese rolling towards the plaza', 'Runaway cheese. It is a cheddar', 'Cheese at large'] as const
  private readonly stage: Stage
  private readonly wheel: Thing
  private owner: Player | null = null
  private t = 0
  constructor(stage: Stage) {
    this.stage = stage
    const { site } = stage
    this.wheel = site.add({
      name: 'Runaway cheese', cover: 'food', value: 1800, nature: 'loose', offstage: true, at: [0, 1.3, 44], mass: 110, friction: 0.9, bounce: 0.35, mark: 'cheese', shapes: [{ kind: 'post', r: 1.1, h: 0.7, axis: 'x' }],
      debris: { bit: 'crumb', color: [0xf2c23a, 0xe8a53c], n: 26 }, onKnock: (t) => { site.sound.play('boing', { at: t.body.translation() }); site.events.reward('Cut the cheese', 1000) },
      object: prototype('runaway', (b) => {
        b.cyl(1.1, 1.1, 0.66, 0, 0, 0, 0xf2c23a, LOOK.paint, 28, { rz: Math.PI / 2 }).cyl(1.12, 1.12, 0.5, 0, 0, 0, 0xcf3a2f, LOOK.gloss, 28, { rz: Math.PI / 2 })
        for (let i = 0; i < 7; i++) for (const e of [-1, 1]) b.ball(0.14 + (i % 3) * 0.05, e * 0.33, Math.sin(i * 2.4) * 0.25 * ((i % 3) + 1), Math.cos(i * 2.4) * 0.25 * ((i % 3) + 1), 0xd9a02a, LOOK.matte, { s: [0.2, 1, 1] })
      }),
    })
  }
  begin(r: Rng): boolean {
    if (this.wheel.state !== 'gone') return false
    this.t = 0
    const x = r.range(-0.8, 0.8)
    this.wheel.appear(V.set(x, 1.25, 43))
    this.wheel.body.setLinvel({ x: r.range(-0.3, 0.3), y: 0, z: -9 }, true)
    this.wheel.body.setAngvel({ x: -8, y: 0, z: 0 }, true)
    this.owner = this.stage.hire(x, 46, Math.PI, 'Cheesemaker, bereft', { hat: 'chef', garment: 'apron', prop: 'none', fit: 0.6 })
    if (this.owner) this.stage.say(r.pick(['MY CHEESE!', 'Stop that cheese!', 'It is only three months old!']), this.owner.actor.at)
    return true
  }
  step(h: number): boolean {
    const { stage, wheel } = this, p = wheel.body.translation(), v = wheel.body.linvel(), fast = Math.hypot(v.x, v.z)
    this.t += h
    // downhill, in spirit
    if (fast > 1 && fast < 10 && p.z > -50 && this.t < 14) wheel.body.applyImpulse({ x: -p.x * h * 40, y: 0, z: -h * 520 }, true)
    if (fast > 3) for (const a of stage.near(p.x + v.x * 0.08, p.z + v.z * 0.08, 1.4)) if (a !== this.owner?.actor) stage.bowl(a, v, 6)
    if (this.owner?.actor.up) {
      if (this.owner.after(p, 5, 'flee', h) < 1.7) this.owner.feet.wait(fast < 0.6 ? 'sulk' : 'hail', h)
    }
    return this.t < 24
  }
  end(): void {
    if (this.owner) this.stage.dismiss(this.owner)
    this.owner = null
  }
}

/** Nobody knows whose birthday it is. */
export class StreetParty implements Happening {
  readonly id = 'party'
  readonly news = ['Street party. You were not invited', 'Impromptu disco reported', 'Flash mob. Officers are joining in'] as const
  private readonly stage: Stage
  private dancers: { p: Player; act: Act }[] = []
  private t = 0
  private beat = 0
  constructor(stage: Stage) { this.stage = stage }
  begin(r: Rng): boolean {
    const [x, z] = r.pick<readonly [number, number]>([[0, -46], [-16, -58], [14, -72], [0, -76], [-20, -84]]), act = r.pick(['dance', 'disco', 'twist', 'jumps'] as const)
    this.t = this.beat = 0
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, p = this.stage.hire(x + Math.sin(a) * 2.6, z + Math.cos(a) * 2.6, a + Math.PI, 'Dancer', { hat: r.pick(['party', 'party', 'top', 'sun', 'none', 'headphones'] as const satisfies readonly Hat[]), prop: 'none' })
      if (p) this.dancers.push({ p, act: r.chance(0.7) ? act : r.pick(['dance', 'disco', 'twist', 'jumps'] as const) })
    }
    this.stage.streets.gather(() => V.set(x, 1, z).clone(), 18, 12, ['dance', 'film', 'hail', 'disco'])
    return this.dancers.length > 3
  }
  step(h: number): boolean {
    this.t += h
    for (const { p, act } of this.dancers) if (p.actor.up) p.feet.wait(act, h)
    const c = this.dancers[0]?.p.actor.at
    if (c && (this.beat -= h) < 0) {
      this.beat = 1.9
      this.stage.site.particles.burst('paper', V.copy(c).setY(3.5), { n: 14, speed: 4, size: 0.1, life: 3, color: [0xe88fb0, 0xf2c23a, 0x5fc0d0, 0x7fb069], spread: 2.4 })
      this.stage.site.sound.play('drums', { at: c })
    }
    return this.t < 24
  }
  end(): void {
    for (const { p } of this.dancers) this.stage.dismiss(p)
    this.dancers = []
  }
}
