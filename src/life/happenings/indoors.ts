import * as THREE from 'three'
import type { Rng } from '../../core/math.ts'
import { prototype, type Batch } from '../../gfx/batch.ts'
import type { Mood } from '../../gfx/lights.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Happening, Home, Stage } from './stage.ts'

const V = new THREE.Vector3()

/** Somewhere upstairs at the front that can be seen from the sling, with somebody in. */
const upstairs = (stage: Stage, r: Rng): Home | undefined => {
  const all = stage.homes.filter(({ suite: s, building: b }) => s.front && !s.shop && !s.lost && !s.visited && !s.room.secret && !stage.taken.has(s) && s.at.y > 4 && s.at.y < 17 && s.people.length > 0 && Math.abs(b.spec.x) <= 36 && b.spec.z < 45 && b.standing)
  return all[r.int(0, all.length - 1)]
}
/** Open the window. The quick way. */
const smash = (stage: Stage, { building, cell }: Home): void => {
  // a corner room has another one round the side, but that is not where they are standing
  const pane = building.shell.panes.find((p) => p.cell === cell)?.thing
  if (!pane || pane.state === 'gone') return
  const at = pane.home.p, { site } = stage
  site.particles.burst('shard', at, { n: 22, speed: 4, size: 0.17, life: 1.5, color: [0xbfe3ea, 0x8fc6d8, 0xf5fbfa], spread: 1 })
  site.sound.play('glass', { at })
  pane.remove()
}

/** Somebody put the toast on and then went to look something up. */
export class HouseFire implements Happening {
  readonly id = 'fire'
  readonly news = ['Kitchen fire. Resident waving, not cooking', 'Smoke seen upstairs. Toast suspected', 'Flat on fire. Any passing heroes?'] as const
  private readonly stage: Stage
  private home: Home | null = null
  private t = 0
  private smoke = 0
  private cry = 0
  private saved = false
  constructor(stage: Stage) { this.stage = stage }
  begin(r: Rng): boolean {
    const home = upstairs(this.stage, r)
    if (!home) return false
    this.home = home
    this.t = this.smoke = 0
    this.cry = 0.4
    this.saved = false
    this.stage.taken.add(home.suite)
    this.stage.residents.toWindow(home.suite, 'hail')
    this.stage.lights.set(home.suite, 'fire')
    smash(this.stage, home)
    const out = home.suite.spot(0, -3)
    this.stage.streets.gather(() => home.suite.at, 24, 9, ['gawp', 'point', 'film', 'hail'])
    this.stage.site.sound.play('fizz', { at: out })
    return true
  }
  step(h: number): boolean {
    const { home, stage } = this, { site, rng } = stage
    if (!home) return false
    const { suite } = home
    this.t += h
    if (suite.lost) return false
    const you = site.events.claimant()
    if (!this.saved && (suite.visited || (you && you.distanceTo(suite.at) < 2.6))) {
      this.saved = true
      this.t = Math.max(this.t, 26)
      site.events.reward('Rescued somebody. More or less', 3000)
      site.events.mark('rescue')
      site.events.news(rng.pick(['Hero arrives by air. Through the wall', 'Resident rescued, would like a new window']))
      site.particles.burst('puff', suite.at, { n: 24, speed: 5, size: 0.7, life: 1.6, color: 0xf2f2f2, spread: 1.5 })
      stage.lights.set(suite, 'lamp')
    }
    if (this.saved) return this.t < 28
    if ((this.smoke -= h) < 0) {
      this.smoke = 0.13
      V.copy(suite.spot(rng.range(-0.8, 0.8), 0.1)).setY(suite.at.y + 0.9)
      const n = suite.spot(0, -1).sub(suite.spot(0, 0))
      site.particles.burst('puff', V, { n: 1, speed: 0.7, size: 0.5, life: 2.6, color: [0x3a3440, 0x5a5460, 0x2b2630], push: { x: n.x * 0.8, y: 2.6, z: n.z * 0.8 } })
      if (rng.chance(0.6)) site.particles.burst('star', V.setY(suite.at.y - 0.2), { n: 2, speed: 1.6, size: 0.2, life: 0.6, color: [0xf2a03a, 0xe8602a, 0xffe08a], push: { x: n.x, y: 2.4, z: n.z } })
    }
    if ((this.cry -= h) < 0) {
      this.cry = 5 + rng() * 3
      stage.say(rng.pick(['HELP!', 'The toast is on fire!', 'I can smell burning! It is me!', 'Somebody throw something! Or someone!']), suite.spot(0, 0.4), 1.4)
    }
    return this.t < 34
  }
  end(): void {
    if (this.home) {
      this.stage.taken.delete(this.home.suite)
      if (!this.saved) this.stage.lights.set(this.home.suite, 'off')
      this.stage.residents.asYouWere(this.home.suite)
    }
    this.home = null
  }
}

