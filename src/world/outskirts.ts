import * as THREE from 'three'
import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import { place, type Site } from './context.ts'
import { barrel, combustible } from './bangs.ts'
import { board } from './signage.ts'
import { cone, tree } from './props.ts'

type Spot = readonly [number, number, number?]
const where = (t: Thing): THREE.Vector3 => new THREE.Vector3().copy(t.body.translation() as THREE.Vector3)

function cow(s: Site, [x, z, ry = 0]: Spot): void {
  s.add({
    name: 'Cow, uninsured', cover: 'people', value: 650, nature: 'loose', at: [x, 0.98, z], ry, mass: 70, bounce: 0.7, friction: 0.7, shapes: [{ kind: 'box', half: [0.42, 0.42, 0.85], at: [0, 0.1, 0] }, { kind: 'box', half: [0.34, 0.34, 0.6], at: [0, -0.62, 0] }, { kind: 'ball', r: 0.3, at: [0, 0.5, 1.1] }],
    debris: { bit: 'star', color: [0xf5f2ea, 0x2b2c38], n: 12 }, onKnock: (t) => s.sound.play('moo', { at: t.body.translation() }),
    object: prototype('cow', (b) => {
      b.ball(0.5, 0, 0.1, -0.05, 0xf5f2ea, LOOK.matte, { s: [0.95, 0.95, 1.85] })
      for (const [px, py, pz, r] of [[0.36, 0.3, 0.2, 0.26], [-0.38, 0.1, -0.4, 0.3], [0.2, 0.42, -0.5, 0.24], [-0.25, 0.42, 0.35, 0.2]] as const) b.ball(r, px, py, pz, 0x2b2c38, LOOK.matte, { s: [0.7, 0.7, 1] })
      for (const e of [-1, 1]) for (const pz of [-0.55, 0.5]) b.cyl(0.09, 0.08, 0.75, e * 0.25, -0.58, pz, 0xf5f2ea, LOOK.matte, 8).cyl(0.09, 0.1, 0.12, e * 0.25, -0.92, pz, 0x2b2c38, LOOK.gloss, 8)
      b.ball(0.28, 0, 0.52, 1.08, 0xf5f2ea, LOOK.matte, { s: [0.9, 1, 1.1] }).ball(0.2, 0, 0.42, 1.32, 0xf0a8a0, LOOK.matte, { s: [1.05, 0.75, 0.8] })
      for (const e of [-1, 1]) b.ball(0.06, e * 0.14, 0.64, 1.28, 0xffffff, LOOK.gloss).ball(0.03, e * 0.15, 0.64, 1.335, 0x1d1b2b, LOOK.gloss).ball(0.12, e * 0.32, 0.62, 1, 0x2b2c38, LOOK.matte, { s: [1.3, 0.6, 0.5] }).pipe([[e * 0.12, 0.76, 1.02], [e * 0.2, 0.92, 1.04]], 0.035, 0xe8d9b0, LOOK.gloss, 4)
      b.ball(0.17, 0, -0.32, -0.35, 0xf0a8a0, LOOK.matte).pipe([[0, 0.4, -0.95], [0.05, 0.1, -1.1], [0, -0.3, -1.08]], 0.025, 0xf5f2ea, LOOK.matte, 6).ball(0.07, 0, -0.34, -1.08, 0x2b2c38, LOOK.matte)
    }),
  })
}

function hay(s: Site, [x, z]: Spot, y = 0): void {
  s.add({
    name: 'Hay, round', cover: 'food', value: 190, nature: 'loose', at: [x, y + 0.75, z], ry: s.rng() * 3, mass: 40, bounce: 0.75, friction: 0.7, shapes: [{ kind: 'post', r: 0.75, h: 1.3, axis: 'x' }], debris: { bit: 'crumb', color: [0xe0b850, 0xc99a3a], n: 34 },
    object: prototype('hay', (b) => {
      b.cyl(0.75, 0.75, 1.3, 0, 0, 0, 0xe0b850, LOOK.wood, 22, { rz: Math.PI / 2 })
      for (const e of [-1, 1]) for (const r of [0.2, 0.4, 0.6]) b.ring(r, 0.025, e * 0.65, 0, 0, 0xb8882f, LOOK.matte, { ry: Math.PI / 2 })
    }),
  })
}

