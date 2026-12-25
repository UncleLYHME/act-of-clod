import * as THREE from 'three'
import type { Rng } from '../core/math.ts'
import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { WeatherId } from '../rules/conditions.ts'
import type { Site } from './context.ts'
import { KERB } from './ground.ts'

const LEAF = {
  summer: [0x7fa04a, 0xd98a3a, 0x5f8f4f, 0xc9a23c], autumn: [0xd9762a, 0xc9483a, 0xe0a83a, 0xb8602a], blossom: [0xf0b0c8, 0xf5cfd8, 0xe88fb0, 0xf7ead8],
} as const
type Season = keyof typeof LEAF
const SNOW = 0xf6f9fc
/** How far they lean, how quickly, and leaves lost per second across the whole town. */
const WIND: Record<WeatherId, { lean: number; rate: number; leaves: number }> = {
  clear: { lean: 0.022, rate: 1, leaves: 0.3 }, fog: { lean: 0.01, rate: 0.7, leaves: 0.1 }, rain: { lean: 0.045, rate: 1.9, leaves: 0.8 }, snow: { lean: 0.014, rate: 0.8, leaves: 0.5 }, storm: { lean: 0.17, rate: 3.6, leaves: 14 },
}
interface Tree {
  thing: Thing
  size: number
  kind: number
  /** Leans from the root, and the crown a bit more. */
  bend: THREE.Group
  crown: THREE.Group
  leaves: Record<Season, THREE.Object3D>
  caps: THREE.Object3D
  bare: THREE.Object3D
  icing: THREE.Object3D
  season: Season
  /** Colours of what comes off when it is hit. */
  bits: number[]
  /** Share of its leaves still on. */
  full: number
  phase: number
}
const V = new THREE.Vector3()

/** Tells `rest` that something inside it has moved. */
const stir = (t: Tree): void => { if (t.thing.spec.object) t.thing.spec.object.userData.stir++ }

/** Every tree in town: what the season has done to it, and what the wind is doing now. */
export class Trees {
  private readonly all: Tree[] = []
  private readonly site: Site
  private weather: WeatherId = 'clear'
  private season: Season = 'summer'
  private t = 0
  private owed = 0
  private frame = 0

  constructor(site: Site) {
    this.site = site
  }

  plant(x: number, z: number, size = 1): Thing {
    const s = this.site, kind = s.rng.int(0, 3), h = 2.4 * size, bits: number[] = [LEAF.summer[kind] ?? LEAF.summer[0]]
    s.scenery.box(1.5, 0.1, 1.5, x, KERB + 0.03, z, 0x6a5348, LOOK.matte, 0.03)
    const object = new THREE.Group(), bend = new THREE.Group(), crown = new THREE.Group(), key = `${kind}|${size}`
    const foliage = (c: Season): THREE.Object3D => prototype(`tree${c}${key}`, (b) => blobs(b, LEAF[c][kind] ?? LEAF[c][0], size))
    const leaves = { summer: foliage('summer'), autumn: foliage('autumn'), blossom: foliage('blossom') }
    const caps = prototype(`treecaps${size}`, (b) => snowcaps(b, size)), bare = prototype(`treebare${size}`, (b) => branches(b, size, 0x7a5540, 0)), icing = prototype(`treeicing${size}`, (b) => branches(b, size, SNOW, 0.05 * size))
    bend.position.y = -h
    crown.position.y = h
    crown.add(...Object.values(leaves), caps)
    bend.add(prototype(`treetrunk${size}`, (b) => b.pipe([[0, 0, 0], [0.12, h * 0.5, 0.05], [-0.08, h, 0]], 0.17 * size, 0x7a5540, LOOK.wood, 6)), crown, bare, icing)
    bare.position.y = icing.position.y = h
    object.add(bend)
    object.userData.stir = 0
    const tree: Tree = {
      size, kind, bend, crown, leaves, caps, bare, icing, bits, season: 'summer', full: 1, phase: s.rng() * 9,
      thing: s.add({
        name: 'Protected tree', cover: 'street', value: 360, nature: 'bolted', at: [x, h, z], ry: s.rng() * 6, bounce: 0.1, friction: 1, mass: 70 * size, grip: 640 * size,
        shapes: [{ kind: 'post', r: 0.18 * size, h, at: [0, -h / 2, 0] }, { kind: 'post', r: 1.6 * size, h: 1.6 * size, at: [0, 0.62 * size, 0] }, { kind: 'ball', r: 1.05 * size, at: [0, 1.35 * size, 0] }], debris: { bit: 'paper', color: bits, n: 26 }, object,
        onKnock: (t) => { s.sound.play('snap', { at: t.body.translation() }); this.shake(tree, 1) },
      }),
    }
    this.all.push(tree)
    return tree.thing
  }

