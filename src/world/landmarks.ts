import { BASIN_Z, BEAK } from './basin.ts'
import * as THREE from 'three'
import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { notice } from '../gfx/signs.ts'
import { board } from './signage.ts'
import type { Shape, Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { KERB } from './ground.ts'
import { boardroomAbove, FLIGHT, HALL_END, wellOf } from './interiors.ts'
import { PLANS } from './plans.ts'
import { baysOf } from './facade.ts'

/** Third floor, no walls worth mentioning. The floors above and below are ordinary buildings (see `town.ts`): glass at both ends and a day's work in between. */
export function office(s: Site): void {
  const spec = PLANS.find(boardroomAbove)
  if (!spec) throw new Error('No office below the boardroom')
  const { cols, floors } = baysOf(spec), well = wellOf(spec, cols, floors)
  if (!well) throw new Error('No stairs to the boardroom')
  const b = s.scenery, { x, w, d, z: z0, h: lo } = spec, z1 = z0 - d, hi = 13
  const trim = 0xefe0c4
  const carpet = (left: number, right: number, start: number, end: number): void => {
    b.box(right - left, 0.04, end - start, x + (left + right) / 2, lo + 0.1, z0 - (start + end) / 2, 0x5f8f9a, LOOK.matte, 0)
  }
  carpet(-w / 2, w / 2, 0, HALL_END)
  carpet(-w / 2, well.x - FLIGHT, HALL_END, d)
  carpet(well.x + FLIGHT, w / 2, HALL_END, d)
  carpet(well.x - FLIGHT, well.x + FLIGHT, well.end, d)
  for (const [px, pz] of [[-w / 2 + 0.4, z0 - 0.4], [w / 2 - 0.4, z0 - 0.4], [-w / 2 + 0.4, z1 + 0.4], [w / 2 - 0.4, z1 + 0.4], [w / 2 - 0.4, (z0 + z1) / 2]] as const) {
    b.box(0.7, hi - lo, 0.7, x + px, (lo + hi) / 2, pz, trim, LOOK.plaster, 0.08)
    s.add({ name: 'Load-bearing column', cover: 'building', value: 450, nature: 'fixed', at: [x + px, (lo + hi) / 2, pz], shapes: [{ kind: 'box', half: [0.35, (hi - lo) / 2, 0.35] }], debris: { bit: 'crumb', color: [trim], n: 14 } })
  }
  const gh = hi - lo - 0.5, gy = (lo + hi) / 2
  for (let i = 0; i < 4; i++) {
    const gx = x - w / 2 + 1.7 + i * 3.52
    for (const z of [z0 - 0.2, z1 + 0.2]) {
      s.pane({ name: 'Boardroom glazing', value: 380, w: 3.3, h: gh, at: [gx, gy, z], ry: 0 })
      if (i) b.box(0.12, gh, 0.14, gx - 1.76, gy, z, 0x3a4a5f, LOOK.metal, 0.02)
    }
  }
  for (let i = 0; i < 6; i++) {
    const gz = z0 - 2.3 - i * 3.85
    for (const e of [-1, 1]) s.pane({ name: 'Boardroom glazing', value: 380, w: 3.6, h: gh, at: [x + e * (w / 2 - 0.2), gy, gz], ry: Math.PI / 2 })
  }
  board(s, { name: 'Head office sign', lines: ['CLOD MUTUAL', 'REGIONAL HEAD OFFICE'], w: 9, h: 1.7, bg: '#24345c', ink: '#f6ecd2', at: [x, 21.7, z0 + 0.3] })

  // furniture, all of it loose
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
    const dx = x + (c === 0 && r === 1 ? -5.42 : -3.8 + c * 3.8), dz = z0 - 4 - r * 5.2 - (r === 2 ? 0.68 : 0), y = lo + 0.12
    s.add({
      name: 'Desk of a colleague', cover: 'street', value: 240, nature: 'loose', at: [dx, y + 0.4, dz], ry: r % 2 ? Math.PI : 0, mass: 26,
      shapes: [{ kind: 'box', half: [0.8, 0.38, 0.4] }, { kind: 'box', half: [0.3, 0.22, 0.12], at: [0, 0.6, -0.1] }], debris: { bit: 'paper', color: [0xf5efe0, 0xe8e0cc, 0xf5d9c0], n: 22 },
      object: prototype('desk', (b2) => {
        b2.box(1.6, 0.07, 0.8, 0, 0.35, 0, 0xc98f5a, LOOK.wood, 0.025)
        for (const e of [-1, 1]) b2.box(0.38, 0.68, 0.7, e * 0.56, -0.02, 0, 0x7f8a99, LOOK.paint, 0.03)
        b2.box(0.5, 0.4, 0.36, 0, 0.6, -0.12, 0xd9cdb5, LOOK.paint, 0.06)
        b2.box(0.38, 0.28, 0.02, 0, 0.61, 0.065, 0x2f5f5f, LOOK.glow, 0.02)
        b2.box(0.5, 0.04, 0.17, 0, 0.41, 0.24, 0xd9cdb5, LOOK.paint, 0.015)
        for (let i = 0; i < 5; i++) b2.box(0.24, 0.025, 0.32, 0.55, 0.4 + i * 0.027, 0.05, 0xf5efe0, LOOK.matte, 0, { ry: i * 0.13 })
        b2.cyl(0.05, 0.045, 0.1, -0.52, 0.44, 0.12, 0xcf3a2f, LOOK.gloss, 10)
      }),
    })
    s.add({
      name: 'Swivel chair', cover: 'street', value: 110, nature: 'loose', at: [dx, y + 0.5, dz + (r % 2 ? -0.95 : 0.95)], ry: r % 2 ? 0 : Math.PI, mass: 7, friction: 0.15,
      shapes: [{ kind: 'post', r: 0.26, h: 0.96 }], object: prototype('swivel', (b2) => {
        b2.box(0.5, 0.1, 0.48, 0, 0, 0, 0x3f6f8f, LOOK.matte, 0.05)
        b2.box(0.46, 0.52, 0.09, 0, 0.36, -0.25, 0x3f6f8f, LOOK.matte, 0.05)
        b2.cyl(0.04, 0.04, 0.35, 0, -0.22, 0, 0x4b4e5e, LOOK.metal, 8)
        for (let i = 0; i < 5; i++) b2.box(0.05, 0.05, 0.27, Math.sin(i * 1.257) * 0.13, -0.41, Math.cos(i * 1.257) * 0.13, 0x33354a, LOOK.metal, 0.015, { ry: i * 1.257 })
      }),
    })
  }
  s.add({
    name: 'Water cooler', cover: 'street', value: 260, nature: 'loose', at: [x - 5.8, lo + 0.82, z0 - 6.5], mass: 18, shapes: [{ kind: 'post', r: 0.22, h: 1.4 }], debris: { bit: 'crumb', color: [0x8fc6d8, 0xd5eef2], n: 26 },
    object: prototype('cooler', (b2) => b2.box(0.4, 0.95, 0.4, 0, -0.22, 0, 0xe8e4d8, LOOK.paint, 0.04).cyl(0.17, 0.17, 0.42, 0, 0.48, 0, 0x8fc6d8, LOOK.gloss, 16)),
  })
  s.physics.addZone({ name: 'office in', onEnter: () => s.events.mark('office in') }, [x, gy, z0 - 3], [w / 2, gh / 2, 0.5])
  s.physics.addZone({ name: 'office out', onEnter: () => { if (s.events.marked('office in')) s.events.mark('office') } }, [x, gy, z1 - 1], [w / 2, gh / 2, 0.5])
}