function shed(s: Site, [x, z, ry = 0]: Spot, color: number): void {
  const at = place(x, z, ry), wall = (name: string, lx: number, y: number, lz: number, half: readonly [number, number, number], draw: (b: Batch) => void, key: string, door = false): void => {
    s.add({ name, cover: 'building', value: door ? 200 : 170, nature: 'bolted', ...(door ? { onKnock: (t) => s.sound.play('door', { at: t.body.translation() }) } : { onKnock: (t) => s.sound.play('snap', { at: t.body.translation() }) }), at: at(lx, y, lz), ry, mass: 16, grip: 30, shapes: [{ kind: 'box', half }], debris: { bit: 'crumb', color: [color, 0xc79a62], n: 18 }, object: prototype(`shed${key}${color}`, draw) })
  }
  const planks = (w: number, h: number) => (b: Batch): void => { for (let i = 0; i < 6; i++) b.box(w / 6 - 0.02, h, 0.08, -w / 2 + (w / 6) * (i + 0.5), 0, 0, i % 2 ? color : new THREE.Color(color).offsetHSL(0, 0, -0.04), LOOK.wood, 0) }
  wall('Shed, back', 0, 1.1, -1.2, [1.4, 1.1, 0.05], planks(2.8, 2.2), 'b')
  wall('Shed door', 0, 1.1, 1.2, [1.4, 1.1, 0.05], (b) => { planks(2.8, 2.2)(b); b.box(1, 1.9, 0.12, 0, -0.1, 0, 0x5a3420, LOOK.wood, 0.02).ball(0.06, 0.35, -0.1, 0.1, 0xd9b04a, LOOK.metal) }, 'f', true)
  for (const e of [-1, 1]) wall('Shed, side', e * 1.4, 1.1, 0, [0.05, 1.1, 1.15], (b) => { b.at(0, 0, 0, Math.PI / 2, () => planks(2.3, 2.2)(b)) }, 's')
  wall('Shed roof', 0, 2.4, 0, [1.6, 0.16, 1.4], (b) => { for (const e of [-1, 1]) b.box(1.75, 0.08, 2.9, e * 0.8, 0.1, 0, 0x5a4a52, LOOK.tiles, 0, { rz: -e * 0.32 }) }, 'r')
  s.add({ name: 'Lawnmower, petrol', cover: 'hazard', value: 380, nature: 'loose', at: at(0, 0.35, -0.2), ry, mass: 18, shapes: [{ kind: 'box', half: [0.32, 0.28, 0.42] }], touchy: 6, onKnock: (t) => { s.events.explode(where(t), 0.42); t.remove() }, debris: { bit: 'puff', color: [0x4a4450], n: 8 }, object: prototype('mower', (b) => { b.box(0.6, 0.3, 0.8, 0, -0.05, 0, 0x3f8f4a, LOOK.gloss, 0.08).box(0.34, 0.2, 0.36, 0, 0.18, 0, 0x2b2c38, LOOK.metal, 0.04).pipe([[-0.22, 0.05, -0.4], [-0.2, 0.7, -0.95], [0.2, 0.7, -0.95], [0.22, 0.05, -0.4]], 0.025, 0x2b2c38, LOOK.metal, 10); for (const e of [-1, 1]) for (const k of [-0.3, 0.3]) b.cyl(0.12, 0.12, 0.08, e * 0.32, -0.2, k, 0x2b2c38, LOOK.rubber, 10, { rz: Math.PI / 2 }) }) })
}

