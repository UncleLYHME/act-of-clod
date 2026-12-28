import * as THREE from 'three'
import type { Rng } from '../core/math.ts'
import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { WeatherId } from '../rules/conditions.ts'
import type { Site } from './context.ts'
import { branches, trunk } from './branches.ts'
import { canopy, snowcaps } from './canopy.ts'
import { bed, canopyShape, Crop } from './orchard.ts'
import { poplar } from './poplar.ts'
import { KERB, paved } from './ground.ts'

const LEAF = {
  summer: [0x73994a, 0x97aa49, 0x498667, 0x578e46], autumn: [0xd9762a, 0xc9483a, 0xe0a83a, 0xb8602a], blossom: [0xf0b0c8, 0xf5cfd8, 0xe88fb0, 0xf7ead8],
} as const
type Season = keyof typeof LEAF
const SNOW = 0xf6f9fc
/** How far they lean, how quickly, and how often each tree sheds leaves per second. */
const WIND: Record<WeatherId, { lean: number; rate: number; leaves: number }> = {
  clear: { lean: .022, rate: 1, leaves: .00375 },
  fog: { lean: .01, rate: .7, leaves: .00125 },
  rain: { lean: .045, rate: 1.9, leaves: .01 },
  snow: { lean: .014, rate: .8, leaves: .00625 },
  storm: { lean: .17, rate: 3.6, leaves: .175 },
}
interface Tree {
  thing: Thing
  crop?: Crop
  tall: boolean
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
  jolt: number
  direction: number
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

  /** Leave the mulched circle around each trunk clear when sowing. */
  roots(): readonly THREE.Vector3[] {
    return this.all.map(tree => tree.thing.home.p)
  }

  plant(x: number, z: number, size = 1): Thing {
    return this.grow(x, z, size, this.site.rng, 'street')
  }

  park(x: number, z: number, rng: Rng, variety: 'poplar' | 'shade', size = 1): Thing {
    return this.grow(x, z, size, rng, variety)
  }

