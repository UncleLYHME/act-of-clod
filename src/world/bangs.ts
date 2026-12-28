import * as THREE from 'three'
import { prototype } from '../gfx/batch.ts'
import { sign } from '../gfx/signs.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing, ThingSpec } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { groundAt } from '../life/pavement.ts'
import { KERB } from './ground.ts'

type Point = readonly [number, number]

/** Where it is by now. */
export const where = (t: Thing): THREE.Vector3 => new THREE.Vector3().copy(t.body.translation() as THREE.Vector3)

/** Wooden crate of something the council has asked about twice. */
export function crate(s: Site, at: readonly [number, number, number], power: number, then?: () => void): Thing {
  const g = new THREE.Group()
  g.add(prototype('tnt', (b) => {
    b.box(1, 0.9, 1, 0, 0, 0, 0xb87a44, LOOK.wood, 0.03)
    for (const e of [-1, 1]) for (const y of [-0.38, 0.38]) b.box(1.06, 0.13, 0.06, 0, y, e * 0.5, 0x8a5227, LOOK.wood, 0.01).box(0.06, 0.13, 1.06, e * 0.5, y, 0, 0x8a5227, LOOK.wood, 0.01)
    for (let i = 0; i < 5; i++) b.cyl(0.08, 0.08, 0.36, -0.3 + (i % 3) * 0.3, 0.52, i > 2 ? 0.18 : -0.18, 0xcf3a2f, LOOK.paint, 10)
  }))
  for (const [ry, x, z] of [[0, 0, 0.515], [Math.PI, 0, -0.515], [Math.PI / 2, 0.515, 0], [-Math.PI / 2, -0.515, 0]] as const) {
    const m = sign(['NOT', 'TNT'], 0.72, 0.56, { bg: '#f2c23a', ink: '#cf2f26' })
    m.position.set(x, 0, z)
    m.rotation.y = ry
    g.add(m)
  }
  return s.add({
    name: 'Crate marked "not TNT"', cover: 'hazard', value: 900, nature: 'loose', at, mass: 26, friction: 0.8, bounce: 0.1, touchy: 6, shapes: [{ kind: 'box', half: [0.5, 0.45, 0.5] }], object: g, debris: { bit: 'crumb', color: [0xb87a44, 0xcf3a2f], n: 20 },
    onKnock: (t) => {
      s.events.explode(where(t), power)
      t.remove()
      then?.()
    },
  })
}

export function barrel(s: Site, [x, z]: Point, y = KERB): Thing {
  return s.add({
    name: 'Oil drum', cover: 'hazard', value: 420, nature: 'loose', at: [x, y + 0.5, z], mass: 24, friction: 0.5, bounce: 0.2, touchy: 6, shapes: [{ kind: 'post', r: 0.36, h: 1 }], debris: { bit: 'puff', color: [0x3a3440, 0xe8792a], n: 12 },
    onKnock: (t) => {
      s.events.explode(where(t), 0.55)
      t.remove()
    },
    object: prototype('drum', (b) => {
      b.cyl(0.36, 0.36, 1, 0, 0, 0, 0xcf3a2f, LOOK.paint, 20)
      for (const h of [-0.48, -0.16, 0.16, 0.48]) b.ring(0.36, 0.025, 0, h, 0, 0x9f2a24, LOOK.paint, { rx: Math.PI / 2 })
      b.put(new THREE.ConeGeometry(0.2, 0.32, 3), 0xf2c23a, LOOK.paint, 0, 0, 0.34, { s: [1, 1, 0.12] })
    }),
  })
}