/** All glass. Somebody's life's work. */
function greenhouse(s: Site, [x, z, ry = 0]: Spot): void {
  const at = place(x, z, ry), b = s.scenery, w = 5, d = 3.4, h = 2.3
  for (const lx of [-w / 2, 0, w / 2]) for (const lz of [-d / 2, d / 2]) b.at(...at(lx, h / 2, lz), ry, () => b.box(0.09, h, 0.09, 0, 0, 0, 0xf5efe0, LOOK.paint, 0))
  for (const e of [-1, 1]) for (const lx of [-w / 4, w / 4]) s.pane({ name: 'Greenhouse', value: 240, w: w / 2 - 0.1, h: h - 0.1, at: at(lx, h / 2, (e * d) / 2), ry })
  for (const e of [-1, 1]) s.pane({ name: 'Greenhouse', value: 260, w: d - 0.1, h: h - 0.1, at: at((e * w) / 2, h / 2, 0), ry: ry + Math.PI / 2 })
  for (let i = 0; i < 4; i++) s.add({
    name: 'Prize marrow', cover: 'food', value: 420, nature: 'loose', at: at(-1.7 + i * 1.1, 0.3, 0.2), ry: i, mass: 7, bounce: 0.5, shapes: [{ kind: 'post', r: 0.24, h: 1, axis: 'x' }], debris: { bit: 'crumb', color: [0x7fae4a, 0xf0e6b0], n: 20 },
    object: prototype('marrow', (k) => { k.ball(0.27, 0, 0, 0, 0x5f9a3a, LOOK.gloss, { s: [2.1, 1, 1] }); for (let j = 0; j < 5; j++) k.ring(0.268, 0.016, 0, 0, 0, 0xc9d98a, LOOK.gloss, { rx: (j * Math.PI) / 5, s: [2.1, 1, 1] }) }),
  })
}

function trampoline(s: Site, [x, z]: Spot): void {
  s.add({
    name: 'Trampoline', cover: 'street', value: 480, nature: 'fixed', at: [x, 0.8, z], bounce: 0.7, spring: 1.1, friction: 0.4, shapes: [{ kind: 'post', r: 1.9, h: 0.2 }], onKnock: (t) => s.sound.play('boing', { at: t.body.translation() }), debris: { bit: 'star', color: [0xf2c23a, 0x5fc0d0], n: 14 },
    onStrike: (_, hit) => { if (!hit.by) s.sound.play('boing', { at: hit.at }); return 0 },
    object: prototype('trampoline', (b) => { b.cyl(1.7, 1.7, 0.05, 0, 0.06, 0, 0x2b2c38, LOOK.rubber, 28).ring(1.82, 0.13, 0, 0.05, 0, 0x3f8fd0, LOOK.gloss, { rx: Math.PI / 2 }, 30); for (let i = 0; i < 6; i++) b.cyl(0.05, 0.05, 0.8, Math.sin(i * 1.047) * 1.75, -0.4, Math.cos(i * 1.047) * 1.75, 0xc0c4c8, LOOK.metal, 6) }),
  })
}

