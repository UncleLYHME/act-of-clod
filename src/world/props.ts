import * as THREE from 'three'
import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import { KERB } from './ground.ts'
import type { Site } from './context.ts'

type Spot = readonly [number, number, number?]

export function bin(s: Site, [x, z, ry = 0]: Spot): Thing {
  return s.add({
    name: 'Council bin', cover: 'street', value: 160, nature: 'bolted', at: [x, KERB + 0.5, z], ry, mass: 16, grip: 30,
    shapes: [{ kind: 'post', r: 0.36, h: 1 }], debris: { bit: 'paper', color: [0xe8e0cc, 0xd96a4a, 0x7fb0b8], n: 9 },
    object: prototype('bin', (b) => {
      b.spin([[0.28, -0.5], [0.34, -0.48], [0.37, 0.3], [0.35, 0.34], [0.3, 0.34], [0.3, 0.1], [0, 0.1]], 0, 0, 0, 0x2f6f5f, LOOK.paint, 18)
      b.ring(0.36, 0.035, 0, 0.32, 0, 0xd9b04a, LOOK.metal, { rx: Math.PI / 2 })
      for (let i = 0; i < 12; i++) b.box(0.045, 0.62, 0.03, Math.sin(i * 0.5236) * 0.36, -0.08, Math.cos(i * 0.5236) * 0.36, 0x255a4d, LOOK.paint, 0.01, { ry: i * 0.5236 })
      b.box(0.3, 0.02, 0.2, 0.05, 0.17, 0.02, 0xe8e0cc, LOOK.matte, 0, { rz: 0.4, ry: 0.5 })
      b.ball(0.09, -0.1, 0.18, 0.08, 0xc9683f, LOOK.matte)
    }),
  })
}

export function bench(s: Site, [x, z, ry = 0]: Spot): Thing {
  return s.add({
    name: 'Memorial bench', cover: 'street', value: 220, nature: 'bolted', at: [x, KERB + 0.45, z], ry, mass: 34, grip: 70,
    shapes: [{ kind: 'box', half: [0.95, 0.08, 0.3] }, { kind: 'box', half: [0.95, 0.28, 0.06], at: [0, 0.35, -0.28] }], debris: { bit: 'crumb', color: [0xb87a44], n: 8 },
    object: prototype('bench', (b) => {
      for (let i = 0; i < 3; i++) b.box(1.9, 0.07, 0.17, 0, 0.02, -0.2 + i * 0.2, 0xb87a44, LOOK.wood, 0.025)
      for (let i = 0; i < 2; i++) b.box(1.9, 0.17, 0.06, 0, 0.28 + i * 0.22, -0.31 - i * 0.03, 0xb87a44, LOOK.wood, 0.025, { rx: -0.12 })
      for (const e of [-0.8, 0.8]) {
        b.pipe([[e, -0.43, 0.25], [e, -0.05, 0.2], [e, -0.03, -0.25], [e, 0.55, -0.38]], 0.035, 0x33384a, LOOK.metal, 12)
        b.pipe([[e, -0.43, -0.32], [e, -0.03, -0.22]], 0.035, 0x33384a, LOOK.metal, 3)
      }
      b.box(0.3, 0.1, 0.01, 0, 0.5, -0.3, 0xd9b04a, LOOK.metal, 0.01, { rx: -0.12 })
    }),
  })
}

export function lamp(s: Site, [x, z, ry = 0]: Spot): Thing {
  const post = s.add({
    name: 'Lamp post', cover: 'street', value: 320, nature: 'bolted', at: [x, KERB + 2.4, z], ry, mass: 60, grip: 210,
    shapes: [{ kind: 'post', r: 0.11, h: 4.8 }, { kind: 'ball', r: 0.34, at: [0, 2.5, 0] }], debris: { bit: 'shard', color: [0xffe0a0], n: 10 },
    object: prototype('lamp', (b) => {
      b.spin([[0.26, -2.4], [0.27, -2.2], [0.16, -2.05], [0.13, -1.6], [0.085, -1.5], [0.07, 1.9], [0.12, 1.95], [0.12, 2.05], [0, 2.08]], 0, 0, 0, 0x2f4a55, LOOK.paint, 12)
      b.spin([[0.13, 2.08], [0.27, 2.35], [0.3, 2.72], [0.1, 2.78]], 0, 0, 0, 0xffdf9c, LOOK.lamp, 10)
      b.spin([[0.36, 2.72], [0.3, 2.84], [0.1, 2.98], [0.05, 3.1], [0, 3.12]], 0, 0, 0, 0x2f4a55, LOOK.paint, 12)
      b.pipe([[-0.42, 1.72, 0], [0, 1.8, 0], [0.42, 1.72, 0]], 0.03, 0x2f4a55, LOOK.paint, 8)
      for (const e of [-0.42, 0.42]) {
        b.ball(0.19, e, 1.46, 0, 0x5f9a4a, LOOK.matte, { s: [1, 0.8, 1] })
        for (let i = 0; i < 5; i++) b.ball(0.06, e + Math.sin(i * 1.3) * 0.15, 1.52, Math.cos(i * 1.3) * 0.15, i % 2 ? 0xe0533f : 0xf0a8b8, LOOK.matte)
      }
    }),
  })
  s.lamps.push(post)
  return post
}