export function doughnutShop(s: Site): void {
  const b = s.scenery, x = 16.2, w = 14, z0 = -14.2, z1 = -38, zc = (z0 + z1) / 2, h = 6.2, cream = 0xf5e2c2
  b.box(w + 0.6, 0.5, z0 - z1 + 0.6, x, h, zc, cream, LOOK.gloss, 0.2)
  for (let i = 0; i < 24; i++) b.ball(0.36, x - w / 2 - 0.25, h - 0.35 - (i % 3) * 0.14, z0 - 0.5 - i, cream, LOOK.gloss, { s: [0.6, 1.3, 1.35] })
  const lettering = { name: 'Doughnut sign', lines: ['GLAZED & CONFUSED'], w: 11, bg: '#7a2f3f', ink: '#ffe9c4', trade: 'doughnuts' } as const
  board(s, { ...lettering, h: 1.2, at: [x - w / 2 - 0.2, 4.6, zc], ry: -Math.PI / 2 })
  board(s, { ...lettering, h: 1.3, at: [x, 4.6, z0 + 0.2] })

  // the ring itself: collision and picture share the same torus
  const y = h + 4.7, z = -23, R = 3.05, r = 1.2
  const cake = new THREE.TorusGeometry(R, r, 14, 34)
  s.add({ name: 'Giant doughnut', cover: 'food', value: 1400, nature: 'fixed', at: [x - 1, y, z], bounce: 0.75, shapes: [{ kind: 'mesh', geometry: cake }], debris: { bit: 'crumb', color: [0xf08aa5, 0xd99a55, 0xf2c23a, 0x5fb0c0], n: 40 }, onKnock: (t) => s.sound.play('boing', { at: t.body.translation() }) })
  b.put(cake.clone(), 0xd99a55, LOOK.matte, x - 1, y, z)
  const icing = new THREE.TorusGeometry(R, r * 1.04, 14, 60, Math.PI * 2)
  const p = icing.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), a = Math.atan2(py, px)
    const drip = 0.12 + Math.sin(a * 9) * 0.18 + Math.sin(a * 5 + 1) * 0.15
    if (pz < drip) p.setXYZ(i, px, py, Math.max(pz, 0) * 0.4)
    if (pz < drip) {
      const k = Math.hypot(px, py), q = R + (k - R) * 0.86
      p.setXY(i, (px / k) * q, (py / k) * q)
    }
  }
  icing.computeVertexNormals()
  b.put(icing, 0xf08aa5, LOOK.gloss, x - 1, y, z + 0.05)
  for (let i = 0; i < 80; i++) {
    const a = i * 2.39996, u = (s.rng() - 0.5) * 1.9, rr = R + Math.sin(u) * r * 1.06
    b.put(new THREE.CapsuleGeometry(0.065, 0.24, 3, 6), s.rng.pick([0xf2c23a, 0x5fb0c0, 0xf5efe0, 0xcf3a2f, 0x7fae4a]), LOOK.gloss, x - 1 + Math.cos(a) * rr, y + Math.sin(a) * rr, z + 0.06 + Math.cos(u) * r * 1.05, { rz: s.rng() * 3, rx: 0.2 })
  }
  for (const e of [-1, 1]) b.pipe([[x - 1 + e * 2.4, h, z], [x - 1 + e * 2, h + 1.2, z]], 0.16, 0x7f8a99, LOOK.metal, 3)
  s.physics.addZone({ name: 'doughnut', onEnter: () => s.events.mark('doughnut') }, [x - 1, y, z], [1.05, 1.05, 0.12])
}