  private grow(x: number, z: number, size: number, rng: Rng, variety: 'street' | 'poplar' | 'shade'): Thing {
    const tall = variety === 'poplar'
    const s = this.site, kind = rng.int(0, 3), h = 2.85 * size, bits: number[] = [LEAF.summer[kind] ?? LEAF.summer[0]]
    if (!paved(x, z)) bed(s, x, z, size)
    else {
      s.scenery.box(1.5, 0.09, 1.5, x, KERB + 0.03, z, 0x594436, LOOK.matte, 0.03)
      // Cast iron grate with a round cut-out at the roots.
      s.scenery.ring(0.38, 0.025, x, KERB + 0.091, z, 0x454145, LOOK.metal, { rx: Math.PI / 2 }, 17)
      for (const e of [-1, 1]) {
        s.scenery.box(1.5, 0.05, 0.058, x, KERB + 0.096, z + e * 0.72, 0x48494a, LOOK.metal, 0)
        for (let i = -6; i <= 6; i++) {
          const off = i * 0.112, start = Math.sqrt(Math.max(0, 0.38 ** 2 - off ** 2))
          s.scenery.box(0.074, 0.043, 0.705 - start, x + off, KERB + 0.086, z + e * (start + 0.705) / 2, 0x48494a, LOOK.metal, 0)
        }
      }
    }
    const object = new THREE.Group(), bend = new THREE.Group(), crown = new THREE.Group(), key = `${kind}|${size}`
    const column = tall ? poplar(kind, SNOW) : undefined
    const foliage = (c: Season): THREE.Object3D => {
      const tone = LEAF[c][kind] ?? LEAF[c][0]
      return column ? column.crown(tone) : canopy(tone, size, kind)
    }
    const leaves = { summer: foliage('summer'), autumn: foliage('autumn'), blossom: foliage('blossom') }
    const caps = column?.caps ?? prototype(`treecaps${key}`, (b) => snowcaps(b, size, SNOW, kind))
    const bare = column?.wood() ?? prototype(`treebare${key}`, (b) => branches(b, size, kind))
    const icing = column?.wood(SNOW) ?? prototype(`treeicing${key}`, (b) => branches(b, size, kind, SNOW))
    bend.position.y = -h
    crown.position.y = h
    crown.add(...Object.values(leaves), caps)
    bend.add(prototype(`treetrunk${size}`, (b) => trunk(b, size)), crown, bare, icing)
    bare.position.y = icing.position.y = h
    object.add(bend)
    object.userData.stir = 0
    const crop = variety === 'street' && Math.abs(x) > 37 && z < -44 && z > -107 ? new Crop(s, crown, size, kind) : undefined
    const tree: Tree = {
      crop, tall,
      jolt: 0, direction: 0, size, kind, bend, crown, leaves, caps, bare, icing, bits, season: 'summer', full: 1, phase: rng() * 9,
      thing: s.add({
        name: 'Protected tree', cover: 'street', value: 360, nature: 'bolted', at: [x, h, z], ry: rng() * 6, bounce: 0.1, friction: 1, mass: 70 * size, grip: 640 * size,
        shapes: [{ kind: 'post', r: 0.18 * size, h, at: [0, -h / 2, 0] }, column?.shape ?? canopyShape(size, kind)], debris: { bit: 'leaf', color: bits, n: 26 }, object,
        onSmack: (t, { v, at }) => {
          if (t.state !== 'home') return
          tree.jolt = 1
          if (crop) {
            crop.drop(t)
            s.events.mark('orchard')
          }
          tree.direction = Math.atan2(v.x, v.z) - (t.spec.ry ?? 0)
          s.sound.play('creak', { at, k: .39 })
          if (this.weather !== 'snow' || tree.caps.visible || tree.icing.visible) this.shake(tree, .52)
        },
        onReset: () => { crop?.reset(); stir(tree) },
        onKnock: (t) => { crop?.drop(t, true); s.sound.play('snap', { at: t.body.translation() }); this.shake(tree, 1) },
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
      t.jolt = 0
      t.season = cold ? 'summer' : r.chance(0.12) ? 'autumn' : season
      t.full = cold ? (r.chance(0.65) ? 0 : 1) : season === 'autumn' ? r.range(0.45, 1) : 1
      t.bits.splice(0, t.bits.length, ...(cold ? [SNOW, 0xe4edf5] : [LEAF[t.season][t.kind] ?? LEAF.summer[0]]))
      // Only the initial canopy determines this season's harvest. A
      // blast strips foliage before its impact reaches the trunk.
      t.crop?.show(!cold && t.season !== 'blossom' && t.full > .76)
      this.dress(t)
    }
  }
  private dress(t: Tree): void {
    const cold = this.weather === 'snow', leafy = t.full > 0.12
    // Scale only the foliage. Stems stay attached to the same branches
    // and outside the collision hull even on a defoliated tree.
    const size = .5 + .5 * t.full
    for (const [k, o] of Object.entries(t.leaves)) {
      o.visible = leafy && k === t.season
      o.scale.set(size, t.tall ? 1 : size, size)
    }
    t.caps.visible = cold && leafy
    t.bare.visible = true
    t.icing.visible = cold && !leafy
    t.caps.scale.set(size, t.tall ? 1 : size, size)
    stir(t)
  }

  /** Whatever was in it comes out. */
  private shake(t: Tree, k: number): void {
    const { particles } = this.site, p = t.thing.body.translation(), at = { x: p.x, y: p.y + 0.8 * t.size, z: p.z }
    if (this.weather === 'snow') {
      particles.burst('puff', at, { n: Math.ceil(14 * k), speed: 2.4, size: 0.34, life: 1.3, color: SNOW, spread: 1.2 * t.size, push: { x: 0, y: -3, z: 0 } })
      t.icing.visible = t.caps.visible = false
      stir(t)
    } else if (t.full > 0.12) particles.burst('leaf', at, { n: Math.ceil(16 * k), speed: 2.5, size: 0.11, life: 3.5, color: t.bits, spread: 1.3 * t.size })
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
      if (t.jolt > 0) {
        t.jolt = Math.max(0, t.jolt - dt)
        const flick = Math.sin((1 - t.jolt) * 24) * t.jolt ** 3 / t.size
        t.bend.rotation.x += Math.cos(t.direction) * flick * .046
        t.bend.rotation.z -= Math.sin(t.direction) * flick * .046
        t.crown.rotation.y += flick * .088
      }
      t.bare.rotation.copy(t.crown.rotation)
      t.icing.rotation.copy(t.crown.rotation)
      stir(t)
    }
    // Keep the gust rate per tree as the park grows. One global
    // allowance would leave more trees untouched with each new avenue.
    this.owed += dt * w.leaves * this.all.length * (this.weather !== 'storm' && this.season === 'autumn' ? 4 : 1)
    for (let n = 0; this.owed > 1 && n < 4; n++) {
      this.owed--
      const t = this.all[rng.int(0, this.all.length - 1)]
      if (!t || t.thing.state !== 'home') continue
      const { p } = t.thing.home, blow = this.weather === 'storm' ? 9 : 1
      V.set(p.x, p.y + 0.8 * t.size, p.z)
      if (this.weather === 'snow') particles.burst('puff', V, { n: 3, speed: 0.6, size: 0.16, life: 1, color: SNOW, spread: t.size, push: { x: 0, y: -2.4, z: 0 } })
      else if (t.full > 0.12) {
        particles.burst('leaf', V, { n: this.weather === 'storm' ? 3 : 1, speed: 1, size: 0.11, life: 4.5, color: t.bits, spread: 1.2 * t.size, push: { x: -blow, y: 0, z: blow * 0.3 } })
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
