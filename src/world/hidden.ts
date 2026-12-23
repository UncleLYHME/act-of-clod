import * as THREE from 'three'
import { prototype } from '../gfx/batch.ts'
import { sign } from '../gfx/signs.ts'
import { LOOK } from '../gfx/surface.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { GNOMES } from '../rules/secrets.ts'
import type { Site } from './context.ts'
import { KERB } from './ground.ts'

/** Rough spots; each gnome is dropped on to whatever is underneath. */
const GNOME_SPOTS: readonly (readonly [number, number, number])[] = [
  [7.2, 20, 50], [16, 18, -23], [51.4, 9, -24], [-5.2, 6, -83.2], [34, 27, -20], [-34, 24, -20], [-16, 26, -30], [-17, 14, 59], [18, 14, 60], [-34, 15, 4],
]

export function gnomes(s: Site): void {
  // the ray needs the world to have been stepped once
  s.physics.world.step()
  for (let i = 0; i < GNOMES; i++) {
    const [x, y, z] = GNOME_SPOTS[i] ?? [0, 5, 0]
    const hit = s.physics.world.castRay(new RAPIER.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), 40, true, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS)
    const floor = y - (hit?.timeOfImpact ?? y)
    s.add({
      name: 'Missing gnome', cover: 'street', value: 900, nature: 'loose', at: [x, floor + 0.46, z], ry: Math.atan2(-x, 50 - z), mass: 6, bounce: 0.6, shapes: [{ kind: 'post', r: 0.22, h: 0.9 }], debris: { bit: 'star', color: [0xcf3a2f, 0xf2c23a], n: 24 },
      onKnock: (t) => s.events.secret(`gnome${i}`, new THREE.Vector3().copy(t.body.translation() as THREE.Vector3), new THREE.Vector3()),
      object: prototype('gnome', (b) => {
        b.spin([[0, -0.45], [0.2, -0.43], [0.22, -0.25], [0.16, 0], [0.1, 0.06]], 0, 0, 0, 0x3f7f9f, LOOK.gloss, 16)
        b.ball(0.13, 0, 0.1, 0.01, 0xf0c0a0, LOOK.gloss).ball(0.04, 0, 0.09, 0.14, 0xe89080, LOOK.gloss)
        b.spin([[0, -0.2], [0.09, -0.1], [0.12, 0.04], [0.06, 0.08]], 0, 0.02, 0.08, 0xf5f2ea, LOOK.matte, 12)
        b.spin([[0.16, 0], [0.13, 0.05], [0.05, 0.28], [0, 0.34]], 0, 0.15, -0.01, 0xcf3a2f, LOOK.gloss, 14)
        for (const e of [-1, 1]) b.ball(0.018, e * 0.05, 0.13, 0.12, 0x1d1b2b, LOOK.gloss).ball(0.09, e * 0.1, -0.42, 0.08, 0x3a2a26, LOOK.gloss, { s: [0.9, 0.5, 1.4] })
      }),
    })
  }
}

