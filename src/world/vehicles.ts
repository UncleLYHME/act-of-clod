import * as THREE from 'three'
import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { ThingSpec } from '../physics/thing.ts'
import type { Cabin, Pane } from './cabins.ts'
import type { Site } from './context.ts'

function wheel(b: Batch, x: number, y: number, z: number, r: number): void {
  b.cyl(r, r, 0.24, x, y, z, 0x2b2c38, LOOK.rubber, 16, { rz: Math.PI / 2 })
  b.cyl(r * 0.58, r * 0.58, 0.26, x, y, z, 0xd0ccc0, LOOK.metal, 12, { rz: Math.PI / 2 })
  b.cyl(r * 0.2, r * 0.2, 0.28, x, y, z, 0x4b4e5e, LOOK.metal, 8, { rz: Math.PI / 2 })
}

const DARK = 0x3b3d4e, SEAT = 0x75607a
/** Triangle of bodywork between a window and a screen that leans, in the plane of the side it is on. */
function gusset(b: Batch, x: number, low: number, high: number, from: number, to: number, color: number): void {
  const s = new THREE.Shape([new THREE.Vector2(-from, low), new THREE.Vector2(-to, low), new THREE.Vector2(-from, high)])
  b.put(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }).translate(0, 0, -0.03), color, LOOK.gloss, x, 0, 0, { ry: Math.PI / 2 })
}
/** Steering wheel and seat backs. The laps are below the windows, where nobody can see there are none. */
function inside(b: Batch, o: { floor: number; from: number; to: number; w: number; wheel: readonly [number, number, number]; seats: readonly (readonly [x: number, z: number, w: number])[] }): void {
  const { floor: y } = o
  b.box(o.w, 0.04, o.to - o.from, 0, y + 0.01, (o.from + o.to) / 2, DARK, LOOK.matte, 0)
  b.box(o.w - 0.08, 0.13, 0.2, 0, y + 0.08, o.to - 0.13, 0x3a3c4a, LOOK.matte, 0.04)
  b.ring(0.125, 0.022, ...o.wheel, 0x1d1b2b, LOOK.rubber, { rx: -0.5 }, 14)
  for (const [x, z, w] of o.seats) {
    b.box(w, 0.4, 0.12, x, y + 0.2, z, SEAT, LOOK.matte, 0.05)
    if (w < 1) b.box(0.24, 0.15, 0.09, x, y + 0.46, z, SEAT, LOOK.matte, 0.04)
  }
}

