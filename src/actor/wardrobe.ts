import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Part } from '../rules/claim.ts'
import type { Slot } from '../rules/catalogue.ts'
import type { Worn } from '../rules/shop.ts'
import type { Outfit } from './outfits.ts'

const UP = { rx: Math.PI / 2 }

const EYE = { x: 0.09, y: 0.045, z: 0.268 }

export interface Garment {
  part: Part
  slot: Slot
  mesh: THREE.Mesh
}
/** How much further out armour is than a shirt. Whatever goes on the back has to go round it. */
const BULK: Record<string, number> = { plate: 0.07, bubble: 0.07, cardboard: 0.05, hivis: 0.02, knit: 0.03, mat: 0.08, boiler: 0.055, door: 0.045 }

/** Everything else that can be bought, by the body part it is fixed to. */
export function accessories(w: Worn, o: Outfit): Garment[] {
  const out: Garment[] = []
  let slot: Slot = 'eyes'
  // small hats sit on top of big hair
  const bulk = BULK[w.body ?? ''] ?? 0
  const top = { mohawk: 0.1, quiff: 0.13, afro: 0.26, beehive: 0.4 }[w.hair ?? ''] ?? 0
  const on = (p: Part, draw: (b: Batch) => void, lift = 0): void => {
    const b = new Batch()
    draw(b)
    const m = b.mesh()
    m.position.y = lift
    if (slot === 'back') m.position.z = -bulk
    out.push({ part: p, slot, mesh: m })
  }
  const arms = (b: Batch, c: number): void => { for (const s of [-1, 1]) b.pipe([[s * 0.17, 0.05, 0.25], [s * 0.245, 0.04, 0.02]], 0.011, c, LOOK.gloss, 3) }
  const rims = (b: Batch, c: number, r = 0.09): void => {
    for (const s of [-1, 1]) b.ring(r, 0.013, s * EYE.x, EYE.y, EYE.z, c, LOOK.gloss, { ry: s * 0.12 })
    b.box(0.04, 0.014, 0.014, 0, EYE.y + 0.02, EYE.z + 0.01, c, LOOK.gloss, 0)
  }
  switch (w.eyes) {
    case 'reading': on('head', (b) => { rims(b, 0x7a4a26, 0.075); arms(b, 0x7a4a26) }); break
    case 'patch': on('head', (b) => b.ball(0.095, 0.09, 0.045, 0.215, 0x1d1b2b, LOOK.matte, { s: [1, 1.05, 0.6] }).ring(0.245, 0.012, 0, 0.09, 0, 0x1d1b2b, LOOK.matte, { rx: Math.PI / 2, ry: 0.22 }, 26)); break
    case 'cinema': on('head', (b) => { b.box(0.17, 0.12, 0.02, -EYE.x, EYE.y, EYE.z + 0.005, 0xd9303a, LOOK.gloss, 0.01).box(0.17, 0.12, 0.02, EYE.x, EYE.y, EYE.z + 0.005, 0x2f7fd0, LOOK.gloss, 0.01); for (const s of [-1, 1]) b.box(0.2, 0.025, 0.026, s * EYE.x, EYE.y + 0.065, EYE.z, 0xf5f2ea, LOOK.matte, 0).box(0.2, 0.025, 0.026, s * EYE.x, EYE.y - 0.065, EYE.z, 0xf5f2ea, LOOK.matte, 0).box(0.012, 0.03, 0.26, s * 0.215, EYE.y + 0.03, 0.14, 0xf5f2ea, LOOK.matte, 0) }); break
    case 'shades': on('head', (b) => { for (const s of [-1, 1]) b.box(0.175, 0.11, 0.03, s * 0.092, EYE.y, EYE.z, 0x14121f, LOOK.gloss, 0.014, { rz: -s * 0.06, ry: s * 0.12 }); b.box(0.36, 0.026, 0.034, 0, EYE.y + 0.05, EYE.z, 0x14121f, LOOK.gloss, 0.01); arms(b, 0x14121f) }); break
    case 'goggles': on('head', (b) => { for (const s of [-1, 1]) b.cyl(0.092, 0.092, 0.06, s * 0.09, EYE.y, 0.25, 0x8a5a30, LOOK.metal, 18, UP).cyl(0.074, 0.074, 0.066, s * 0.09, EYE.y, 0.254, 0x8fc6d8, LOOK.gloss, 18, UP); b.ring(0.245, 0.024, 0, EYE.y, 0, 0x5a3420, LOOK.rubber, UP, 28) }); break
    case 'monocle': on('head', (b) => b.ring(0.09, 0.013, 0.09, EYE.y, EYE.z, 0xe8b23c, LOOK.metal).pipe([[0.17, 0.02, 0.24], [0.21, -0.12, 0.2], [0.15, -0.3, 0.16]], 0.006, 0xe8b23c, LOOK.metal, 10).box(0.12, 0.03, 0.03, 0.09, 0.16, 0.235, 0x3a2a26, LOOK.matte, 0.01, { rz: 0.35 })); break
    case 'stars': on('head', (b) => { for (const s of [-1, 1]) { const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.065 : 0.135; if (i) st.lineTo(Math.cos(a) * r, Math.sin(a) * r); else st.moveTo(Math.cos(a) * r, Math.sin(a) * r) } b.put(new THREE.ExtrudeGeometry(st, { depth: 0.02, bevelEnabled: false }), 0xff5fa8, LOOK.gloss, s * 0.1, EYE.y, EYE.z - 0.005).ball(0.05, s * 0.1, EYE.y, EYE.z + 0.01, 0x3a1430, LOOK.gloss, { s: [1.1, 1.1, 0.4] }) } arms(b, 0xff5fa8) }); break
    case 'visor': on('head', (b) => { for (const [i, a] of [-0.66, -0.33, 0, 0.33, 0.66].entries()) b.box(0.1, 0.1, 0.03, Math.sin(a) * 0.272, EYE.y, Math.cos(a) * 0.272, 0x1b1d28, LOOK.gloss, 0.006, { ry: a }).box(0.09, 0.022, 0.012, Math.sin(a) * 0.29, EYE.y, Math.cos(a) * 0.29, i === 3 ? 0xffb0a0 : 0xff3322, LOOK.glow, 0, { ry: a }); arms(b, 0x1b1d28) }); break
    default: break
  }
  slot = 'hat'
  switch (w.hat) {
    case 'cone': on('head', (b) => b.box(0.46, 0.035, 0.46, 0, 0.215, -0.02, 0xe0602a, LOOK.rubber, 0.02).spin([[0.19, 0], [0.05, 0.5], [0, 0.51]], 0, 0.23, -0.02, 0xe0602a, LOOK.paint, 20).spin([[0.152, 0.15], [0.108, 0.3]], 0, 0.23, -0.02, 0xf5f2ea, LOOK.paint, 20)); break
    case 'chicken': on('head', (b) => { b.ball(0.13, 0, 0.35, -0.03, 0xf2d23a, LOOK.gloss, { s: [0.9, 0.8, 1.5] }).pipe([[0, 0.38, 0.12], [0, 0.55, 0.2], [0, 0.62, 0.27]], 0.045, 0xf2d23a, LOOK.gloss, 8).ball(0.065, 0, 0.64, 0.29, 0xf2d23a, LOOK.gloss).put(new THREE.ConeGeometry(0.03, 0.09, 8), 0xe8792a, LOOK.gloss, 0, 0.63, 0.38, UP); for (let i = 0; i < 3; i++) b.ball(0.028, 0, 0.71 - i * 0.006, 0.31 - i * 0.035, 0xd9303a, LOOK.gloss); for (const s of [-1, 1]) b.ball(0.014, s * 0.05, 0.66, 0.33, 0x14121f, LOOK.gloss).pipe([[s * 0.06, 0.3, -0.15], [s * 0.09, 0.24, -0.3], [s * 0.1, 0.12, -0.32]], 0.017, 0xe8a03a, LOOK.gloss, 6) }, top); break
    case 'saucepan': on('head', (b) => b.spin([[0.285, 0], [0.29, 0.2], [0.27, 0.24], [0, 0.25]], 0, 0.1, -0.03, 0xaab2bc, LOOK.metal, 26).ring(0.288, 0.013, 0, 0.1, -0.03, 0xc9d0d8, LOOK.metal, UP, 28).cyl(0.024, 0.028, 0.42, 0.42, 0.22, -0.2, 0x22242e, LOOK.rubber, 10, { rz: Math.PI / 2, ry: 0.5 })); break
    case 'propeller': on('head', (b) => { for (let i = 0; i < 6; i++) b.put(new THREE.SphereGeometry(0.262, 6, 8, (i * Math.PI) / 3, Math.PI / 3, 0, Math.PI / 2), [0xd9303a, 0xf2c23a, 0x2f7fd0][i % 3] ?? 0, LOOK.matte, 0, 0.075, -0.02); b.cyl(0.18, 0.18, 0.02, 0, 0.09, 0.2, 0xd9303a, LOOK.matte, 18, { s: [1, 1, 0.75] }).cyl(0.01, 0.01, 0.12, 0, 0.38, -0.02, 0xc0c4c8, LOOK.metal, 6).box(0.44, 0.014, 0.075, 0, 0.44, -0.02, 0xf2c23a, LOOK.gloss, 0.005, { rx: 0.25, ry: 0.5 }).ball(0.026, 0, 0.45, -0.02, 0xd9303a, LOOK.gloss) }); break
    case 'viking': on('head', (b) => { b.put(new THREE.SphereGeometry(0.275, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0x8f98a5, LOOK.metal, 0, 0.09, -0.02).ring(0.277, 0.026, 0, 0.1, -0.02, 0xc9963a, LOOK.metal, UP, 28).box(0.05, 0.19, 0.03, 0, 0.03, 0.262, 0xc9963a, LOOK.metal, 0.01); for (const s of [-1, 1]) b.pipe([[s * 0.26, 0.17, -0.02], [s * 0.4, 0.22, 0], [s * 0.47, 0.36, 0.03]], 0.05, 0xf0e6d2, LOOK.gloss, 8).put(new THREE.ConeGeometry(0.05, 0.16, 8), 0xf0e6d2, LOOK.gloss, s * 0.485, 0.43, 0.035, { rz: -s * 0.2 }) }); break
    case 'crown': on('head', (b) => { b.cyl(0.235, 0.215, 0.1, 0, 0.27, -0.02, 0xf2bf33, LOOK.metal, 28).ring(0.228, 0.024, 0, 0.225, -0.02, 0xf5f2ea, LOOK.matte, UP, 28); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.put(new THREE.ConeGeometry(0.055, 0.17, 5), 0xf2bf33, LOOK.metal, Math.sin(a) * 0.215, 0.39, -0.02 + Math.cos(a) * 0.215).ball(0.026, Math.sin(a) * 0.225, 0.48, -0.02 + Math.cos(a) * 0.225, [0xd9303a, 0x2f7fd0][i % 2] ?? 0, LOOK.gloss).ball(0.024, Math.sin(a) * 0.236, 0.28, -0.02 + Math.cos(a) * 0.236, [0x3fa05a, 0xd9303a][i % 2] ?? 0, LOOK.gloss) } }, top); break
    case 'teacosy': on('head', (b) => { for (let i = 0; i < 6; i++) { const y = i * 0.058, r = (v: number): number => 0.292 * Math.sqrt(Math.max(0, 1 - (v / 0.36) ** 2)) + 0.004; b.spin([[r(y), y], [r(y + 0.03) + 0.008, y + 0.03], [r(y + 0.058), y + 0.058]], 0, 0.09, -0.025, [0xd9607f, 0xf5ead2, 0x4fa5b0][i % 3] ?? 0, LOOK.matte, 24) } b.ball(0.065, 0, 0.46, -0.025, 0xf2c23a, LOOK.matte).pipe([[0.27, 0.2, 0], [0.38, 0.22, 0.02], [0.42, 0.33, 0.03]], 0.035, 0xf5f2ea, LOOK.gloss, 8).pipe([[-0.27, 0.27, 0], [-0.4, 0.29, 0], [-0.41, 0.16, 0], [-0.29, 0.13, 0]], 0.022, 0xf5f2ea, LOOK.gloss, 12) }); break
    case 'bucket': on('head', (b) => b.spin([[0.3, 0], [0.235, 0.36], [0, 0.365]], 0, 0.09, -0.025, 0x4f8fd0, LOOK.paint, 26).ring(0.302, 0.015, 0, 0.095, -0.025, 0x3b74b0, LOOK.paint, UP, 28).pipe([[0.3, 0.1, -0.02], [0.27, -0.16, 0.06], [0, -0.3, 0.13], [-0.27, -0.16, 0.06], [-0.3, 0.1, -0.02]], 0.009, 0xc0c4c8, LOOK.metal, 20)); break
    case 'beacon': on('head', (b) => b.cyl(0.115, 0.13, 0.05, 0, 0.275, -0.01, 0x22242e, LOOK.rubber, 20).cyl(0.08, 0.09, 0.13, 0, 0.36, -0.01, 0xff9a2a, LOOK.glow, 18).ball(0.08, 0, 0.425, -0.01, 0xffb04a, LOOK.glow, { s: [1, 0.5, 1] }).box(0.03, 0.09, 0.1, 0, 0.36, -0.01, 0xfff0c0, LOOK.glow, 0), top); break
    default: break
  }
  const k = o.belly
  const wrap = (b: Batch, c: number, look: (typeof LOOK)[keyof typeof LOOK], grow: number, seg = 22): Batch => b.spin([[0.17 * k + grow, -0.31], [0.215 * k + grow, -0.24], [0.232 * k + grow, -0.13], [0.225 + grow, 0], [0.212 + grow, 0.1], [0.16 + grow, 0.19]], 0, 0, 0, c, look, seg, { s: [1, 1, 0.84] })
  slot = 'body'
  switch (w.body) {
    case 'cardboard': on('chest', (b) => { b.box(0.52, 0.46, 0.05, 0, -0.06, 0.235, 0xc79a62, LOOK.wood, 0.005).box(0.52, 0.46, 0.05, 0, -0.06, -0.225, 0xc79a62, LOOK.wood, 0.005); for (const s of [-1, 1]) b.box(0.09, 0.03, 0.46, s * 0.15, 0.205, 0, 0xb0854f, LOOK.wood, 0).box(0.045, 0.16, 0.01, s * 0.12, -0.02, 0.264, 0x5a3420, LOOK.matte, 0).put(new THREE.ConeGeometry(0.055, 0.09, 3), 0x5a3420, LOOK.matte, s * 0.12, 0.09, 0.264, { s: [1, 1, 0.1] }); b.box(0.4, 0.05, 0.012, 0, -0.2, 0.264, 0xe8d9b0, LOOK.gloss, 0) }); break
    case 'hivis': on('chest', (b) => { wrap(b, 0xd8f03a, LOOK.glow, 0.014); for (const y of [-0.2, -0.06]) b.ring(0.246 * (y < -0.1 ? k : 1.02), 0.02, 0, y, 0, 0xd5dade, LOOK.metal, { rx: Math.PI / 2, s: [1, 0.86, 1.3] }, 28); for (const s of [-1, 1]) b.box(0.05, 0.32, 0.02, s * 0.1, 0.03, 0.2, 0xd5dade, LOOK.metal, 0, { rx: -0.1 }) }); break
    case 'bubble': on('chest', (b) => { wrap(b, 0xd5eaf0, LOOK.gloss, 0.03); for (let r = 0; r < 6; r++) for (let i = 0; i < 15; i++) { const a = ((i + (r % 2) * 0.5) / 15) * Math.PI * 2, y = -0.26 + r * 0.082, q = 0.262 - Math.max(0, r - 4) * 0.025; b.ball(0.034, Math.sin(a) * q, y, Math.cos(a) * q * 0.84, 0xe8f6fa, LOOK.gloss, { s: [1, 1, 0.8] }) } b.box(0.5, 0.05, 0.02, 0.02, -0.06, 0.25, 0xb8813f, LOOK.gloss, 0, { rz: 0.12 }) }); break
    case 'plate': on('chest', (b) => { wrap(b, 0x7f8b9c, LOOK.metal, 0.066).box(0.035, 0.4, 0.035, 0, -0.06, 0.238, 0xaab6c4, LOOK.metal, 0.012); for (const s of [-1, 1]) b.ball(0.13, s * 0.25, 0.14, 0, 0x8f9bac, LOOK.metal, { s: [1, 0.8, 1] }).ring(0.1, 0.014, s * 0.27, 0.1, 0, 0xc9963a, LOOK.metal, { ry: Math.PI / 2 }); b.ring(0.2 * k + 0.066, 0.018, 0, -0.28, 0, 0xc9963a, LOOK.metal, { rx: Math.PI / 2, s: [1, 0.86, 1] }, 28); for (let i = 0; i < 6; i++) b.ball(0.013, (i - 2.5) * 0.06, 0.1, 0.235 - Math.abs(i - 2.5) * 0.007, 0xc9963a, LOOK.metal) }); break
    case 'knit': on('chest', (b) => { wrap(b, 0xb9a7c4, LOOK.matte, 0.022); for (let r = 0; r < 8; r++) for (let i = 0; i < 20; i++) { const a = ((i + (r % 2) * 0.5) / 20) * Math.PI * 2, y = -0.28 + r * 0.055, q = (y < -0.05 ? 0.222 * k : 0.222) + 0.026; for (const e of [-1, 1]) b.box(0.036, 0.013, 0.012, Math.sin(a) * q + Math.cos(a) * e * 0.012, y, (Math.cos(a) * q - Math.sin(a) * e * 0.012) * 0.84, r % 2 ? 0xd9cfe0 : 0x9d88ad, LOOK.matte, 0, { ry: a, rz: e * 0.7 }) } }); break
    case 'mat': on('chest', (b) => { for (const e of [-1, 1]) { b.box(0.46, 0.46, 0.1, 0, -0.07, e * 0.245, 0x2f6fc0, LOOK.matte, 0.035).box(0.47, 0.03, 0.106, 0, -0.07, e * 0.245, 0x24559a, LOOK.matte, 0); for (const s of [-1, 1]) b.box(0.06, 0.03, 0.44, s * 0.13, 0.19, 0, 0xf5ead2, LOOK.matte, 0) } b.box(0.3, 0.07, 0.008, 0, 0.05, 0.297, 0xf5ead2, LOOK.matte, 0) }); break
    case 'boiler': on('chest', (b) => { wrap(b, 0xa8623a, LOOK.metal, 0.05).cyl(0.075, 0.075, 0.03, 0.05, -0.06, 0.245, 0xd9b04a, LOOK.metal, 20, UP).cyl(0.06, 0.06, 0.034, 0.05, -0.06, 0.247, 0xf5f2ea, LOOK.gloss, 20, UP).box(0.008, 0.05, 0.006, 0.062, -0.045, 0.268, 0xd9303a, LOOK.gloss, 0, { rz: -0.6 }); for (const y of [-0.27, 0.08]) for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, q = (y < 0 ? 0.2 * k : 0.215) + 0.052; b.ball(0.012, Math.sin(a) * q, y, Math.cos(a) * q * 0.84, 0xd9b04a, LOOK.metal) } b.pipe([[-0.17, 0.05, 0.16], [-0.22, 0.16, 0.2], [-0.16, 0.24, 0.14]], 0.02, 0xd9b04a, LOOK.metal, 8) }); break
    case 'door': on('chest', (b) => { b.box(0.46, 0.52, 0.075, 0, -0.07, 0.25, 0xe8ecea, LOOK.gloss, 0.025).box(0.4, 0.012, 0.08, 0, 0.06, 0.25, 0xa8b0b0, LOOK.metal, 0).box(0.03, 0.17, 0.04, 0.185, -0.1, 0.3, 0x9aa3aa, LOOK.metal, 0.01).box(0.12, 0.15, 0.006, -0.08, -0.12, 0.291, 0xfff6c8, LOOK.matte, 0, { rz: 0.08 }); for (let i = 0; i < 4; i++) b.box(0.08, 0.008, 0.004, -0.08, -0.075 - i * 0.028, 0.295, 0x4b505c, LOOK.matte, 0, { rz: 0.08 }); for (const [x, y, c] of [[-0.08, -0.04, 0xd9303a], [0.07, 0.12, 0x3fa05a], [-0.12, 0.13, 0x2f7fd0], [0.03, -0.24, 0xf2c23a]] as const) b.ball(0.02, x, y, 0.292, c, LOOK.gloss, { s: [1, 1, 0.5] }); for (const s of [-1, 1]) b.box(0.05, 0.02, 0.46, s * 0.14, 0.205, 0.03, 0x5a3420, LOOK.matte, 0) }); break
    default: break
  }
  slot = 'feet'
  for (const [p, s] of [['shinL', 1], ['shinR', -1]] as const) switch (w.feet) {
    case 'slippers': on(p, (b) => { b.ball(0.12, 0, -0.2, 0.08, 0xf5a8c0, LOOK.matte, { s: [1, 0.8, 1.5] }).ball(0.035, 0, -0.17, 0.27, 0xd9607f, LOOK.matte); for (const e of [-1, 1]) b.ball(0.035, e * 0.045, -0.06, 0.175, 0xf5a8c0, LOOK.matte, { s: [1, 3.4, 0.7], rz: -e * 0.2 }).ball(0.016, e * 0.045, -0.14, 0.23, 0x14121f, LOOK.gloss) }); break
    case 'flippers': on(p, (b) => { b.box(0.24, 0.03, 0.5, s * 0.02, -0.25, 0.28, 0x2fa0a8, LOOK.rubber, 0.012, { ry: s * 0.12 }); for (let i = 0; i < 3; i++) b.box(0.02, 0.05, 0.46, s * 0.02 + (i - 1) * 0.09, -0.24, 0.28, 0x23808a, LOOK.rubber, 0, { ry: s * 0.12 }); b.ball(0.11, 0, -0.19, 0.02, 0x2fa0a8, LOOK.rubber, { s: [1, 0.8, 1.3] }) }); break
    case 'springs': on(p, (b) => { for (let i = 0; i < 5; i++) b.ring(0.085, 0.015, 0, -0.29 - i * 0.045, 0.03, 0xc9d0d8, LOOK.metal, { rx: Math.PI / 2 + 0.14 }, 18); b.cyl(0.1, 0.1, 0.03, 0, -0.52, 0.03, 0xd9303a, LOOK.gloss, 18).box(0.19, 0.04, 0.34, 0, -0.265, 0.05, 0xd9303a, LOOK.gloss, 0.012) }); break
    case 'skates': on(p, (b) => { b.box(0.13, 0.025, 0.3, 0, -0.275, 0.05, 0x9aa3aa, LOOK.metal, 0.006).box(0.16, 0.03, 0.05, 0, -0.17, 0.12, 0xd9303a, LOOK.matte, 0.008); for (const z of [-0.06, 0.16]) for (const e of [-1, 1]) b.cyl(0.042, 0.042, 0.035, e * 0.062, -0.315, z, 0xf2c23a, LOOK.rubber, 14, { rz: Math.PI / 2 }).cyl(0.015, 0.015, 0.04, e * 0.062, -0.315, z, 0x4b505c, LOOK.metal, 8, { rz: Math.PI / 2 }) }); break
    default: break
  }
  slot = 'back'
  switch (w.back) {
    case 'cape': on('chest', (b) => { for (let i = 0; i < 7; i++) b.box(0.085, 0.72, 0.02, (i - 3) * 0.078, -0.17, -0.235 - Math.sin((i / 6) * Math.PI) * 0.035 - (i % 2) * 0.02, i % 2 ? 0xd9303a : 0xe8505f, LOOK.matte, 0.006, { rx: 0.12 }); b.ring(0.17 + bulk * 0.6, 0.03, 0, 0.19 + bulk * 0.3, bulk, 0xd9303a, LOOK.matte, UP, 20) }); break
    case 'wings': on('chest', (b) => { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(0.62 - i * 0.07, 0.1, 0.02, s * (0.38 - i * 0.03), 0.2 - i * 0.085, -0.26 - i * 0.006, i % 2 ? 0xd9b078 : 0xc79a62, LOOK.wood, 0, { rz: s * (0.42 - i * 0.12), ry: s * 0.25 }); b.box(0.2, 0.32, 0.04, 0, 0, -0.23, 0x8a6a40, LOOK.wood, 0) }); break
    case 'rocket': on('chest', (b) => { b.spin([[0.05, -0.42], [0.1, -0.34], [0.12, -0.1], [0.12, 0.18], [0.07, 0.34], [0, 0.42]], 0, 0, -0.33, 0xe8e4d8, LOOK.gloss, 20).spin([[0.075, 0.33], [0, 0.43]], 0, 0, -0.33, 0xd9303a, LOOK.gloss, 18).cyl(0.06, 0.1, 0.1, 0, -0.44, -0.33, 0x4b4e5e, LOOK.metal, 16); for (let i = 0; i < 3; i++) b.box(0.02, 0.2, 0.17, Math.sin(i * 2.094 + Math.PI) * 0.15, -0.32, -0.33 + Math.cos(i * 2.094 + Math.PI) * 0.15, 0xd9303a, LOOK.gloss, 0, { ry: i * 2.094 }); for (const s of [-1, 1]) b.pipe([[s * 0.13, 0.17, -0.18], [s * 0.15, 0.23 + bulk * 0.3, 0.02 + bulk], [s * 0.15, 0.02, 0.21 + bulk * 2.1], [s * (0.18 + bulk), -0.2, 0.05 + bulk], [s * 0.1, -0.2, -0.24]], 0.02, 0x5a3420, LOOK.matte, 14) }); break
    case 'brolly': on('chest', (b) => {
      const y = 0.92, z = -0.3
      b.cyl(0.016, 0.016, 1.3, 0, 0.32, z, 0x5a3420, LOOK.wood, 8).pipe([[0, -0.32, z], [0, -0.4, z], [0, -0.42, z - 0.07], [0, -0.35, z - 0.1]], 0.02, 0xd9b04a, LOOK.wood, 8).cyl(0.004, 0.012, 0.08, 0, y + 0.09, z, 0xd9b04a, LOOK.metal, 6)
      for (let i = 0; i < 8; i++) b.put(new THREE.SphereGeometry(0.62, 4, 6, (i / 8) * Math.PI * 2, Math.PI / 4, 0, 1.12), i % 2 ? 0x6f4f9a : 0xf0e6d2, LOOK.matte, 0, y - 0.56, z)
      b.box(0.3, 0.05, 0.05, 0, -0.05, -0.24, 0x5a3420, LOOK.matte, 0.01)
    }); break
    case 'fan': on('chest', (b) => {
      const z = -0.36
      b.cyl(0.07, 0.09, 0.12, 0, 0, z + 0.06, 0xe8ecea, LOOK.gloss, 18, UP).box(0.22, 0.26, 0.04, 0, 0, -0.24, 0x4b505c, LOOK.metal, 0.01)
      for (const q of [z - 0.02, z - 0.13]) b.ring(0.3, 0.012, 0, 0, q, 0xc0c4c8, LOOK.metal, {}, 30).ring(0.17, 0.008, 0, 0, q, 0xc0c4c8, LOOK.metal, {}, 24)
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.box(0.008, 0.3, 0.008, Math.sin(a) * 0.15, Math.cos(a) * 0.15, z - 0.13, 0xc0c4c8, LOOK.metal, 0, { rz: -a }).box(0.01, 0.01, 0.12, Math.sin(a) * 0.3, Math.cos(a) * 0.3, z - 0.075, 0xc0c4c8, LOOK.metal, 0) }
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.3; b.box(0.13, 0.22, 0.012, Math.sin(a) * 0.13, Math.cos(a) * 0.13, z - 0.075, 0x4fa5b0, LOOK.gloss, 0.004, { rz: -a, ry: 0.35 }) }
      for (const s of [-1, 1]) b.pipe([[s * 0.13, 0.17, -0.18], [s * 0.15, 0.23 + bulk * 0.3, 0.02 + bulk], [s * 0.15, 0.02, 0.21 + bulk * 2.1], [s * (0.18 + bulk), -0.2, 0.05 + bulk], [s * 0.1, -0.2, -0.24]], 0.02, 0x4b505c, LOOK.matte, 14)
    }); break
    default: break
  }
  return out
}
/** Armour that leaves no room for a tie. */
export const buttonsUp = (body: string | undefined): boolean => body !== undefined && body !== 'hivis'
/** Hats that need the hair out of the way. */
export const covers = (hat: string | undefined): boolean => hat === 'saucepan' || hat === 'viking' || hat === 'propeller' || hat === 'cone' || hat === 'teacosy' || hat === 'bucket'
