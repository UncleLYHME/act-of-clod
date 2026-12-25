import * as THREE from 'three'
import { Batch, prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'

const X = 0, Z = -92, WIDE = 6.4, DECK = 18, OPEN = 5, STONE = 0xe3c79c, TRIM = 0xf5e6c8

function face(b: Batch, ry: number, dx: number, dz: number, y: number): void {
  b.at(dx * (WIDE / 2 + 0.05), y, dz * (WIDE / 2 + 0.05), ry, () => {
    b.cyl(2, 2, 0.24, 0, 0, 0.05, 0x24345c, LOOK.paint, 36, { rx: Math.PI / 2 })
    b.cyl(1.72, 1.72, 0.26, 0, 0, 0.08, 0xf5efe0, LOOK.glow, 36, { rx: Math.PI / 2 })
    for (let i = 0; i < 12; i++) b.box(0.12, i % 3 ? 0.2 : 0.4, 0.06, Math.sin(i * 0.5236) * 1.42, Math.cos(i * 0.5236) * 1.42, 0.23, 0x24345c, LOOK.paint, 0, { rz: -i * 0.5236 })
    b.box(0.14, 1.05, 0.06, 0.28, 0.4, 0.26, 0x24345c, LOOK.paint, 0.02, { rz: -0.6 })
    b.box(0.1, 1.4, 0.06, -0.4, 0.5, 0.29, 0xcf3a2f, LOOK.paint, 0.02, { rz: 0.7 })
  })
}

/** Three blocks, a bell and a hat, stacked with confidence. Knock out any of them and the rest follows. */
export function clockTower(s: Site): Thing {
  const w = WIDE, stack: { thing: Thing; y: number }[] = []
  /** Everything from here up is on its way down already. */
  let gone = Infinity, counted = false
  const topple = (from: Thing): void => {
    const base = from.home.p.y
    if (base > gone - 0.1) return
    gone = base
    const push = new THREE.Vector3().copy(from.body.linvel() as THREE.Vector3).setY(0)
    if (push.length() < 1) push.set(s.rng() - 0.5, 0, 1)
    push.normalize()
    s.sound.play('creak', { at: from.home.p })
    s.events.building('falling', new THREE.Vector3(X, base + 3, Z), new THREE.Vector3(0, 0, 1))
    s.later(0.35, () => {
      s.sound.play('rumble', { at: from.home.p })
      s.sound.play('bell', { at: from.home.p })
      // however many goes it takes, it is one tower, and only counts as a building the first time. What somebody else did does not use that up
      s.events[counted ? 'smashed' : 'consequence']({ id: (stack[0]?.thing.id ?? 0) + 2e6, name: 'Clock tower, all of it', cover: 'building', value: 7000 }, new THREE.Vector3(X, base + 3, Z))
      counted ||= !s.events.attribute()
      for (const { thing, y } of stack) if (y >= base - 0.1 && thing.state === 'home') {
        const lift = (y - base) / 14
        thing.loosen()
        thing.body.setLinvel({ x: push.x * (0.6 + lift * 5), y: 0, z: push.z * (0.6 + lift * 5) }, true)
        thing.body.setAngvel({ x: push.z * 0.55, y: 0.15, z: -push.x * 0.55 }, true)
        s.particles.burst('puff', thing.home.p, { n: 6, speed: 4, size: 0.8, life: 1.6, color: [0xd9c8b0, 0xc9b8a4], spread: 2 })
      }
    })
  }
  const part = (o: { name: string; value: number; y: number; at?: readonly [number, number]; half: readonly [number, number, number]; mass: number; grip: number; draw: (b: Batch) => void }): void => {
    const b = new Batch()
    o.draw(b)
    stack.push({ y: o.y, thing: s.add({
      name: o.name, cover: 'building', value: o.value, nature: 'bolted', at: [X + (o.at?.[0] ?? 0), o.y, Z + (o.at?.[1] ?? 0)], mass: o.mass, grip: o.grip, friction: 0.7, bounce: 0.05, shapes: [{ kind: 'box', half: o.half }],
      object: b.mesh(), debris: { bit: 'crumb', color: [STONE, TRIM], n: 24 }, onKnock: (t) => {
        // still standing, so the next blow counts as the first
        if (t.state === 'home') t.knocked = false
        else topple(t)
      }, onReset: () => { gone = Infinity; counted = false },
    }) })
  }
  for (let k = 0; k < 3; k++) part({
    name: 'Clock tower', value: 900, y: 3 + k * 6, half: [w / 2, 2.97, w / 2], mass: 420, grip: 1500,
    draw: (b) => {
      b.box(w, 6, w, 0, 0, 0, STONE, LOOK.brick, 0.12).box(w + 0.7, 0.45, w + 0.7, 0, 2.8, 0, TRIM, LOOK.plaster, 0.1)
      if (k === 0) b.box(w + 1, 1.4, w + 1, 0, -2.3, 0, 0xb09a8a, LOOK.plaster, 0.1).box(1.9, 3.2, 0.1, 0, -1.2, w / 2 + 0.02, 0x22283a, LOOK.matte, 0)
      if (k === 2) for (const [ry, dx, dz] of [[0, 0, 1], [Math.PI / 2, 1, 0], [-Math.PI / 2, -1, 0], [Math.PI, 0, -1]] as const) face(b, ry, dx, dz, -0.2)
    },
  })
  for (const px of [-1, 1]) for (const pz of [-1, 1]) part({ name: 'Belfry pillar', value: 260, y: DECK + OPEN / 2, at: [px * (w / 2 - 0.4), pz * (w / 2 - 0.4)], half: [0.4, OPEN / 2 - 0.02, 0.4], mass: 60, grip: 1500, draw: (b) => b.box(0.8, OPEN, 0.8, 0, 0, 0, STONE, LOOK.brick, 0.08) })
  part({
    name: 'Tower roof', value: 420, y: DECK + OPEN + 2, half: [w / 2, 1.8, w / 2], mass: 160, grip: 1500,
    draw: (b) => {
      b.box(w + 0.6, 0.5, w + 0.6, 0, -1.8, 0, TRIM, LOOK.plaster, 0.1).put(new THREE.ConeGeometry(w * 0.72, 6.5, 4, 1, false, Math.PI / 4), 0x3f7f7a, LOOK.tiles, 0, 1.7, 0)
      b.ball(0.35, 0, 5.1, 0, 0xd9b04a, LOOK.metal).cyl(0.05, 0.05, 1.8, 0, 6, 0, 0xd9b04a, LOOK.metal, 6)
    },
  })
  s.add({
    name: 'Clock tower door', cover: 'building', value: 380, nature: 'bolted', tally: { what: 'doors', id: 0 }, at: [X, 1.8, Z + w / 2 + 0.2], mass: 30, grip: 50, shapes: [{ kind: 'box', half: [0.95, 1.6, 0.12] }], debris: { bit: 'crumb', color: [0x6a3f2a], n: 16 },
    object: prototype('towerdoor', (b2) => b2.box(1.9, 3.2, 0.24, 0, 0, 0, 0x6a3f2a, LOOK.wood, 0.06).box(1.6, 0.14, 0.3, 0, 1, 0, 0x33384a, LOOK.metal, 0.02).box(1.6, 0.14, 0.3, 0, -1, 0, 0x33384a, LOOK.metal, 0.02)), onKnock: (t) => { s.sound.play('door', { at: t.home.p }); s.later(0.5, () => s.sound.play('bell', { at: t.home.p })) },
  })
  const bell = s.add({
    name: 'Town bell', cover: 'building', value: 3200, nature: 'bolted', at: [X, DECK + 2.7, Z], mark: 'bell', shapes: [{ kind: 'post', r: 1.25, h: 2.3 }], mass: 300, grip: 9000, bounce: 0.6, debris: { bit: 'star', color: [0xf2c23a], n: 22 },
    onKnock: (t) => s.sound.play('bell', { at: t.body.translation() }),
    object: prototype('bell', (b2) => {
      b2.spin([[1.35, -1.15], [1.3, -1], [1.02, -0.5], [0.86, 0.3], [0.7, 0.85], [0.3, 1.1], [0, 1.12]], 0, 0, 0, 0xd99a3a, LOOK.metal, 26)
      b2.ring(1.3, 0.07, 0, -1.08, 0, 0xb87a2a, LOOK.metal, { rx: Math.PI / 2 }, 28)
      b2.ball(0.28, 0, -1.15, 0, 0x6a5348, LOOK.metal)
      b2.cyl(0.08, 0.08, 1.2, 0, 1.6, 0, 0x4b4e5e, LOOK.metal, 8)
    }),
  })
  stack.push({ thing: bell, y: DECK + 2.7 })
  return bell
}