export function fountain(s: Site): Thing {
  const b = s.scenery, x = 0, z = BASIN_Z
  b.spin([[4.6, 0], [4.7, 0.6], [4.5, 0.75], [4.15, 0.72], [4.1, 0.3], [0, 0.3]], x, KERB, z, 0xe0cdb0, LOOK.plaster, 36)
  b.spin([[4.7, 0.02], [4.76, 0.09], [4.74, 0.17], [4.6, 0.21]], x, KERB, z, 0xab8a72, LOOK.plaster, 48)
  b.spin([[4.69, 0.47], [4.73, 0.51], [4.73, 0.57], [4.68, 0.59]], x, KERB, z, 0x977b61, LOOK.metal, 48)
  b.spin([[4.7, 0.58], [4.77, 0.65], [4.75, 0.73], [4.66, 0.78], [4.19, 0.78], [4.12, 0.7], [4.12, 0.49]], x, KERB, z, 0xe6d6c1, LOOK.plaster, 48)
  s.add({
    name: 'Fountain', cover: 'street', value: 420, nature: 'fixed', at: [x, KERB, z], shapes: [...Array.from({ length: 12 }, (_, i) => ({ kind: 'box' as const, half: [1.22, 0.38, 0.24] as const, at: [Math.sin(i * 0.5236) * 4.4, 0.38, Math.cos(i * 0.5236) * 4.4] as const, ry: i * 0.5236 })), { kind: 'post', r: 4.2, h: 0.4, at: [0, 0.2, 0] }],
    debris: { bit: 'crumb', color: [0x8fd5da, 0xd5f2f2], n: 34 },
  })
  // A water-stained plinth and a bronze collar under the statue.
  b.spin([[1.21, .38], [1.21, .645], [1.14, .69], [1.09, .804], [1.14, .85], [1.13, .927], [0, .927]], x, KERB, z, 0x76918b, LOOK.plaster, 36)
  b.spin([[1.22, .53], [1.22, .61], [1.2, .628]], x, KERB, z, 0x36545c, LOOK.matte, 36)
  b.spin([[1.145, .822], [1.18, .846], [1.18, .891], [1.12, .918]], x, KERB, z, 0xb48643, LOOK.metal, 36)
  // Where the water comes from. Spout does the rest.
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    b.spin([[.154, .47], [.15, .598], [.103, .637], [.086, .708], [.052, .708], [.04, .602]], x + Math.sin(a) * 3.75, KERB, z + Math.cos(a) * 3.75, 0x839d9c, LOOK.metal, 10)
  }
  return s.add({
    name: 'Municipal duck', cover: 'street', value: 1600, nature: 'fixed', at: [x, KERB + 2.1, z], ry: BEAK, mark: 'duck', bounce: 0.7, spring: 1, shapes: [{ kind: 'ball', r: 1.85 }, { kind: 'ball', r: 1.05, at: [0, 2.05, 0.75] }],
    debris: { bit: 'crumb', color: [0x8fd5da, 0xf2c23a], n: 20 }, onKnock: (t) => s.sound.play('boing', { at: t.body.translation() }),
    object: prototype('duck', (b2) => {
      b2.ball(1.8, 0, -0.1, -0.1, 0xf2bf33, LOOK.gloss, { s: [0.95, 0.82, 1.15] })
      b2.put(new THREE.ConeGeometry(0.7, 1.3, 14), 0xf2bf33, LOOK.gloss, 0, 0.75, -1.9, { rx: -0.9 })
      b2.ball(1.08, 0, 2, 0.75, 0xf2bf33, LOOK.gloss)
      b2.ball(0.54, 0, 1.75, 1.85, 0xbc481c, LOOK.gloss, { s: [1.13, 0.21, 1] })
      b2.ball(0.55, 0, 1.87, 1.85, 0xf58226, LOOK.gloss, { s: [1.2, 0.28, 1.04] })
      for (const e of [-1, 1]) {
        b2.ball(0.24, e * 0.5, 2.3, 1.58, 0xf5efe0, LOOK.gloss, { s: [0.8, 1.2, 0.6] })
        b2.ball(0.13, e * 0.52, 2.3, 1.72, 0x1d1b2b, LOOK.gloss)
        b2.ball(0.04, e * 0.52 - 0.037, 2.35, 1.85, 0xfffcec, LOOK.lamp)
        b2.ball(0.035, e * 0.21, 2, 2.04, 0x973822, LOOK.matte, { s: [1, 0.5, 1.4] })
        b2.ball(0.95, e * 1.45, 0.1, -0.35, 0xe5ac22, LOOK.gloss, { s: [0.38, 0.65, 1.2], rx: 0.25 })
      }
      b2.ring(0.98, 0.05, 0, 2, 0.75, 0xd9a01f, LOOK.gloss, { ry: Math.PI / 2 }, 30)
    }),
  })
}