  /** What time of year it is, going by the weather. Otherwise anybody's guess. */
  cast(r: Rng, weather: WeatherId, wild: boolean): void {
    this.weather = weather
    this.owed = 0
    const season = !wild ? 'summer' : r.pick(weather === 'storm' ? ['autumn', 'autumn', 'summer'] as const : ['summer', 'summer', 'summer', 'autumn', 'autumn', 'blossom'] as const), cold = weather === 'snow'
    this.season = cold ? 'summer' : season
    for (const t of this.all) {
      // one of them always gets it wrong
      t.season = cold ? 'summer' : r.chance(0.12) ? 'autumn' : season
      t.full = cold ? (r.chance(0.65) ? 0 : 1) : season === 'autumn' ? r.range(0.45, 1) : 1
      t.bits.splice(0, t.bits.length, ...(cold ? [SNOW, 0xe4edf5] : [LEAF[t.season][t.kind] ?? LEAF.summer[0]]))
      this.dress(t)
    }
  }
  private dress(t: Tree): void {
    const cold = this.weather === 'snow', leafy = t.full > 0.12
    for (const [k, o] of Object.entries(t.leaves)) o.visible = leafy && k === t.season
    t.caps.visible = cold && leafy
    t.bare.visible = t.full < 0.75
    t.icing.visible = cold && !leafy
    t.crown.scale.setScalar(0.5 + 0.5 * t.full)
    stir(t)
  }

  /** Whatever was in it comes out. */
  private shake(t: Tree, k: number): void {
    const { particles } = this.site, p = t.thing.body.translation(), at = { x: p.x, y: p.y + 0.8 * t.size, z: p.z }
    if (this.weather === 'snow') {
      particles.burst('puff', at, { n: Math.ceil(14 * k), speed: 2.4, size: 0.34, life: 1.3, color: SNOW, spread: 1.2 * t.size, push: { x: 0, y: -3, z: 0 } })
      t.icing.visible = t.caps.visible = false
      stir(t)
    } else if (t.full > 0.12) particles.burst('paper', at, { n: Math.ceil(16 * k), speed: 2.5, size: 0.11, life: 3.5, color: t.bits, spread: 1.3 * t.size })
  }
  /** A bang nearby takes some leaves with it. */
  scare(at: THREE.Vector3, radius: number): void {
    for (const t of this.all) if (t.thing.state === 'home' && t.thing.home.p.distanceTo(at) < radius) {
      this.shake(t, 1)
      if (this.weather === 'snow') continue
      t.full = Math.max(0, t.full - 0.4)
      this.dress(t)
    }
  }