/** Toy hatchback, nose towards +z. */
function hatch(b: Batch, color: number, taxi: boolean): void {
  b.box(1.75, 0.62, 3.5, 0, 0, 0, color, LOOK.gloss, 0.22)
  b.box(1.56, 0.12, 1.5, 0, 1.02, -0.35, color, LOOK.gloss, 0.06)
  b.box(1.85, 0.2, 3.62, 0, -0.27, 0, 0x4b4e5e, LOOK.rubber, 0.08)
  inside(b, { floor: 0.31, from: -1.24, to: 0.62, w: 1.46, wheel: [0.36, 0.5, 0.3], seats: [[0.36, -0.3, 0.5], [-0.36, -0.3, 0.5], [0, -1.02, 1.3]] })
  for (const e of [-1, 1]) {
    b.box(0.09, 0.74, 0.08, e * 0.72, 0.64, 0.51, color, LOOK.gloss, 0.02, { rx: -0.427 })
    b.box(0.09, 0.72, 0.1, e * 0.72, 0.64, -1.17, color, LOOK.gloss, 0.02, { rx: 0.322 })
    b.box(0.07, 0.68, 0.11, e * 0.745, 0.64, -0.34, color, LOOK.gloss, 0.02)
    gusset(b, e * 0.745, 0.3, 0.97, 0.36, 0.66, color)
    gusset(b, e * 0.745, 0.3, 0.97, -1.06, -1.28, color)
    for (const z of [-1.08, 1.12]) {
      b.cyl(0.42, 0.42, 0.1, e * 0.86, -0.22, z, 0x2b2c38, LOOK.rubber, 16, { rz: Math.PI / 2 })
      wheel(b, e * 0.82, -0.34, z, 0.34)
    }
    b.ball(0.17, e * 0.57, 0.05, 1.72, 0xfff0c4, LOOK.lamp, { s: [1, 1, 0.45] })
    b.box(0.3, 0.13, 0.06, e * 0.58, 0.05, -1.75, 0xcf3a2f, LOOK.glow, 0.03)
    b.box(0.14, 0.14, 0.2, e * 0.95, 0.36, 0.55, color, LOOK.gloss, 0.05)
    b.box(0.03, 0.05, 0.2, e * 0.885, 0.14, -0.15, 0xd0ccc0, LOOK.metal, 0.01)
  }
  b.box(0.75, 0.15, 0.05, 0, -0.06, 1.76, 0x2b2c38, LOOK.metal, 0.02)
  b.box(0.5, 0.13, 0.03, 0, -0.24, 1.82, 0xf0ead8, LOOK.paint, 0.01)
  if (taxi) {
    b.box(0.72, 0.2, 0.26, 0, 1.17, -0.3, 0xfff0c4, LOOK.glow, 0.05)
    for (let i = 0; i < 12; i++) for (const e of [-1, 1]) b.box(0.02, 0.09, 0.14, e * 0.885, 0.02 + (i % 2) * 0.09, -0.8 + i * 0.14, i % 2 ? 0x2b2c38 : 0xf0ead8, LOOK.paint, 0)
  } else if (color === 0x5f9a8a) {
    // somebody is moving house
    b.box(0.9, 0.34, 1.2, 0, 1.24, -0.3, 0x8a5227, LOOK.wood, 0.05)
    b.box(0.6, 0.26, 0.8, 0.1, 1.53, -0.3, 0xcf8a5a, LOOK.paint, 0.05, { ry: 0.2 })
  }
}
const SIDE = Math.PI / 2
const HATCH: Cabin = {
  size: 0.85,
  panes: [
    { at: [0, 0.64, 0.51], w: 1.36, h: 0.72, ry: 0, lean: 0.427, screen: true }, { at: [0, 0.64, -1.17], w: 1.36, h: 0.69, ry: Math.PI, lean: 0.322 },
    ...[-1, 1].flatMap((e): Pane[] => [{ at: [e * 0.75, 0.64, 0.035], w: 0.65, h: 0.66, ry: e * SIDE }, { at: [e * 0.75, 0.64, -0.73], w: 0.67, h: 0.66, ry: e * SIDE }]),
  ],
  seats: [{ at: [0.36, 0.2, -0.06], drives: true }, { at: [-0.36, 0.2, -0.06] }, { at: [0.36, 0.2, -0.76] }, { at: [-0.36, 0.2, -0.76] }],
}

function van(b: Batch, color: number, band: number): void {
  b.box(1.95, 1.75, 2.7, 0, 0.5, -0.55, color, LOOK.gloss, 0.16)
  b.box(1.9, 1.05, 1.4, 0, 0.12, 1.25, color, LOOK.gloss, 0.24)
  b.box(1.86, 0.12, 0.8, 0, 1.31, 1.04, color, LOOK.gloss, 0.05)
  inside(b, { floor: 0.645, from: 0.78, to: 1.76, w: 1.66, wheel: [0.42, 0.85, 1.4], seats: [[0.42, 0.88, 0.52], [-0.42, 0.88, 0.52]] })
  b.box(1.99, 0.34, 2.72, 0, 0.25, -0.55, band, LOOK.paint, 0.04)
  b.box(2, 0.2, 4.1, 0, -0.4, 0, 0x4b4e5e, LOOK.rubber, 0.08)
  for (const e of [-1, 1]) {
    b.box(0.09, 0.72, 0.08, e * 0.86, 0.947, 1.6, color, LOOK.gloss, 0.02, { rx: -0.537 })
    gusset(b, e * 0.885, 0.62, 1.25, 1.42, 1.78, color)
    for (const z of [-1.25, 1.25]) wheel(b, e * 0.88, -0.45, z, 0.38)
    b.ball(0.17, e * 0.65, 0, 1.94, 0xfff0c4, LOOK.lamp, { s: [1, 1, 0.45] })
  }
}
const CAB: Cabin = {
  size: 0.8,
  panes: [{ at: [0, 0.947, 1.6], w: 1.64, h: 0.7, ry: 0, lean: 0.537, screen: true }, ...[-1, 1].map((e): Pane => ({ at: [e * 0.89, 0.947, 1.11], w: 0.62, h: 0.61, ry: e * SIDE }))],
  seats: [{ at: [0.42, 0.54, 1.08], drives: true }, { at: [-0.42, 0.54, 1.08] }],
}