/** Paper welcome sign right across the avenue. */
export function banner(s: Site): void {
  const y = 11.2, z = 3, g = new THREE.Group()
  const lines = ['LOWER PREMIUM', 'WELCOMES CAREFUL VISITORS'], { face: show, write } = notice(lines, 15, 3.4, { bg: '#f6ecd2', ink: '#cf3a2f', border: '#24345c', res: 100 }), face = show()
  const back = new THREE.Mesh(face.geometry, new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.9 }))
  back.rotation.y = Math.PI
  face.castShadow = true
  s.board('Welcome banner', lines, [0, y, z], write)
  g.add(face, back)
  s.add({ name: 'Welcome banner', cover: 'street', value: 380, nature: 'glass', at: [0, y, z], shapes: [{ kind: 'box', half: [7.5, 1.7, 0.2] }], object: g, debris: { bit: 'paper', color: [0xf6ecd2, 0xcf3a2f, 0xf6ecd2], n: 50 } })
  for (const e of [-1, 1]) s.scenery.pipe([[e * 7.5, y + e * 0 + 1.6, z], [e * 9.1, y + 1.9, z]], 0.03, 0x4b4e5e, LOOK.metal, 3)
}

export const CRANE = { x: 5.2, z: 26, hook: 15.2 } as const
/** The crane. What hangs from it, and who is holding the other end, is in `life/hoist.ts`. */
export function crane(s: Site): void {
  const b = s.scenery, { x, z, hook } = CRANE
  b.box(8.4, 0.35, 0.35, x + 3, hook + 0.3, z, 0xe8b23c, LOOK.paint, 0.05)
  b.pipe([[x + 6.6, hook + 0.3, z], [x + 4.4, hook + 2.6, z], [x - 1, hook + 0.4, z]], 0.05, 0x4b4e5e, LOOK.metal, 6)
  b.ring(0.2, 0.05, x, hook, z, 0x4b4e5e, LOOK.metal)
}