function washing(s: Site, [x, z, ry = 0]: Spot): void {
  const at = place(x, z, ry)
  for (const e of [-1, 1]) s.add({ name: 'Washing line post', cover: 'street', value: 90, nature: 'bolted', at: at(e * 3, 1.2, 0), ry, mass: 14, grip: 40, shapes: [{ kind: 'post', r: 0.07, h: 2.4 }], object: prototype('linepost', (b) => b.cyl(0.06, 0.06, 2.4, 0, 0, 0, 0xf0ead8, LOOK.paint, 8).box(0.9, 0.08, 0.08, 0, 1.1, 0, 0xf0ead8, LOOK.paint, 0.02, { ry: Math.PI / 2 })) })
  const pants: readonly (readonly [number, number])[] = [[0xf5f2ea, 1], [0xe88a9a, 0.8], [0x5f9ac0, 1.25], [0xf2c23a, 0.7]]
  pants.forEach(([c, k], i) => s.add({
    name: 'Pants, family size', cover: 'contents', value: 130, nature: 'bolted', at: at(-2 + i * 1.35, 1.95, 0), ry, mass: 3, grip: 4, shapes: [{ kind: 'box', half: [0.45 * k, 0.32 * k, 0.06] }], debris: { bit: 'paper', color: [c], n: 8 }, onKnock: (t) => s.sound.play('paper', { at: t.body.translation() }),
    object: prototype(`pants${c}`, (b) => { b.box(0.95 * k, 0.32 * k, 0.07, 0, 0.14 * k, 0, c, LOOK.matte, 0.02); for (const e of [-1, 1]) b.box(0.4 * k, 0.32 * k, 0.07, e * 0.26 * k, -0.12 * k, 0, c, LOOK.matte, 0.02, { rz: e * 0.25 }); for (let j = 0; j < 4; j++) b.ball(0.05, -0.3 * k + j * 0.2 * k, 0.12 * k, 0.03, 0xcf3a2f, LOOK.matte) }),
  }))
}

/** Holiday home. Contains gas. */
function caravan(s: Site, [x, z, ry = 0]: Spot, color: number): void {
  s.add(combustible(s, {
    name: 'Static caravan', cover: 'motor', value: 1300, nature: 'loose', at: [x, 1.35, z], ry, mass: 300, bounce: 0.25, friction: 0.6, shapes: [{ kind: 'box', half: [1.15, 1, 2.3], at: [0, 0.1, 0] }, { kind: 'box', half: [0.9, 0.3, 1.2], at: [0, -1.02, 0] }], debris: { bit: 'crumb', color: [0xf0e6d2, color], n: 26 },
    object: prototype(`caravan${color}`, (b) => {
      b.box(2.3, 2, 4.6, 0, 0.1, 0, 0xf0e6d2, LOOK.gloss, 0.3).box(2.34, 0.4, 4.64, 0, -0.35, 0, color, LOOK.paint, 0.1).box(2, 0.2, 4, 0, -0.95, 0, 0x4b4e5e, LOOK.rubber, 0.05)
      for (const e of [-1, 1]) b.box(0.06, 0.75, 1.1, e * 1.14, 0.42, 1.1, 0x26344f, LOOK.gloss, 0.05).cyl(0.36, 0.36, 0.22, e * 0.95, -0.98, 0, 0x2b2c38, LOOK.rubber, 14, { rz: Math.PI / 2 })
      b.box(0.08, 1.6, 0.8, 1.15, 0.05, -0.7, color, LOOK.paint, 0.04).box(1.5, 0.7, 0.06, 0, 0.45, 2.3, 0x26344f, LOOK.gloss, 0.05).cyl(0.2, 0.2, 0.7, 0.5, -0.6, 2.55, 0xcf3a2f, LOOK.gloss, 12).cyl(0.06, 0.06, 0.5, -0.5, 1.3, -1, 0x4b4e5e, LOOK.metal, 8)
    }),
  }, () => undefined))
}