export function postbox(s: Site, [x, z, ry = 0]: Spot): Thing {
  return s.add({
    name: 'Postbox', cover: 'street', value: 350, nature: 'bolted', at: [x, KERB + 0.75, z], ry, mass: 45, grip: 150,
    shapes: [{ kind: 'post', r: 0.34, h: 1.5 }], debris: { bit: 'paper', color: [0xf0ead8, 0xd9d0f0, 0xf5d9c0], n: 26 },
    object: prototype('postbox', (b) => {
      b.spin([[0.38, -0.75], [0.38, -0.6], [0.32, -0.56], [0.32, 0.45], [0.38, 0.5], [0.37, 0.6], [0.2, 0.72], [0, 0.75]], 0, 0, 0, 0xcf3a2f, LOOK.gloss, 20)
      b.box(0.3, 0.05, 0.05, 0, 0.32, 0.31, 0x2a2333, LOOK.matte, 0.01)
      b.box(0.22, 0.26, 0.02, 0, 0.04, 0.32, 0xf0ead8, LOOK.matte, 0.01)
    }),
  })
}

export function cone(s: Site, [x, z]: Spot, y = 0): Thing {
  return s.add({
    name: 'Traffic cone', cover: 'street', value: 60, nature: 'loose', at: [x, y + 0.33, z], mass: 3,
    shapes: [{ kind: 'post', r: 0.17, h: 0.66 }],
    object: prototype('cone', (b) => {
      b.box(0.46, 0.06, 0.46, 0, -0.3, 0, 0xe0602a, LOOK.rubber, 0.02)
      b.spin([[0.19, -0.28], [0.045, 0.32], [0, 0.33]], 0, 0, 0, 0xe0602a, LOOK.paint, 16)
      b.spin([[0.142, -0.06], [0.1, 0.12]], 0, 0, 0, 0xf0ead8, LOOK.paint, 16, { s: [1.03, 1, 1.03] })
    }),
  })
}

export function cafeSet(s: Site, [x, z, ry = 0]: Spot, colors: readonly [number, number]): void {
  const key = `parasol${colors[0]}`
  s.add({
    name: 'Table for two', cover: 'food', value: 280, nature: 'bolted', at: [x, KERB + 1.2, z], ry, mass: 22, grip: 36,
    shapes: [{ kind: 'post', r: 0.5, h: 0.08, at: [0, -0.45, 0] }, { kind: 'post', r: 0.06, h: 2.4 }, { kind: 'post', r: 1.15, h: 0.3, at: [0, 1.15, 0] }],
    bounce: 0.5, debris: { bit: 'crumb', color: [0xe8d9b0, 0x7a3f22, 0xd9674f], n: 12 },
    object: prototype(key, (b) => {
      b.cyl(0.035, 0.035, 2.4, 0, 0, 0, 0xe9dfc8, LOOK.paint, 8)
      b.cyl(0.3, 0.36, 0.07, 0, -1.16, 0, 0x4b4e5e, LOOK.metal, 16)
      b.cyl(0.52, 0.5, 0.06, 0, -0.44, 0, 0xf0e6d2, LOOK.gloss, 22)
      for (let i = 0; i < 8; i++) b.put(new THREE.ConeGeometry(1.3, 0.5, 2, 1, true, i * (Math.PI / 4), Math.PI / 4), colors[i % 2] ?? 0xffffff, LOOK.matte, 0, 1.2, 0)
      b.ball(0.07, 0, 1.47, 0, 0xd9b04a, LOOK.metal)
      for (const e of [-1, 1]) {
        b.cyl(0.085, 0.06, 0.1, e * 0.22, -0.36, 0.06, 0xf5efe0, LOOK.gloss, 12)
        b.cyl(0.07, 0.07, 0.01, e * 0.22, -0.315, 0.06, 0x5a2f1a, LOOK.gloss, 12)
      }
      b.ball(0.12, 0, -0.36, -0.2, 0xe8a5b5, LOOK.matte, { s: [1.2, 0.7, 1.2] })
    }),
  })
  for (const e of [-1, 1]) {
    s.add({
      name: 'Bistro chair', cover: 'food', value: 90, nature: 'loose', at: [x + Math.cos(ry) * e * 0.95, KERB + 0.46, z - Math.sin(ry) * e * 0.95], ry: ry + (e * Math.PI) / 2 + Math.PI, mass: 5,
      shapes: [{ kind: 'box', half: [0.21, 0.23, 0.21], at: [0, -0.22, 0] }, { kind: 'box', half: [0.2, 0.24, 0.03], at: [0, 0.25, -0.2] }],
      object: prototype('chair', (b) => {
        b.cyl(0.22, 0.22, 0.05, 0, 0, 0, 0xb87a44, LOOK.wood, 14)
        for (const i of [-1, 1]) {
          b.pipe([[i * 0.17, -0.45, 0.2], [i * 0.15, 0, 0.12]], 0.02, 0x33384a, LOOK.metal, 3)
          b.pipe([[i * 0.19, -0.45, -0.2], [i * 0.17, 0, -0.16], [i * 0.14, 0.42, -0.21], [0, 0.5, -0.22]], 0.02, 0x33384a, LOOK.metal, 10)
        }
        b.ring(0.1, 0.015, 0, 0.24, -0.19, 0x33384a, LOOK.metal)
      }),
    })
  }
}