export const CAR_COLORS = [0xd9583f, 0x3f7f9f, 0x5f9a8a, 0xe0c9a0, 0x7a5f8f] as const

export function carSpec(at: readonly [number, number, number], ry: number, color: number, taxi = false): ThingSpec {
  return {
    name: taxi ? 'Taxi (meter running)' : 'Family hatchback', cover: 'motor', value: taxi ? 1500 : 1200, nature: 'loose', at: [at[0], at[1] + 0.68, at[2]], ry, mass: 340, bounce: 0.3, friction: 0.5,
    shapes: [{ kind: 'box', half: [0.87, 0.42, 1.75], at: [0, -0.1, 0] }, { kind: 'box', half: [0.76, 0.4, 0.92], at: [0, 0.68, -0.33] }], cabin: HATCH,
    debris: { bit: 'shard', color: [0xbfe3ea, color, 0xd0ccc0], n: 16 }, object: prototype(`car${color}${taxi}`, (b) => hatch(b, color, taxi)),
  }
}

export function vanSpec(at: readonly [number, number, number], ry: number, o: { name: string; color: number; band: number; value: number }): ThingSpec {
  return {
    name: o.name, cover: 'motor', value: o.value, nature: 'loose', at: [at[0], at[1] + 0.83, at[2]], ry, mass: 520, bounce: 0.25, friction: 0.5,
    shapes: [{ kind: 'box', half: [0.97, 0.92, 1.35], at: [0, 0.44, -0.55] }, { kind: 'box', half: [0.94, 0.6, 0.7], at: [0, 0.1, 1.25] }, { kind: 'box', half: [0.9, 0.34, 0.42], at: [0, 1.02, 1.16] }], cabin: CAB,
    debris: { bit: 'crumb', color: [o.color, o.band, 0xd0ccc0], n: 14 }, object: prototype(`van${o.color}`, (b) => van(b, o.color, o.band)),
  }
}

/** Parked where nobody sensible would park it. */
export function fireworksVan(s: Site, at: readonly [number, number, number], ry: number): void {
  const object = prototype('fireworks', (b) => {
    van(b, 0x3f3a7a, 0xe8b23c)
    b.box(2, 0.12, 2.6, 0, 1.44, -0.55, 0x2b2c38, LOOK.paint, 0.03)
    for (let i = 0; i < 9; i++) {
      const x = -0.72 + (i % 3) * 0.72, z = -1.45 + Math.floor(i / 3) * 0.85, c = [0xcf3a2f, 0xe8b23c, 0x3f8f8a][(i + Math.floor(i / 3)) % 3] ?? 0
      b.cyl(0.16, 0.16, 0.95, x, 1.95, z, c, LOOK.paint, 12)
      b.cyl(0.165, 0.165, 0.16, x, 1.85, z, 0xf0ead8, LOOK.paint, 12)
      b.cyl(0, 0.23, 0.42, x, 2.6, z, 0xf0ead8, LOOK.paint, 12)
    }
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) b.put(new THREE.TetrahedronGeometry(0.2), 0xe8b23c, LOOK.glow, e * 0.99, 0.82, -1.4 + i * 0.75, { s: [0.15, 1, 1] })
  })
  s.add({
    ...vanSpec(at, ry, { name: 'Fireworks van', color: 0x3f3a7a, band: 0xe8b23c, value: 2600 }), object, cover: 'hazard', nature: 'bolted', grip: 60, touchy: 7,
    onKnock: (t) => {
      s.events.mark('fireworks')
      s.events.explode(new THREE.Vector3().copy(t.body.translation() as THREE.Vector3), 1)
    },
  })
}