const JUNK: readonly [string, number, readonly [number, number, number], (b: Batch) => void][] = [
  ['Suitcase, packed in anger', 240, [0.36, 0.26, 0.12], (b) => b.box(0.72, 0.5, 0.24, 0, 0, 0, 0xb8713a, LOOK.matte, 0.05).box(0.74, 0.06, 0.26, 0, 0.1, 0, 0x5a3420, LOOK.matte, 0.01).pipe([[-0.12, 0.26, 0], [0, 0.34, 0], [0.12, 0.26, 0]], 0.025, 0x5a3420, LOOK.matte, 6)],
  ['Somebody\'s telly', 480, [0.42, 0.3, 0.1], (b) => b.box(0.84, 0.54, 0.1, 0, 0, 0, 0x2b2c38, LOOK.gloss, 0.03).box(0.74, 0.44, 0.02, 0, 0, 0.055, 0x7fc0d8, LOOK.glow, 0)],
  ['The good toaster', 90, [0.2, 0.14, 0.13], (b) => b.box(0.4, 0.28, 0.24, 0, 0, 0, 0xc9ccd0, LOOK.metal, 0.06).box(0.24, 0.14, 0.03, 0, 0.16, 0.05, 0xc98a4a, LOOK.matte, 0.01)],
  ['Trombone', 320, [0.5, 0.14, 0.12], (b) => b.pipe([[-0.5, 0, 0], [0.3, 0, 0], [0.4, 0.1, 0], [0.3, 0.2, 0], [-0.3, 0.2, 0]], 0.03, 0xe8b23c, LOOK.metal, 14).spin([[0.03, 0], [0.05, 0.12], [0.16, 0.24]], -0.3, 0.2, 0, 0xe8b23c, LOOK.metal, 12, { rz: Math.PI / 2 })],
  ['Houseplant, innocent', 60, [0.16, 0.3, 0.16], (b) => { b.cyl(0.15, 0.11, 0.24, 0, -0.18, 0, 0xc9683f, LOOK.matte, 12); for (let i = 0; i < 5; i++) b.ball(0.13, Math.sin(i * 1.3) * 0.1, 0.05 + (i % 3) * 0.1, Math.cos(i * 1.3) * 0.1, 0x4f8a45, LOOK.matte) }],
  ['Lava lamp', 70, [0.1, 0.26, 0.1], (b) => b.cyl(0.05, 0.1, 0.3, 0, 0.02, 0, 0xe84f9a, LOOK.glow, 10).cyl(0.1, 0.07, 0.14, 0, -0.18, 0, 0xb9bcc0, LOOK.metal, 10)],
  ['One left shoe', 45, [0.09, 0.09, 0.18], (b) => b.box(0.16, 0.08, 0.34, 0, -0.05, 0, 0x7a3a2a, LOOK.gloss, 0.03).box(0.15, 0.12, 0.17, 0, 0.03, -0.08, 0x7a3a2a, LOOK.gloss, 0.03)],
  ['Bowling ball', 110, [0.15, 0.15, 0.15], (b) => b.ball(0.16, 0, 0, 0, 0x2f3f8a, LOOK.gloss)],
]