export function hotdogs(s: Site, [x, z, ry = 0]: Spot): Thing {
  return s.add({
    name: 'Frank\'s Franks', cover: 'food', value: 1100, nature: 'bolted', at: [x, KERB + 0.85, z], ry, mass: 90, grip: 130,
    shapes: [{ kind: 'box', half: [1.1, 0.5, 0.55] }, { kind: 'post', r: 0.05, h: 1.6, at: [0, 1.1, 0] }, { kind: 'post', r: 1.2, h: 0.25, at: [0, 1.95, 0] }],
    debris: { bit: 'crumb', color: [0xc0432a, 0xe8b23c, 0xe0ae72], n: 26 },
    object: prototype('hotdogs', (b) => {
      b.box(2.1, 0.75, 1, 0, 0, 0, 0xe8b23c, LOOK.paint, 0.1)
      b.box(2.24, 0.1, 1.14, 0, 0.42, 0, 0xc0c4c8, LOOK.metal, 0.03)
      b.box(2.14, 0.18, 1.04, 0, -0.24, 0, 0xcf3a2f, LOOK.paint, 0.03)
      for (const e of [-1, 1]) {
        b.ring(0.33, 0.045, 0.62, -0.5, e * 0.55, 0x33384a, LOOK.rubber)
        for (let i = 0; i < 4; i++) b.cyl(0.018, 0.018, 0.6, 0.62, -0.5, e * 0.55, 0xc0c4c8, LOOK.metal, 5, { rz: (i * Math.PI) / 4 })
      }
      b.cyl(0.035, 0.035, 1.6, 0, 1.15, 0, 0xe9dfc8, LOOK.paint, 8)
      for (let i = 0; i < 8; i++) b.put(new THREE.ConeGeometry(1.35, 0.45, 2, 1, true, i * (Math.PI / 4), Math.PI / 4), i % 2 ? 0xcf3a2f : 0xf0e6d2, LOOK.matte, 0, 2.02, 0)
      hotdog(b, 0, 2.52, 0, 1.6)
      for (let i = 0; i < 3; i++) hotdog(b, -0.6 + i * 0.32, 0.52, 0.1, 0.42)
      for (let i = 0; i < 2; i++) b.spin([[0.06, 0], [0.065, 0.2], [0.02, 0.27], [0, 0.32]], 0.55 + i * 0.18, 0.47, 0.15, i ? 0xe8b23c : 0xcf3a2f, LOOK.gloss, 10)
    }),
  })
}
function hotdog(b: Batch, x: number, y: number, z: number, k: number): void {
  for (const e of [-1, 1]) b.put(new THREE.CapsuleGeometry(0.1 * k, 0.42 * k, 4, 10), 0xdca363, LOOK.matte, x, y, z + e * 0.07 * k, { rz: Math.PI / 2 })
  b.put(new THREE.CapsuleGeometry(0.072 * k, 0.58 * k, 4, 10), 0xb8432a, LOOK.gloss, x, y + 0.06 * k, z, { rz: Math.PI / 2 })
  b.pipe(Array.from({ length: 9 }, (_, i) => [x + (i - 4) * 0.065 * k, y + 0.135 * k, z + (i % 2 ? 0.03 : -0.03) * k] as const), 0.013 * k, 0xf0c23a, LOOK.gloss, 24)
}