  /** Once a frame, in game time. */
  draw(dt: number): void {
    const w = WIND[this.weather], { rng, particles } = this.site
    this.t += dt * w.rate
    const gust = 0.55 + 0.45 * Math.sin(this.t * 0.37) * Math.sin(this.t * 0.23 + 1)
    const frame = this.frame++
    for (let i = 0; i < this.all.length; i++) {
      const t = this.all[i]
      // across town nobody can tell how often a tree sways
      if (t?.thing.state !== 'home' || ((frame + i) % 4 && t.thing.home.p.distanceToSquared(this.site.eye) > 45 ** 2)) continue
      const a = this.t * 1.3 + t.phase + t.thing.home.p.x * 0.09, lean = w.lean * gust
      // leaning with the wind, and shivering on top of that
      t.bend.rotation.set(Math.sin(a) * lean * 0.7, 0, lean * 0.6 + Math.sin(a * 0.8 + 1) * lean * 0.6)
      t.crown.rotation.set(Math.sin(a * 2.3) * lean * 0.9, Math.sin(a * 0.9) * lean, Math.cos(a * 1.9) * lean * 0.9)
      t.bare.rotation.copy(t.crown.rotation)
      t.icing.rotation.copy(t.crown.rotation)
      stir(t)
    }
    this.owed += dt * w.leaves * (this.weather !== 'storm' && this.season === 'autumn' ? 4 : 1)
    for (let n = 0; this.owed > 1 && n < 4; n++) {
      this.owed--
      const t = this.all[rng.int(0, this.all.length - 1)]
      if (!t || t.thing.state !== 'home') continue
      const { p } = t.thing.home, blow = this.weather === 'storm' ? 9 : 1
      V.set(p.x, p.y + 0.8 * t.size, p.z)
      if (this.weather === 'snow') particles.burst('puff', V, { n: 3, speed: 0.6, size: 0.16, life: 1, color: SNOW, spread: t.size, push: { x: 0, y: -2.4, z: 0 } })
      else if (t.full > 0.12) {
        particles.burst('paper', V, { n: this.weather === 'storm' ? 3 : 1, speed: 1, size: 0.11, life: 4.5, color: t.bits, spread: 1.2 * t.size, push: { x: -blow, y: 0, z: blow * 0.3 } })
        if (this.weather !== 'storm') continue
        // a round is long enough to see them go
        t.full = Math.max(0, t.full - 0.1)
        this.dress(t)
      }
    }
    this.owed = Math.min(this.owed, 4)
  }

  tally(): { bare: number; seasons: Record<string, number>; lean: number } {
    const seasons: Record<string, number> = {}
    for (const t of this.all) seasons[t.season] = (seasons[t.season] ?? 0) + 1
    return { bare: this.all.filter((t) => t.full <= 0.12).length, seasons, lean: Math.max(...this.all.map((t) => Math.abs(t.bend.rotation.z))) }
  }
}

const each = (size: number, put: (x: number, y: number, z: number, r: number, i: number) => void): void => {
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI * 2, k = i === 6 ? 0 : 0.75 * size
    put(Math.sin(a) * k, 0.7 * size + (i === 6 ? 0.7 : ((i * 5) % 9) * 0.05 - 0.2) * size, Math.cos(a) * k, (0.82 + ((i * 37) % 10) * 0.024) * size, i)
  }
}
const blobs = (b: Batch, leaf: number, size: number): void => each(size, (x, y, z, r, i) => {
  b.gem(r, 2, x, y, z, new THREE.Color(leaf).offsetHSL(((i * 7) % 5) * 0.006 - 0.012, 0, ((i * 3) % 7) * 0.01 - 0.03), LOOK.matte, { s: [1, 0.88, 1] })
})
const snowcaps = (b: Batch, size: number): void => each(size, (x, y, z, r) => { b.gem(r * 0.9, 2, x * 1.02, y + r * 0.42, z * 1.02, SNOW, LOOK.matte, { s: [1, 0.6, 1] }) })
/** What is left in winter. `lift` puts the same thing in white along the top. */
function branches(b: Batch, size: number, color: number, lift: number): void {
  const thick = lift ? 0.062 : 0.075
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3, x = Math.sin(a), z = Math.cos(a), up = 1 + ((i * 5) % 4) * 0.16, far = 0.85 + ((i * 3) % 4) * 0.1
    b.pipe([[-0.08 * size, -0.25 * size + lift, 0], [x * 0.4 * size, 0.45 * size + lift, z * 0.4 * size], [x * far * size, up * size + lift, z * far * size]], thick * size, color, lift ? LOOK.matte : LOOK.wood, 5)
    for (const e of [-1, 1]) {
      const c = a + e * 0.7
      b.pipe([[x * 0.5 * size, 0.6 * size + lift, z * 0.5 * size], [x * 0.6 * size + Math.sin(c) * 0.42 * size, (0.95 + e * 0.08) * size + lift, z * 0.6 * size + Math.cos(c) * 0.42 * size]], thick * 0.55 * size, color, lift ? LOOK.matte : LOOK.wood, 4)
    }
  }
}