/** They are splitting up, and so is the furniture. */
export class Quarrel implements Happening {
  readonly id = 'quarrel'
  readonly news = ['Domestic dispute. Watch your head', 'Couple dividing belongings out of the window', 'Falling trombones expected until evening'] as const
  private readonly stage: Stage
  private readonly junk: Thing[]
  private home: Home | null = null
  private mood: Mood = 'on'
  private next = 0
  private i = 0
  private t = 0
  constructor(stage: Stage) {
    this.stage = stage
    this.junk = JUNK.map(([name, value, half, build], i) => stage.site.add({
      name, value, cover: 'contents', nature: 'loose', offstage: true, at: [i, 3, -100], mass: 7, friction: 0.6, bounce: 0.35, shapes: [{ kind: 'box', half }], object: prototype(`junk${i}`, build), debris: { bit: 'crumb', color: [0xb8713a, 0xf0e2c0], n: 8 },
      onKnock: (t) => stage.site.sound.play('thud', { k: 0.4, at: t.body.translation() }),
    }))
  }
  begin(r: Rng): boolean {
    if (this.junk.some((t) => t.state !== 'gone')) return false
    const home = upstairs(this.stage, r)
    if (!home) return false
    this.home = home
    this.next = 1
    this.i = this.t = 0
    smash(this.stage, home)
    this.stage.taken.add(home.suite)
    this.stage.residents.toWindow(home.suite, 'throw')
    this.mood = this.stage.lights.mood(home.suite)
    this.stage.lights.set(home.suite, 'on')
    this.stage.say(r.pick(['And another thing!', 'You NEVER listen!', 'It is over, Trevor!']), home.suite.spot(0, 0.4))
    return true
  }
  step(h: number): boolean {
    const { home, stage } = this, { site, rng } = stage
    if (!home || home.suite.lost) return false
    this.t += h
    if ((this.next -= h) < 0 && this.i < this.junk.length) {
      this.next = 1.1 + rng() * 1.2
      const thing = this.junk[this.i++], from = home.suite.spot(rng.range(-0.5, 0.5), -0.6), out = home.suite.spot(0, -1).sub(home.suite.spot(0, 0)), v = rng.range(2.5, 6)
      if (thing) {
        thing.appear(from.setY(from.y + 0.6))
        thing.body.setLinvel({ x: out.x * v, y: 2.5 + rng() * 2, z: out.z * v }, true)
        thing.body.setAngvel({ x: rng.range(-6, 6), y: rng.range(-6, 6), z: rng.range(-6, 6) }, true)
        site.sound.play('flop', { at: from })
        if (rng.chance(0.55)) stage.say(rng.pick(['Take your trombone!', 'This was a GIFT!', 'I never liked it anyway!', 'And your mother\'s!', 'That was mine!', 'Not the toaster!']), home.suite.spot(0, 0.4))
      }
    }
    // it lands on somebody eventually
    for (const t of this.junk) if (t.state !== 'gone' && t.moving) {
      const p = t.body.translation(), v = t.body.linvel()
      if (v.y < -4 && p.y < 2) for (const a of stage.near(p.x, p.z, 0.7)) stage.bowl(a, { x: v.x * 0.5, z: v.z * 0.5 }, 3)
    }
    return this.t < 20
  }
  end(): void {
    if (this.home) {
      this.stage.taken.delete(this.home.suite)
      this.stage.lights.set(this.home.suite, this.mood)
      this.stage.residents.asYouWere(this.home.suite)
    }
    this.home = null
  }
}

/** Somebody at the power station put the kettle on. */
export class PowerCut implements Happening {
  readonly id = 'powercut'
  readonly news = ['Power cut. Nobody panic. Panic', 'Somebody has unplugged the town', 'Lights out. Engineer is looking for a torch'] as const
  private readonly stage: Stage
  private t = 0
  private long = 0
  constructor(stage: Stage) { this.stage = stage }
  begin(r: Rng): boolean {
    this.t = 0
    this.long = r.range(6, 11)
    this.stage.lights.outage(this.long)
    this.stage.site.sound.play('fizz')
    return true
  }
  step(h: number): boolean {
    this.t += h
    if (this.t < this.long) return true
    this.stage.site.events.news('Power is back. It was the kettle')
    return false
  }
  end(): void {
    this.stage.lights.outage(0)
  }
}