export function fruitStall(s: Site, [x, z, ry = 0]: Spot, fruit: number, name: string): void {
  s.add({
    name, cover: 'food', value: 700, nature: 'bolted', at: [x, KERB + 0.55, z], ry, mass: 80, grip: 120, bounce: 0.6,
    shapes: [{ kind: 'box', half: [1.5, 0.5, 0.7] }, { kind: 'box', half: [1.65, 0.08, 0.95], at: [0, 2, 0] }], debris: { bit: 'crumb', color: [fruit, 0x5f9a4a, 0xb87a44], n: 30 },
    object: prototype(`stall${fruit}`, (b) => {
      b.box(3, 0.9, 1.3, 0, -0.08, 0, 0xb87a44, LOOK.wood, 0.05)
      for (let i = 0; i < 6; i++) b.box(3.04, 0.02, 0.03, 0, -0.45 + i * 0.16, 0.66, 0x7a4a26, LOOK.wood, 0)
      for (const [px, pz] of [[-1.45, -0.6], [1.45, -0.6], [-1.45, 0.6], [1.45, 0.6]] as const) b.cyl(0.05, 0.05, 2.5, px, 0.8, pz, 0xe9dfc8, LOOK.paint, 8)
      for (let i = 0; i < 8; i++) b.box(0.42, 0.07, 2.1, -1.47 + i * 0.42, 2.03, 0, i % 2 ? 0x3f8f8a : 0xf0e6d2, LOOK.matte, 0.02, { rx: 0.16 })
      for (let i = 0; i < 3; i++) {
        b.box(0.86, 0.22, 1, -0.97 + i * 0.97, 0.45, 0.05, 0xd9a86a, LOOK.wood, 0.02, { rx: 0.2 })
        const c = [fruit, 0xe0862a, 0x7fae4a][i] ?? fruit
        for (let k = 0; k < 12; k++) b.ball(0.125, -1.27 + i * 0.97 + (k % 4) * 0.2, 0.6 + (k % 2) * 0.03 - Math.floor(k / 4) * 0.055, -0.25 + Math.floor(k / 4) * 0.27, c, LOOK.gloss)
      }
    }),
  })
}

/** Rolls, bounces, trips the public up. */
export function melon(s: Site, [x, z]: Spot, y: number): Thing {
  return s.add({
    name: 'Prize melon', cover: 'food', value: 130, nature: 'loose', at: [x, y, z], mass: 5, bounce: 0.35, shapes: [{ kind: 'ball', r: 0.25 }], debris: { bit: 'crumb', color: [0xe0533f, 0x3f8a45], n: 7 },
    object: prototype('melon', (b) => {
      b.ball(0.25, 0, 0, 0, 0x4f9a4a, LOOK.gloss)
      for (let i = 0; i < 7; i++) b.ring(0.249, 0.012, 0, 0, 0, 0x2f6a35, LOOK.gloss, { ry: (i * Math.PI) / 7 })
      b.cyl(0.015, 0.02, 0.09, 0, 0.27, 0, 0x7a5a30, LOOK.matte, 6)
    }),
  })
}

/** Protected, as in there is a sign about it. Comes down like any other tree if you ask it firmly. */
export const tree = (s: Site, [x, z]: Spot, size = 1): Thing => s.trees.plant(x, z, size)

/** A soft drinks machine that takes being shaken personally. */
export function sodaMachine(s: Site, [x, z, ry = 0]: Spot): Thing {
  return s.add({
    name: 'Fizzo machine', cover: 'hazard', value: 800, nature: 'bolted', at: [x, KERB + 1, z], ry, mass: 110, grip: 70, touchy: 7,
    shapes: [{ kind: 'box', half: [0.55, 1, 0.42] }], debris: { bit: 'puff', color: [0xe8792a, 0xf5c08a, 0xfbe9cf], n: 26 },
    onKnock: (t) => {
      s.sound.play('fizz', { at: t.home.p })
      s.events.explode(new THREE.Vector3().copy(t.body.translation() as THREE.Vector3), 0.5)
    },
    object: prototype('soda', (b) => {
      b.box(1.1, 2, 0.84, 0, 0, 0, 0x2f7f9a, LOOK.gloss, 0.09)
      b.box(0.72, 1.25, 0.04, -0.12, 0.25, 0.42, 0x1f2a44, LOOK.gloss, 0.02)
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) b.cyl(0.06, 0.06, 0.2, -0.38 + c * 0.175, 0.72 - r * 0.3, 0.42, [0xe8792a, 0xcf3a2f, 0x7fae4a, 0xf0c23a][(r + c) % 4] ?? 0, LOOK.gloss, 10)
      b.box(0.16, 0.5, 0.03, 0.4, 0.35, 0.42, 0xc0c4c8, LOOK.metal, 0.01)
      b.box(0.8, 0.22, 0.06, 0, -0.68, 0.41, 0x1f2a44, LOOK.matte, 0.02)
      b.ball(0.3, 0, 1.12, 0, 0xe8792a, LOOK.gloss, { s: [1, 0.9, 1] })
      b.ball(0.07, 0.12, 1.34, 0.1, 0xfbe9cf, LOOK.gloss)
    }),
  })
}