/** Four pumps and a roof. The roof is optional. */
function petrol(s: Site, [x, z]: Spot): void {
  s.scenery.box(17, 0.1, 13, x, 0.16, z, 0x9a9098, LOOK.asphalt, 0)
  for (const e of [-1, 1]) {
    s.add({ name: 'Forecourt roof', cover: 'building', value: 900, nature: 'bolted', at: [x + e * 3.6, 5, z], mass: 130, grip: 420, bounce: 0.3, shapes: [{ kind: 'box', half: [3.55, 0.3, 4] }, { kind: 'post', r: 0.18, h: 4.6, at: [0, -2.5, 0] }], debris: { bit: 'crumb', color: [0xcf3a2f, 0xf0e6d2], n: 24 }, object: prototype('canopy', (b) => b.box(7.1, 0.5, 8, 0, 0, 0, 0xf0e6d2, LOOK.paint, 0.05).box(7.2, 0.3, 8.1, 0, 0.05, 0, 0xcf3a2f, LOOK.paint, 0.05).cyl(0.18, 0.18, 4.8, 0, -2.5, 0, 0xd0ccc0, LOOK.metal, 12)) })
    for (const k of [-1, 1]) s.add({
      name: 'Petrol pump', cover: 'hazard', value: 850, nature: 'bolted', at: [x + e * 3.6, 1.1, z + k * 2.2], mass: 50, grip: 60, touchy: 7, shapes: [{ kind: 'box', half: [0.45, 0.9, 0.35] }], debris: { bit: 'puff', color: [0xe8792a, 0x4a4450], n: 14 },
      onKnock: (t) => { s.sound.play('fizz', { at: where(t) }); s.later(0.45 + s.rng() * 0.4, () => { s.events.explode(where(t), 0.85); t.remove() }) },
      object: prototype('pump', (b) => b.box(0.9, 1.8, 0.7, 0, 0, 0, 0xcf3a2f, LOOK.gloss, 0.12).box(0.7, 0.5, 0.74, 0, 0.45, 0, 0xf5efe0, LOOK.glow, 0.03).box(1.1, 0.2, 0.9, 0, -0.95, 0, 0xc0b8b0, LOOK.matte, 0.04).pipe([[0.45, 0.2, 0.1], [0.75, -0.2, 0.2], [0.7, 0.3, 0.1], [0.48, 0.5, 0]], 0.04, 0x2b2c38, LOOK.rubber, 12).ball(0.3, 0, 1.12, 0, 0xf2c23a, LOOK.glow)),
    })
  }
  board(s, { name: 'Petrol prices', lines: ['PUMP & CIRCUMSTANCE', 'NO SMOKING, NO FALLING'], w: 5.4, h: 1.7, bg: '#cf3a2f', ink: '#fff2d0', at: [x - 6, 3.2, z + 6.4], legs: 2.2 })
  for (const [dx, dz] of [[-6.6, -4.4], [-5.8, -4.9], [6.8, 4]] as const) barrel(s, [x + dx, z + dz])
}

function goal(s: Site, [x, z, ry = 0]: Spot): void {
  s.add({ name: 'Goalposts', cover: 'street', value: 420, nature: 'bolted', at: [x, 1.2, z], ry, mass: 30, grip: 60, shapes: [{ kind: 'post', r: 0.07, h: 2.4, at: [-2.6, 0, 0] }, { kind: 'post', r: 0.07, h: 2.4, at: [2.6, 0, 0] }, { kind: 'post', r: 0.07, h: 5.2, at: [0, 1.2, 0], axis: 'x' }], object: prototype('goal', (b) => { for (const e of [-1, 1]) b.cyl(0.07, 0.07, 2.4, e * 2.6, 0, 0, 0xf5f2ea, LOOK.gloss, 10).pipe([[e * 2.6, 1.2, 0], [e * 2.6, -1.1, -1.5]], 0.03, 0xf5f2ea, LOOK.gloss, 4); b.cyl(0.07, 0.07, 5.3, 0, 1.2, 0, 0xf5f2ea, LOOK.gloss, 10, { rz: Math.PI / 2 }); for (let i = 0; i < 12; i++) b.pipe([[-2.5 + i * 0.455, 1.2, 0], [-2.5 + i * 0.455, -1.1, -1.5]], 0.012, 0xf5f2ea, LOOK.matte, 3); for (let i = 1; i < 5; i++) b.pipe([[-2.6, 1.2 - i * 0.46, -i * 0.3], [2.6, 1.2 - i * 0.46, -i * 0.3]], 0.012, 0xf5f2ea, LOOK.matte, 3) }) })
}