/** Telephone boxes. In at one, out at another, at some speed. */
export function phones(s: Site, spots: readonly (readonly [number, number, number])[]): void {
  const boxes: Thing[] = spots.map(([x, z, ry], i) => {
    const g = new THREE.Group()
    g.add(prototype('phone', (b) => {
      for (const px of [-0.46, 0.46]) for (const pz of [-0.46, 0.46]) b.box(0.12, 2.4, 0.12, px, 0, pz, 0xcf2f26, LOOK.gloss, 0.02)
      b.box(1.08, 0.36, 1.08, 0, 1.25, 0, 0xcf2f26, LOOK.gloss, 0.06).box(1.08, 0.2, 1.08, 0, -1.15, 0, 0xcf2f26, LOOK.gloss, 0.03)
      b.box(0.9, 2, 0.05, 0, 0.05, -0.46, 0xcf2f26, LOOK.gloss, 0)
      for (const e of [-1, 1]) for (let k = 0; k < 4; k++) b.box(0.03, 0.05, 0.86, e * 0.47, -0.8 + k * 0.5, 0, 0xcf2f26, LOOK.gloss, 0)
      b.box(0.4, 0.55, 0.16, 0, 0.2, -0.36, 0x22283a, LOOK.gloss, 0.03).box(0.1, 0.34, 0.1, -0.13, 0.22, -0.26, 0x33384a, LOOK.gloss, 0.03)
    }))
    for (const [r, px, pz] of [[0, 0, 0.55], [Math.PI, 0, -0.55], [Math.PI / 2, 0.55, 0], [-Math.PI / 2, -0.55, 0]] as const) {
      const m = sign(['TELEPHONE'], 0.86, 0.2, { bg: '#fbf0d0', ink: '#22283a' })
      m.position.set(px, 1.25, pz)
      m.rotation.y = r
      g.add(m)
    }
    return s.add({
      name: 'Telephone box', cover: 'street', value: 700, nature: 'fixed', at: [x, KERB + 1.25, z], ry, shapes: [{ kind: 'box', half: [0.52, 1.35, 0.52] }], object: g, debris: { bit: 'shard', color: [0xbfe3ea, 0xcf2f26], n: 18 },
      onKnock: (t, speed) => {
        s.sound.play('ring', { at: t.home.p })
        if (speed < 5) return
        const others = boxes.filter((o) => o !== t && !o.knocked), out = others[(i + Math.floor(s.rng() * others.length)) % Math.max(1, others.length)]
        if (!out) return
        s.events.secret('phone', t.home.p.clone(), new THREE.Vector3())
        const a = s.rng() * Math.PI * 2, p = out.home.p.clone().setY(3.6)
        s.particles.burst('star', t.home.p, { n: 30, speed: 7, size: 0.13, life: 0.9, color: [0xffe9b0, 0xcf2f26, 0x5fc0d0] })
        s.events.teleport(p, new THREE.Vector3(Math.sin(a) * 14, 17, -Math.abs(Math.cos(a) * 14)))
        s.particles.burst('star', p, { n: 30, speed: 7, size: 0.13, life: 0.9, color: [0xffe9b0, 0xcf2f26, 0x5fc0d0] })
      },
    })
  })
}

/** Portable toilet with ambitions. */
export function loo(s: Site, x: number, z: number): Thing {
  let lift = false
  const t = s.add({
    name: 'Portable toilet', cover: 'street', value: 1100, nature: 'bolted', at: [x, KERB + 1.15, z], ry: 0.4, mass: 60, grip: 60, shapes: [{ kind: 'box', half: [0.55, 1.15, 0.55] }], debris: { bit: 'crumb', color: [0x5fb0c9, 0x3f8fb0], n: 20 },
    object: prototype('portaloo', (b) => {
      b.box(1.1, 2.1, 1.1, 0, -0.05, 0, 0x3f8fb0, LOOK.paint, 0.05).box(1.2, 0.2, 1.2, 0, 1.08, 0, 0xf0ead8, LOOK.paint, 0.08).box(0.8, 1.8, 0.04, 0, -0.05, 0.56, 0x5fb0c9, LOOK.paint, 0.02)
      b.cyl(0.05, 0.05, 0.5, 0.35, 1.35, -0.35, 0x33384a, LOOK.metal, 8).box(0.1, 0.16, 0.05, 0.28, 0, 0.6, 0xcf3a2f, LOOK.paint, 0.01)
      for (let i = 0; i < 3; i++) b.box(0.5, 0.03, 0.05, 0, 0.62 - i * 0.08, 0.57, 0x33607a, LOOK.matte, 0)
    }),
    onKnock: (me) => {
      if (lift) return
      lift = true
      s.sound.play('fizz', { at: me.home.p })
      s.events.secret('loo', me.home.p.clone(), new THREE.Vector3())
      s.events.watch(() => new THREE.Vector3().copy(me.body.translation() as THREE.Vector3), 3.6)
      for (let i = 0; i < 26; i++) s.later(0.5 + i * 0.075, () => {
        if (!lift) return
        const v = me.body.linvel(), p = new THREE.Vector3().copy(me.body.translation() as THREE.Vector3)
        me.body.setLinvel({ x: v.x * 0.9, y: Math.min(24, Math.max(4, v.y + 3)), z: v.z * 0.9 }, true)
        me.body.setAngvel({ x: 0, y: 5, z: 0 }, true)
        p.y -= 1.2
        s.particles.burst('star', p, { n: 6, speed: 4, size: 0.2, life: 0.6, color: [0xf2a03a, 0xe8602a, 0xffe9b0], push: { x: 0, y: -8, z: 0 } })
        s.particles.burst('puff', p, { n: 2, speed: 2, size: 0.4, life: 1.2, color: 0xe8e0d0 })
        if (i === 0) s.events.updraught(me.home.p, 3.2, 23)
      })
      s.later(2.6, () => {
        if (!lift) return
        const p = new THREE.Vector3().copy(me.body.translation() as THREE.Vector3)
        s.events.explode(p, 0.9)
        me.remove()
      })
    },
    onReset: () => { lift = false },
  })
  return t
}