/** Cars put up with one good knock. Not two. */
export function combustible(s: Site, spec: ThingSpec, provoked: (t: Thing) => void,
  landing?: (car: Thing, floor: Thing, speed: number) => boolean): ThingSpec {
  let strain = 0, lit = false, seen = false, spent = false
  return {
    ...spec,
    burning: () => lit && !spent,
    onSmack: (t, { at }) => {
      if (!lit && t.spec.axles?.warn()) s.sound.play('alarm', { at })
    },
    onStrike: (t, hit) => {
      if (!hit.by && hit.speed > 4.5 && !seen) {
        seen = true
        provoked(t)
      }
      if (hit.by && (hit.by.spec.cushion || landing?.(t, hit.by, hit.speed))) return 0
      // a cone is not a lorry
      strain += (Math.max(0, hit.speed - 7) / 13) * (hit.by ? Math.min(1, hit.by.mass / 120) : 1)
      if (strain < 1 || lit) return 0
      lit = true
      for (let i = 0; i < 6; i++) s.later(0.12 + i * 0.13, () => {
        const p = where(t).setY(where(t).y + 0.6)
        s.particles.burst('star', p, { n: 5, speed: 3, size: 0.14, life: 0.5, color: [0xf2a03a, 0xe8602a] })
        s.particles.burst('puff', p, { n: 2, speed: 2, size: 0.35, life: 1, color: 0x4a4450 })
      })
      s.later(0.9, () => {
        spent = true
        const p = where(t)
        t.loosen()
        t.body.setLinvel({ x: (s.rng() - 0.5) * 6, y: 9.5, z: (s.rng() - 0.5) * 6 }, true)
        t.body.setAngvel({ x: (s.rng() - 0.5) * 7, y: s.rng() * 3, z: 4 }, true)
        s.cabins.wreck(t)
        s.events.explode(p.setY(Math.max(0.2, p.y - 0.8)), 0.55)
      })
      return 0
    },
    onReset: (t) => {
      strain = 0
      lit = seen = spent = false
      spec.onReset?.(t)
    },
  }
}

interface Cord {
  path: THREE.Vector3[]
  length: number
  end: () => void
  /** Metres burnt, or null when it is not lit. */
  s: number | null
  spent: boolean
  /** Where the speech bubble is: it rides along with the spark. */
  label: THREE.Vector3
}

/** Metres of cable a second. Slow enough to watch, and to regret. */
const BURN = 15

/** Red cables across the map. Light one end and something happens at the other. */
export class Fuses {
  private readonly site: Site
  private readonly cords: Cord[] = []
  private rest = 0

  constructor(site: Site) {
    this.site = site
  }

  /** Lay a cable to somewhere with a name. Returns the match. */
  lay(points: readonly Point[], to: string, end: () => void): () => void {
    const lie = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, groundAt(x, z) + 0.05, z), path: THREE.Vector3[] = []
    points.forEach(([x, z], i) => {
      const b = lie(x, z), a = path.at(-1)
      if (a) {
        const n = Math.ceil(Math.hypot(x - a.x, z - a.z) / 0.1), on = [a]
        for (let k = 1; k < n; k++) {
          const p = lie(a.x + ((x - a.x) * k) / n, a.z + ((z - a.z) * k) / n), was = on.at(-1) ?? a
          // down the kerb, over the road, and up the other side
          if (p.y !== was.y) on.push(lie(a.x + ((x - a.x) * (k - 1)) / n, a.z + ((z - a.z) * (k - 1)) / n), p)
        }
        on.push(b)
        for (let k = 1; k < on.length; k++) {
          const p = on[k - 1], q = on[k]
          if (!p || !q || p.distanceTo(q) < 0.01) continue
          const slack = Math.min(0.25, p.distanceTo(q) * 0.05) * (i % 2 ? 1 : -1)
          this.site.scenery.pipe([[p.x, p.y, p.z], [(p.x + q.x) / 2 + slack, (p.y + q.y) / 2, (p.z + q.z) / 2], [q.x, q.y, q.z]], 0.05, 0xd9271e, LOOK.gloss, 10)
          path.push(q)
        }
      } else path.push(b)
    })
    const cord: Cord = { path, length: path.reduce((n, p, i) => n + (i ? p.distanceTo(path[i - 1] ?? p) : 0), 0), end, s: null, spent: false, label: new THREE.Vector3() }
    this.cords.push(cord)
    return () => {
      if (cord.spent) return
      cord.spent = true
      cord.s = 0
      const run = this.site.events.attribute()
      cord.end = run ? () => run(end) : end
      this.site.sound.play('fizz', { at: this.spark(cord) })
      this.site.events.shout(`That lit a fuse. It goes to ${to}.`, cord.label.copy(this.spark(cord)).setY(2.2))
      this.site.events.watch(() => this.spark(cord), cord.length / BURN + 1.2)
    }
  }
  get burning(): boolean {
    return this.cords.some((c) => c.s !== null)
  }

  private spark(c: Cord): THREE.Vector3 {
    let left = c.s ?? c.length
    for (let i = 1; i < c.path.length; i++) {
      const a = c.path[i - 1], b = c.path[i]
      if (!a || !b) break
      const d = a.distanceTo(b)
      if (left <= d) return a.clone().lerp(b, left / d)
      left -= d
    }
    return (c.path.at(-1) ?? new THREE.Vector3()).clone()
  }

  step(h: number): void {
    this.rest -= h
    for (const c of this.cords) {
      if (c.s === null) continue
      c.s += BURN * h
      c.label.copy(this.spark(c)).setY(2.2)
      if (this.rest <= 0) {
        const p = this.spark(c)
        this.site.particles.burst('star', p, { n: 5, speed: 4, size: 0.11, life: 0.45, color: [0xffe9b0, 0xf2a03a] })
        this.site.particles.burst('puff', p, { n: 1, speed: 0.6, size: 0.18, life: 0.8, color: 0xf5e6cf })
      }
      if (c.s >= c.length) {
        c.s = null
        c.end()
      }
    }
    if (this.rest <= 0) this.rest = 0.04
  }
  reset(): void {
    for (const c of this.cords) {
      c.s = null
      c.spent = false
    }
    this.rest = 0
  }
}