export const CASTLE = { x: 22, z: -85.5, ry: -0.35 } as const
export function bouncyCastle(s: Site, x: number, z: number, ry: number): void {
  const corners = [-3.8, 3.8].flatMap(u => [-3.8, 3.8].map(v => [u, v] as const)), turrets: Shape[] = []
  for (const [u, v] of corners) {
    const points = Array.from({ length: 12 }, (_, i) => new THREE.Vector3(u + Math.cos(i * Math.PI / 6) * 0.95, 4.4, v + Math.sin(i * Math.PI / 6) * 0.95))
    points.push(new THREE.Vector3(u, 6.1, v))
    turrets.push({ kind: 'post', r: 0.75, h: 4.4, at: [u, 2.2, v] }, { kind: 'hull', points }, { kind: 'ball', r: 0.2, at: [u, 6.05, v] })
  }
  s.add({
    name: 'Bouncy castle', cover: 'street', value: 650, nature: 'fixed', at: [x, KERB, z], ry, bounce: 0.7, spring: 0.95, friction: 0.3, onKnock: (t) => s.sound.play('boing', { at: t.body.translation() }), debris: { bit: 'puff', color: [0xf0a8b8, 0x8fd0c0], n: 8 },
    shapes: [...turrets, { kind: 'box', half: [4, 0.5, 4], at: [0, 0.5, 0] }, { kind: 'box', half: [4, 1.6, 0.5], at: [0, 2, -3.6] }, { kind: 'box', half: [0.5, 1.2, 4], at: [-3.6, 1.6, 0] }, { kind: 'box', half: [0.5, 1.2, 4], at: [3.6, 1.6, 0] }],
    object: prototype('castle', (b) => {
      const A = 0xe8707f, B = 0x5fb8a8, C = 0xf2c23a
      for (let i = 0; i < 8; i++) b.put(new THREE.CapsuleGeometry(0.52, 7.2, 5, 12), i % 2 ? A : C, LOOK.gloss, -3.6 + i * 1.03, 0.5, 0, { rx: Math.PI / 2 })
      for (let i = 0; i < 4; i++) {
        b.put(new THREE.CapsuleGeometry(0.5, 7, 5, 12), i % 2 ? B : A, LOOK.gloss, 0, 1.3 + i * 0.7, -3.7, { rz: Math.PI / 2 })
        if (i < 3) for (const e of [-1, 1]) b.put(new THREE.CapsuleGeometry(0.45, 7, 5, 12), i % 2 ? A : B, LOOK.gloss, e * 3.7, 1.2 + i * 0.65, 0, { rx: Math.PI / 2 })
      }
      for (const [u, v] of corners) {
        b.put(new THREE.CapsuleGeometry(0.75, 3.4, 6, 16), B, LOOK.gloss, u, 2.2, v)
        b.put(new THREE.ConeGeometry(0.95, 1.6, 16), A, LOOK.gloss, u, 5.2, v)
        b.ball(0.2, u, 6.05, v, C, LOOK.gloss)
      }
    }),
  })
}

/** Signs and notices for the two buildings that should not be open. All of it bolted on, none of it well. */
export function condemned(s: Site): void {
  const letters = [...'HOTEL'].flatMap((l, i) => board(s, { name: 'Neon letter', lines: [l], w: 1.9, h: 1.9, bg: i % 2 ? '#b8322f' : '#d9493f', ink: '#ffe9b0', at: [26.9, 21.2 - i * 2.15, -13.2], ry: Math.PI / 2, value: 160 }))
  s.signs.push({ building: 'Hotel Precarious', things: [...letters, ...board(s, { name: 'Hotel sign', lines: ['PRECARIOUS', 'VACANCIES: ALL'], w: 7.4, h: 1.7, bg: '#24345c', ink: '#ffe9b0', at: [34.4, 5.1, -14.05], value: 400 })] })
  s.signs.push({ building: 'Flatpack Court', things: board(s, { name: 'Flatpack Court sign', lines: ['FLATPACK COURT', 'SOME PARTS LEFT OVER'], w: 8, h: 1.7, bg: '#2f5f7f', ink: '#ffe08a', at: [-33.5, 5.1, -14.05], value: 400 }) })
  for (const x of [27, 40, -40.4, -27]) board(s, { name: 'Demolition notice', lines: ['CONDEMNED', 'MIND YOUR HEAD'], w: 2, h: 1.1, bg: '#f2c23a', ink: '#22283a', at: [x, 1.95, -12.7], legs: 0.9, value: 140 })
}