export const TRAM: Cabin = {
  size: 0.98,
  panes: [
    ...[0, Math.PI].map((ry): Pane => ({ at: [0, 0.57, ry ? -5.2 : 5.2], w: 2.06, h: 0.94, ry, screen: true })),
    ...[-1, 1].flatMap((e) => Array.from({ length: 8 }, (_, i): Pane => ({ at: [e * 1.13, 0.57, (i - 3.5) * 1.16], w: 1.02, h: 0.94, ry: e * SIDE }))),
  ],
  seats: [{ at: [0, 0.04, 4.5], drives: true }, { at: [0.6, 0.04, 2.6] }, { at: [-0.6, 0.04, 1.5] }, { at: [0.6, 0.04, 0.3] }, { at: [-0.6, 0.04, -0.8] }, { at: [0.6, 0.04, -2] }, { at: [-0.6, 0.04, -3.1] }],
  crew: { odds: [1, 0.8, 0.8, 0.7, 0.8, 0.7, 0.8], order: {} },
}
export function tramBody(b: Batch): void {
  b.box(2.3, 1.16, 10.5, 0, -0.47, 0, 0xc9432f, LOOK.gloss, 0.26)
  b.box(2.3, 0.32, 10.5, 0, 1.17, 0, 0xc9432f, LOOK.gloss, 0.14)
  b.box(2.1, 0.04, 10.1, 0, 0.12, 0, DARK, LOOK.matte, 0)
  b.box(2.4, 0.24, 10.3, 0, -0.35, 0, 0xf0e2c0, LOOK.paint, 0.06)
  b.box(2.42, 0.2, 10.4, 0, 1.2, 0, 0xf0e2c0, LOOK.paint, 0.08)
  b.box(1.7, 0.3, 8.6, 0, 1.45, 0, 0xb7b0a5, LOOK.metal, 0.1)
  for (let i = -4; i <= 4; i++) for (const e of [-1, 1]) b.box(0.08, 0.98, 0.16, e * 1.12, 0.55, i * 1.16, 0xc9432f, LOOK.gloss, 0.02)
  for (const { at: [x,, z] } of TRAM.seats) b.box(0.62, 0.5, 0.1, x, 0.36, z - 0.26, SEAT, LOOK.matte, 0.04)
  for (const e of [-1, 1]) {
    for (const x of [-1, 1]) b.box(0.1, 0.98, 0.5, x * 1.06, 0.55, e * 4.9, 0xc9432f, LOOK.gloss, 0.03)
    b.box(1.1, 0.26, 0.1, 0, 1.26, e * 5.25, 0xfff0c4, LOOK.glow, 0.04)
    for (const x of [-0.75, 0.75]) b.ball(0.17, x, -0.45, e * 5.24, 0xfff0c4, LOOK.lamp, { s: [1, 1, 0.5] })
    for (const z of [2.6, 3.8]) wheel(b, 0.8, -1.12, e * z, 0.3)
    for (const z of [2.6, 3.8]) wheel(b, -0.8, -1.12, e * z, 0.3)
    b.box(2.1, 0.4, 3, 0, -1.1, e * 3.2, 0x3a3c4a, LOOK.rubber, 0.08)
  }
  b.pipe([[-0.5, 1.6, -0.8], [0, 2.2, 0], [-0.5, 2.8, 0.8]], 0.04, 0x3a3c4a, LOOK.metal, 6)
  b.box(1.5, 0.05, 0.1, -0.3, 2.82, 0.8, 0x3a3c4a, LOOK.metal, 0.02)
}