/** One valve, six manhole covers, a whole avenue. */
export function gasMain(s: Site, valve: Point, covers: readonly Point[]): void {
  const lids = covers.map(([x, z]) => s.add({
    name: 'Manhole cover', cover: 'street', value: 260, nature: 'loose', at: [x, 0.05, z], mass: 20, friction: 0.7, shapes: [{ kind: 'post', r: 0.5, h: 0.08 }],
    object: prototype('manhole', (b) => {
      b.cyl(0.5, 0.5, 0.08, 0, 0, 0, 0x4d4a55, LOOK.metal, 20)
      for (let i = 0; i < 4; i++) b.box(0.7, 0.02, 0.06, 0, 0.045, -0.24 + i * 0.16, 0x6d6a75, LOOK.metal, 0)
    }),
  }))
  s.add({
    name: 'Gas valve, leave alone', cover: 'hazard', value: 700, nature: 'bolted', at: [valve[0], KERB + 0.55, valve[1]], mass: 30, grip: 26, touchy: 6, shapes: [{ kind: 'post', r: 0.24, h: 1.1 }], debris: { bit: 'puff', color: [0xe8e0d0], n: 14 },
    object: prototype('valve', (b) => {
      b.cyl(0.16, 0.2, 1, 0, -0.05, 0, 0xf2c23a, LOOK.paint, 14)
      b.ring(0.24, 0.045, 0, 0.5, 0, 0xcf3a2f, LOOK.gloss, { rx: Math.PI / 2 })
      for (let i = 0; i < 2; i++) b.box(0.46, 0.05, 0.05, 0, 0.5, 0, 0xcf3a2f, LOOK.gloss, 0, { ry: (i * Math.PI) / 2 })
      b.pipe([[-0.6, -0.4, 0], [-0.2, -0.4, 0], [0.2, -0.4, 0], [0.6, -0.4, 0]], 0.09, 0xf2c23a, LOOK.paint, 4)
    }),
    onKnock: () => {
      s.sound.play('fizz', { at: { x: valve[0], y: 1.4, z: valve[1] } })
      s.events.secret('gasmain', new THREE.Vector3(valve[0], 1.4, valve[1]), new THREE.Vector3())
      let at = 0
      s.events.watch(() => new THREE.Vector3(lids[Math.min(at, lids.length - 1)]?.home.p.x ?? 0, 1.5, lids[Math.min(at, lids.length - 1)]?.home.p.z ?? 0), 1 + lids.length * 0.5)
      lids.forEach((lid, i) => s.later(0.8 + i * 0.5, () => {
        at = i
        const p = lid.home.p
        s.events.explode(new THREE.Vector3(p.x, 0.1, p.z), 0.55)
        s.particles.burst('star', p, { n: 26, speed: 13, size: 0.2, life: 0.9, color: [0xf2a03a, 0x5fa0e0, 0xe8602a], push: { x: 0, y: 14, z: 0 } })
        lid.body.setLinvel({ x: 0, y: 19, z: 0 }, true)
        lid.body.setAngvel({ x: 9, y: 0, z: 5 }, true)
      }))
    },
  })
}