/** What there is between the last street and the end of the set. All of it can be ruined. */
export function outskirts(s: Site): void {
  // gardens behind the avenue
  for (const e of [-1, 1] as const) {
    shed(s, [e * 29, 41, 0], e < 0 ? 0x5f9a8a : 0xc9704a)
    shed(s, [e * 50, 16, (-e * Math.PI) / 2], e < 0 ? 0xb87a44 : 0x7f8fb0)
    greenhouse(s, [e * 38, 33, 0])
    trampoline(s, [e * 29.5, 31])
    washing(s, [e * 35, 22, 0.3 * e])
    washing(s, [e * 33, 50, -0.2 * e])
    for (const [x, z] of [[27, 17], [46, 26], [45, 42], [55, 5], [53, 31], [30, 58], [42, 54], [58, 16]] as const) tree(s, [e * x, z], x > 45 ? 1.4 : 1.1)
  }
  for (const [x, z, ry] of [[-41, 43, 1], [-46, 36, 2.4], [-39, 48, 4], [47, 34, 5], [41, 46, 0.6]] as const) cow(s, [x, z, ry])
  // the petrol station is next to the condemned hotel, which felt efficient
  petrol(s, [55, -24])
  for (const [i, x, z, ry] of [[0, -48, -18, 0.2], [1, -53, -20, 0.1], [2, -58, -22, 0], [3, -49, -29, 1.2], [4, -57, -31, 1.7]] as const) caravan(s, [x, z, ry], [0x3f8f8a, 0xd9583f, 0xe8b23c, 0x7a5f8f, 0x5f9a4a][i] ?? 0)
  board(s, { name: 'Caravan park sign', lines: ['DUNROAMIN', 'CARAVAN PARK'], w: 4, h: 1.5, bg: '#3f6f5a', ink: '#f6ecd2', at: [-52, 2.4, -14], legs: 1.4 })
  // orchards and hay either side of the plaza, football behind the town hall
  for (const e of [-1, 1] as const) {
    for (const [x, z] of [[53, -46], [59, -52], [54, -60], [60, -68], [54, -76], [58, -84], [44, -94], [50, -92], [38, -104], [45, -103], [52, -101]] as const) tree(s, [e * x, z], 1.4)
    for (const [x, z] of [[56, -56], [57.5, -57.5], [56, -72], [54.6, -70.4], [40, -98]] as const) hay(s, [e * x, z])
    cow(s, [e * 57, -63, e * 2])
    cow(s, [e * 49, -97, e])
    goal(s, [e * 16, -121, (-e * Math.PI) / 2])
  }
  for (const [x, z] of [[-6, -118], [4, -124], [9, -116]] as const) cow(s, [x, z, x])
  s.add({ name: 'Match ball', cover: 'street', value: 260, nature: 'loose', at: [0, 0.3, -121], mass: 2, bounce: 0.9, shapes: [{ kind: 'ball', r: 0.28 }], object: prototype('football', (b) => { b.ball(0.28, 0, 0, 0, 0xf5f2ea, LOOK.gloss); for (let i = 0; i < 8; i++) b.ball(0.09, Math.sin(i * 2.4) * 0.21, -0.2 + i * 0.057, Math.cos(i * 2.4) * 0.21, 0x2b2c38, LOOK.gloss) }) })
  for (let i = 0; i < 9; i++) cone(s, [-12 + i * 3, 65.4 + (i % 2) * 3.4])
  // the office kitchen, on the roof
  s.add({ name: 'Filing cabinet', cover: 'street', value: 260, nature: 'loose', at: [5.6, 15.75, 56], ry: -0.3, mass: 40, shapes: [{ kind: 'box', half: [0.25, 0.7, 0.32] }], debris: { bit: 'paper', color: [0xf5efe0], n: 40 }, onKnock: (t) => s.sound.play('paper', { at: t.body.translation() }), object: prototype('cabinet', (b) => { b.box(0.5, 1.4, 0.65, 0, 0, 0, 0x7f8a99, LOOK.paint, 0.03); for (let i = 0; i < 3; i++) b.box(0.42, 0.4, 0.03, 0, -0.44 + i * 0.45, -0.33, 0x98a3b2, LOOK.paint, 0.02) }) })
}
