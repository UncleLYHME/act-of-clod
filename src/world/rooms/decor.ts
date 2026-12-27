import { clamp, type Rng } from '../../core/math.ts'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, PATTERN, type Look } from '../../gfx/surface.ts'
import { bead, BRIGHT, bright, CREAM, GOLD, INK, LEAF, RED, STEEL, WOOD } from './item.ts'

type Pattern = keyof typeof PATTERN
export type Lamp = 'disc' | 'tubes' | 'fan' | 'star' | 'bulbs' | 'square'
export type Rug = 'none' | 'round' | 'long' | 'striped' | 'target'

/** Everything about a room that is not furniture. */
export interface Decor {
  paper: number
  /** Skirting, rug, dado and whatever is on the walls. */
  second: number
  pattern: Pattern
  /** How far up the wall the second colour goes, in metres. */
  dado: number
  floor: number
  boards: Pattern
  rug: Rug
  lamp: Lamp
  ceiling: number
  /** Left and right of the inner door, then the side walls. */
  art: readonly Art[]
  /** Its number, for the lights. */
  room?: number
}

const lit = (p: Pattern, glow = 0.26): Look => [0.9, 0, glow, PATTERN[p]]
export const INDOORS: Look = lit('none')
export const plain = (paper: number): Decor => ({ paper, second: CREAM, pattern: 'none', dado: 0, floor: 0xb07a4a, boards: 'wood', rug: 'none', lamp: 'disc', ceiling: 0xe9dfca, art: [] })

/** One stretch of papered wall, `lo` to `hi` above the floor `y0`. Its face is at `z`, looking towards +z. */
export function hang(b: Batch, d: Decor, x: number, w: number, lo: number, hi: number, y0: number, z: number): void {
  const band = (from: number, to: number, c: number, out: number): void => {
    const a = Math.max(lo, from), e = Math.min(hi, to)
    if (e - a > 0.01) b.box(w, e - a, 0.02, x, y0 + (a + e) / 2, z + out, c, INDOORS, 0)
  }
  b.inside(d.room ?? 0, () => {
    b.box(w, hi - lo, 0.03, x, y0 + (lo + hi) / 2, z - 0.015, d.paper, lit(d.pattern), 0)
    if (d.dado > 0) {
      band(0, d.dado, d.second, 0.004)
      band(d.dado, d.dado + 0.07, CREAM, 0.018)
    }
    band(0, 0.3, CREAM, 0.016)
  })
}

export const rug = (b: Batch, d: Decor, x: number, y: number, z: number, w: number, deep: number): void => void b.inside(d.room ?? 0, () => carpet(b, d, x, y, z, w, deep))
function carpet(b: Batch, d: Decor, x: number, y: number, z: number, w: number, deep: number): void {
  const rx = Math.min(1.2, w * 0.36), rz = Math.min(1.5, deep * 0.32), mat: Look = [0.95, 0, 0.12, 0]
  switch (d.rug) {
    case 'none': return
    case 'round': b.cyl(rx, rx, 0.012, x, y, z, d.second, mat, 24).cyl(rx * 0.8, rx * 0.8, 0.014, x, y, z, CREAM, mat, 24).cyl(rx * 0.72, rx * 0.72, 0.016, x, y, z, d.second, mat, 24); return
    case 'long': b.box(rx * 1.7, 0.012, rz * 2, x, y, z, d.second, mat, 0).box(rx * 1.4, 0.014, rz * 1.7, x, y, z, CREAM, mat, 0).box(rx * 1.3, 0.016, rz * 1.6, x, y, z, d.second, mat, 0); return
    case 'striped': for (let i = 0; i < 7; i++) b.box(rx * 1.8, 0.014, rz * 0.27, x, y, z - rz * 0.81 + i * rz * 0.27, i % 2 ? CREAM : d.second, mat, 0); return
    case 'target': for (let i = 0; i < 4; i++) b.cyl(rx * (1 - i * 0.24), rx * (1 - i * 0.24), 0.012 + i * 0.002, x, y, z, i % 2 ? CREAM : d.second, mat, 24); return
    default: { const never: never = d.rug; throw new Error(String(never)) }
  }
}

/** Flat against the ceiling, so there is nothing up there to hit your head on that you cannot hit. */
export const lamp = (b: Batch, d: Decor, x: number, y: number, z: number): void => void b.inside(d.room ?? 0, () => bulb(b, d, x, y, z))
function bulb(b: Batch, d: Decor, x: number, y: number, z: number): void {
  const w = 0xffe9b8
  switch (d.lamp) {
    case 'disc': b.cyl(0.42, 0.36, 0.08, x, y - 0.04, z, w, LOOK.lamp, 18); return
    case 'square': b.box(1.1, 0.05, 1.1, x, y - 0.03, z, 0xf0f5ff, LOOK.lamp, 0).box(1.2, 0.03, 0.05, x, y - 0.05, z, STEEL, LOOK.metal, 0).box(0.05, 0.03, 1.2, x, y - 0.05, z, STEEL, LOOK.metal, 0); return
    case 'tubes': for (const e of [-0.4, 0.4]) b.box(0.1, 0.07, 1.8, x + e, y - 0.04, z, 0xeef5ff, LOOK.lamp, 0); return
    case 'fan': for (let i = 0; i < 4; i++) b.box(0.18, 0.02, 1.5, x, y - 0.09, z, WOOD, LOOK.wood, 0, { ry: i * 0.785 }); b.cyl(0.16, 0.12, 0.12, x, y - 0.08, z, w, LOOK.lamp, 12); return
    case 'star': for (let i = 0; i < 3; i++) b.box(0.2, 0.05, 1.2, x, y - 0.04, z, d.second, LOOK.lamp, 0, { ry: i * 1.047 }); return
    case 'bulbs': for (let i = 0; i < 9; i++) bead(b, 0.06, x - 1.2 + i * 0.3, y - 0.07, z + Math.sin(i * 0.8) * 0.5, bright(i), LOOK.lamp); return
    default: { const never: never = d.lamp; throw new Error(String(never)) }
  }
}

type Draw = (b: Batch, c: number, d: number) => void
const frame = (b: Batch, w: number, h: number, c = 0x8a6a3a, fill = CREAM): Batch => b.box(w + 0.12, h + 0.12, 0.05, 0, 0, 0, c, LOOK.wood, 0).box(w, h, 0.03, 0, 0, 0.022, fill, INDOORS, 0)
/** Drawn about its middle, back to the wall, no more than a hand deep. */
const ART = {
  portrait: (b, c) => { frame(b, 0.6, 0.76, GOLD, 0x5a4a3a).ball(0.15, 0, 0.1, 0.03, 0xe8b08a, INDOORS, { s: [0.9, 1.15, 0.2] }).box(0.44, 0.24, 0.02, 0, -0.24, 0.035, c, INDOORS, 0).box(0.2, 0.04, 0.02, 0, 0.03, 0.06, INK, INDOORS, 0) },
  landscape: (b, c) => { frame(b, 1, 0.62, 0x8a6a3a, 0x9fd0e0).box(1, 0.22, 0.02, 0, -0.2, 0.03, LEAF, INDOORS, 0).cyl(0.1, 0.1, 0.02, 0.26, 0.14, 0.035, 0xffd447, LOOK.lamp, 14, { rx: 1.57 }).box(0.16, 0.16, 0.02, -0.24, -0.06, 0.04, c, INDOORS, 0) },
  abstract: (b, c, d) => { frame(b, 0.8, 0.8, INK, 0xf5f2ea).box(0.36, 0.42, 0.02, -0.16, 0.1, 0.03, c, INDOORS, 0).box(0.3, 0.2, 0.02, 0.2, -0.22, 0.03, d, INDOORS, 0).cyl(0.1, 0.1, 0.02, 0.2, 0.18, 0.035, RED, INDOORS, 14, { rx: 1.57 }) },
  clock: (b, c) => { b.cyl(0.32, 0.32, 0.06, 0, 0, 0, c, LOOK.gloss, 22, { rx: 1.57 }).cyl(0.27, 0.27, 0.07, 0, 0, 0.005, 0xfaf6ea, INDOORS, 22, { rx: 1.57 }).box(0.03, 0.2, 0.02, 0, 0.09, 0.045, INK, INDOORS, 0).box(0.15, 0.03, 0.02, 0.06, 0, 0.045, INK, INDOORS, 0) },
  fish: (b, c) => { b.cyl(0.5, 0.5, 0.04, 0, 0, 0, WOOD, LOOK.wood, 20, { rx: 1.57, s: [1, 1, 0.55] }).ball(0.17, -0.04, 0, 0.05, c, LOOK.gloss, { s: [1.9, 0.85, 0.35] }).box(0.16, 0.2, 0.03, 0.33, 0, 0.05, c, LOOK.gloss, 0, { rz: 0.785 }).ball(0.03, -0.24, 0.04, 0.1, INK, LOOK.gloss) },
  darts: (b) => { for (const [r, c] of [[0.36, INK], [0.29, 0x2f7a4a], [0.21, CREAM], [0.12, RED], [0.05, GOLD]] as const) b.cyl(r, r, 0.05 + (0.36 - r) * 0.05, 0, 0, 0, c, INDOORS, 20, { rx: 1.57 }); for (const [x, y] of [[0.5, 0.2], [0.44, -0.26], [-0.5, 0.05]] as const) b.cyl(0.01, 0.01, 0.12, x, y, 0.05, STEEL, LOOK.metal, 4, { rx: 1.57 }).box(0.06, 0.06, 0.02, x, y, 0.1, RED, INDOORS, 0) },
  flag: (b, c, d) => { for (let i = 0; i < 3; i++) b.box(1.2, 0.24, 0.02, 0, 0.24 - i * 0.24, 0, i === 1 ? CREAM : i ? d : c, INDOORS, 0); b.cyl(0.09, 0.09, 0.03, 0, 0, 0.01, GOLD, INDOORS, 12, { rx: 1.57 }) },
  mirror: (b, c) => { b.cyl(0.4, 0.4, 0.05, 0, 0, 0, c, GILT_ISH, 24, { rx: 1.57, s: [0.8, 1, 1.15] }).cyl(0.34, 0.34, 0.06, 0, 0, 0.004, 0xd5e8ee, LOOK.metal, 24, { rx: 1.57, s: [0.8, 1, 1.15] }) },
  graph: (b, c) => { frame(b, 1, 0.66, STEEL, 0xffffff); for (let i = 0; i < 6; i++) { const h = 0.5 - i * 0.07; b.box(0.1, h, 0.02, -0.38 + i * 0.15, -0.29 + h / 2, 0.035, i === 5 ? RED : c, INDOORS, 0) } b.box(0.95, 0.035, 0.02, 0, 0, 0.05, RED, INDOORS, 0, { rz: -0.42 }) },
  neon: (b, c) => { b.ring(0.28, 0.03, 0, 0, 0.03, c, LOOK.lamp).box(0.5, 0.05, 0.05, 0, -0.42, 0.03, 0xff6fa8, LOOK.lamp, 0).box(0.05, 0.4, 0.05, 0, 0, 0.03, 0x6fe0ff, LOOK.lamp, 0, { rz: 0.6 }) },
  antlers: (b, c) => { b.cyl(0.2, 0.16, 0.05, 0, -0.1, 0, c, LOOK.wood, 10, { rx: 1.57, s: [1, 1, 1.3] }); for (const e of [-1, 1]) b.pipe([[e * 0.05, 0, 0.04], [e * 0.24, 0.12, 0.08], [e * 0.36, 0.4, 0.06]], 0.025, 0xd9c8a0, LOOK.matte, 8).pipe([[e * 0.24, 0.12, 0.08], [e * 0.2, 0.26, 0.08], [e * 0.18, 0.4, 0.06]], 0.02, 0xd9c8a0, LOOK.matte, 6) },
  paddles: (b, c) => { for (const e of [-1, 1]) b.box(0.05, 1.1, 0.03, 0, 0, 0.02 + e * 0.012, WOOD, LOOK.wood, 0, { rz: e * 0.7 }).box(0.14, 0.32, 0.03, e * 0.3, 0.36, 0.02 + e * 0.012, c, INDOORS, 0, { rz: -e * 0.7 }) },
  papers: (b, c) => { for (let i = 0; i < 7; i++) b.box(0.24, 0.32, 0.01, -0.42 + (i % 4) * 0.28, 0.2 - Math.floor(i / 4) * 0.4, 0.004 * i, i === 2 ? c : 0xfaf6ea, INDOORS, 0, { rz: Math.sin(i * 7) * 0.13 }).box(0.16, 0.02, 0.01, -0.42 + (i % 4) * 0.28, 0.26 - Math.floor(i / 4) * 0.4, 0.01 + 0.004 * i, INK, INDOORS, 0) },
  wanted: (b) => { b.box(0.62, 0.86, 0.02, 0, 0, 0, 0xe8d0a0, INDOORS, 0, { rz: 0.04 }).box(0.46, 0.11, 0.02, 0, 0.31, 0.01, 0x6a3f2a, INDOORS, 0, { rz: 0.04 }).ball(0.14, 0, 0.02, 0.01, 0xe8b08a, INDOORS, { s: [1, 1.1, 0.12] }).box(0.36, 0.08, 0.02, 0, -0.31, 0.01, RED, INDOORS, 0, { rz: 0.04 }) },
  eyes: (b) => { frame(b, 0.56, 0.9, INK, 0xffffff); for (let i = 0; i < 5; i++) for (let k = 0; k <= i; k++) { const s = 0.15 - i * 0.025; b.box(s, s, 0.02, (k - i / 2) * 0.1, 0.33 - i * 0.16, 0.035, INK, INDOORS, 0) } },
  plates: (b, c) => { for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.26, y = i % 2 ? 0.16 : -0.12; b.cyl(0.13, 0.1, 0.03, x, y, 0, 0xfaf6ea, LOOK.gloss, 14, { rx: 1.57 }).cyl(0.07, 0.07, 0.035, x, y, 0.004, i % 2 ? c : 0x4f7fb0, INDOORS, 12, { rx: 1.57 }) } },
  hearts: (b, c) => { for (const [x, y, s] of [[0, 0, 1], [-0.42, 0.22, 0.5], [0.42, -0.18, 0.6]] as const) { for (const e of [-1, 1]) b.cyl(0.14 * s, 0.14 * s, 0.03, x + e * 0.1 * s, y + 0.08 * s, 0, c, LOOK.glow, 14, { rx: 1.57 }); b.box(0.25 * s, 0.25 * s, 0.03, x, y - 0.02 * s, 0, c, LOOK.glow, 0, { rz: 0.785 }) } },
  pipes: (b, c) => { b.pipe([[-0.7, 0.5, 0.05], [-0.4, 0.5, 0.05], [-0.38, 0, 0.05], [0.3, 0, 0.05], [0.34, -0.5, 0.05], [0.7, -0.5, 0.05]], 0.045, 0xc9733a, LOOK.metal, 22).ring(0.12, 0.025, 0, 0, 0.09, c, LOOK.gloss) },
  chalk: (b, c) => { frame(b, 1.2, 0.74, WOOD, 0x2f4a40); for (let i = 0; i < 4; i++) b.box(0.3 + ((i * 5) % 3) * 0.2, 0.025, 0.02, -0.2 + (i % 2) * 0.1, 0.24 - i * 0.14, 0.035, 0xf5f2ea, INDOORS, 0); b.ring(0.11, 0.012, 0.42, -0.14, 0.04, c, INDOORS) },
  map: (b, c) => { frame(b, 1.1, 0.72, WOOD, 0x9fcfe0); for (let i = 0; i < 5; i++) b.ball(0.16, -0.38 + i * 0.19, Math.sin(i * 3) * 0.18, 0.02, i % 2 ? 0xc9b870 : LEAF, INDOORS, { s: [1, 0.8, 0.12] }); b.box(0.16, 0.035, 0.02, 0.12, 0.05, 0.05, c, INDOORS, 0, { rz: 0.785 }).box(0.16, 0.035, 0.02, 0.12, 0.05, 0.05, c, INDOORS, 0, { rz: -0.785 }) },
  window: (b) => { frame(b, 0.9, 0.9, CREAM, 0x8fd0f0).box(0.05, 0.9, 0.03, 0, 0, 0.03, CREAM, INDOORS, 0).box(0.9, 0.05, 0.03, 0, 0, 0.03, CREAM, INDOORS, 0).ball(0.13, 0.2, 0.2, 0.02, 0xffffff, INDOORS, { s: [1.3, 0.6, 0.1] }).box(0.9, 0.12, 0.02, 0, -0.38, 0.028, LEAF, INDOORS, 0) },
  masks: (b, c, d) => { for (const [e, k] of [[-1, c], [1, d]] as const) { b.ball(0.21, e * 0.26, 0, 0, k, LOOK.gloss, { s: [0.85, 1.2, 0.3] }); for (const f of [-1, 1]) b.box(0.07, 0.035, 0.02, e * 0.26 + f * 0.075, 0.06, 0.065, INK, INDOORS, 0); b.box(0.13, 0.03, 0.02, e * 0.26, -0.1, 0.06, INK, INDOORS, 0, { rz: e * 0.3 }) } },
  bunting: (b) => { for (let i = 0; i < 9; i++) b.cyl(0.11, 0, 0.2, -0.8 + i * 0.2, 0.34 - Math.sin((i / 8) * 3.14) * 0.22, 0.02, BRIGHT[i % 6] ?? 0, INDOORS, 3, { s: [1, 1, 0.2] }) },
  tally: (b, c) => { for (let g = 0; g < 6; g++) { for (let i = 0; i < 4; i++) b.box(0.02, 0.22, 0.01, -0.5 + (g % 3) * 0.42 + i * 0.06, 0.18 - Math.floor(g / 3) * 0.36, 0, INK, INDOORS, 0); b.box(0.32, 0.02, 0.01, -0.41 + (g % 3) * 0.42, 0.18 - Math.floor(g / 3) * 0.36, 0.006, g === 5 ? c : INK, INDOORS, 0, { rz: 0.5 }) } },
} satisfies Record<string, Draw>
const GILT_ISH: Look = [0.3, 0.5, 0.2, 0]
export type Art = keyof typeof ART

const SPAN: Partial<Record<Art, number>> = {
  bunting: 1.82, pipes: 1.5, chalk: 1.32, plates: 1.3, map: 1.22, flag: 1.2, graph: 1.12, landscape: 1.12,
  portrait: 0.72, mirror: 0.64, clock: 0.64, eyes: 0.68, wanted: 0.68, abstract: 0.92, masks: 0.88,
}
export function picture(b: Batch, d: Decor, i: number, x: number, y: number, z: number, space = Infinity): void {
  const art = d.art[i]
  if (!art) return
  const scale = Math.min(1, space / (SPAN[art] ?? 1.24))
  b.inside(d.room ?? 0, () => b.at(x, y, z, 0, () => ART[art](b, d.second, bright(i * 2 + art.length)), scale))
}

/** A way of doing up a room. Each room in it takes different colours, paper and pictures from the lists. */
interface Style { papers: readonly (readonly [number, number])[]; patterns: readonly Pattern[]; floors: readonly (readonly [number, Pattern])[]; rugs: readonly Rug[]; lamps: readonly Lamp[]; art: readonly Art[]; dado?: number; ceiling?: number }
const OAK = 0xb07a4a, WALNUT = 0x7a5240, PALE = 0xd0a878
export const STYLES = {
  cosy: { papers: [[0xd9a87a, 0xa8483f], [0xb8c49a, 0x5f7f4f], [0xe0b8a8, 0x9f5f6a], [0xc9b088, 0x5f7f9a], [0xe8c878, 0xb8713a], [0xa8b8c8, 0xc9653f]], patterns: ['stripes', 'dots', 'diamonds', 'none', 'waves'], floors: [[OAK, 'wood'], [WALNUT, 'wood'], [0xa8584a, 'none']], rugs: ['round', 'long', 'striped'], lamps: ['disc', 'fan'], art: ['portrait', 'landscape', 'plates', 'clock', 'mirror', 'window', 'fish'], dado: 0.95 },
  tiled: { papers: [[0x8fc8c8, 0x3f7f8a], [0xe8b8c4, 0xa84f6a], [0xb8d8a8, 0x4f8a5a], [0xf0dca0, 0xc98a3a], [0xb0c4e8, 0x4a62a8], [0xe8e4dc, 0x4b505c]], patterns: ['squares', 'bricks', 'checks', 'waves'], floors: [[0xe8e4dc, 'checks'], [0x6f9fb0, 'squares'], [0xd9b8a0, 'squares']], rugs: ['none', 'round', 'striped'], lamps: ['disc', 'square'], art: ['mirror', 'window', 'fish', 'plates', 'pipes'], dado: 1.3 },
  office: { papers: [[0xb8c4b0, 0x4f6f7f], [0xc8c0d0, 0x5f4f7a], [0xd0c8b0, 0x8a6a3a], [0xa8c0c8, 0x3f5a7a], [0xd8b8a0, 0x9f4f3a], [0xc4d0a0, 0x5a7a3a]], patterns: ['none', 'panels', 'stripes', 'squares'], floors: [[0x5a6a8a, 'none'], [0x7a7484, 'squares'], [0x5f7f6a, 'none'], [0x8a5a5a, 'dots']], rugs: ['none', 'none', 'long'], lamps: ['tubes', 'square'], art: ['graph', 'papers', 'clock', 'chalk', 'map', 'eyes', 'landscape'] },
  grand: { papers: [[0x8a3f3a, 0xe0b050], [0x3f5f4a, 0xd9b04a], [0x3f4a7a, 0xd9c08a], [0x6a3f5f, 0xe0b0a0], [0x9f7a4a, 0x5a3424], [0x4a6a7a, 0xe8d0a0]], patterns: ['diamonds', 'panels', 'stripes', 'stars'], floors: [[WALNUT, 'wood'], [0xe8dcc8, 'checks'], [0x7a2f3a, 'none']], rugs: ['long', 'round', 'target'], lamps: ['disc', 'star'], art: ['portrait', 'landscape', 'mirror', 'antlers', 'clock', 'map', 'masks'], dado: 1.15 },
  jungle: { papers: [[0x6fa860, 0x2f5f3a], [0x8fc080, 0xd9743a], [0x4f8f6a, 0xe8c84a], [0xa8c060, 0x5a7a2a], [0x5fa890, 0xe08a9a]], patterns: ['waves', 'zigzag', 'dots', 'panels'], floors: [[0x7fa050, 'grass'], [0xa8804a, 'wood'], [0x8a6a4a, 'none']], rugs: ['none', 'striped', 'round'], lamps: ['bulbs', 'fan'], art: ['window', 'masks', 'antlers', 'fish', 'landscape'] },
  gym: { papers: [[0xe8a040, 0x33384a], [0x5fb0d0, 0xe8503a], [0xd0d84a, 0x3f4a5a], [0xe0603f, 0xf0e6d2], [0x9f8fd0, 0xf2c23a]], patterns: ['zigzag', 'stripes', 'none', 'checks'], floors: [[0x4b505c, 'squares'], [0x3f6f8a, 'none'], [PALE, 'wood']], rugs: ['striped', 'none', 'target'], lamps: ['tubes', 'square'], art: ['tally', 'mirror', 'clock', 'flag', 'paddles', 'graph'], dado: 0.8 },
  spooky: { papers: [[0x5a4a7a, 0x8fe35a], [0x4a5a5a, 0xc05a3a], [0x6a3a4a, 0xd0b080], [0x3f4f6a, 0xb890e0], [0x5f5a4a, 0x9f2f3a], [0x4a6a5a, 0xe8792a]], patterns: ['diamonds', 'panels', 'stars', 'bricks'], floors: [[0x4a3a34, 'wood'], [0x5a5664, 'squares'], [0x3a3444, 'none']], rugs: ['target', 'round', 'none'], lamps: ['star', 'bulbs'], art: ['masks', 'portrait', 'tally', 'antlers', 'clock', 'mirror', 'wanted'], ceiling: 0x6a5f7a },
  neon: { papers: [[0x3f3f8a, 0xff6fc0], [0x7a2f7a, 0x5fe0ff], [0x2f5f7a, 0xffd447], [0x5a2f8a, 0x8fff8a], [0x8a2f4a, 0x6fd0ff]], patterns: ['stars', 'zigzag', 'checks', 'waves'], floors: [[0x6a4fa0, 'checks'], [0x33384a, 'stars'], [0x4f3f7a, 'zigzag']], rugs: ['target', 'striped', 'none'], lamps: ['bulbs', 'star'], art: ['neon', 'hearts', 'darts', 'abstract', 'bunting'], ceiling: 0x5a4f8a },
  beach: { papers: [[0x8fd8e8, 0xf5e0a0], [0xf5d890, 0xe8704f], [0xa0e0d0, 0xf08a7a], [0x70b8e0, 0xffffff], [0xf5b8a0, 0x3f8fa0]], patterns: ['waves', 'stripes', 'none', 'dots'], floors: [[0xe8cf90, 'none'], [0xd9b870, 'waves'], [PALE, 'wood']], rugs: ['striped', 'round', 'striped'], lamps: ['bulbs', 'fan', 'disc'], art: ['paddles', 'fish', 'window', 'map', 'bunting', 'landscape'] },
  toys: { papers: [[0xf5b0c4, 0x5fa0d0], [0x90c8f0, 0xf2c23a], [0xf5e080, 0xe0603f], [0xb0e0a0, 0xc070c0], [0xd0b0f0, 0xf08a5a], [0xf5c090, 0x4fa08a]], patterns: ['stars', 'dots', 'checks', 'stripes', 'zigzag'], floors: [[0xf0d070, 'checks'], [0x7fc0a0, 'none'], [PALE, 'wood'], [0xe88fa0, 'dots']], rugs: ['target', 'round', 'striped'], lamps: ['star', 'bulbs', 'disc'], art: ['bunting', 'hearts', 'abstract', 'window', 'flag', 'chalk'], dado: 0.7 },
  works: { papers: [[0xa89888, 0xf2b03a], [0x8a98a0, 0xd9583f], [0xb0a070, 0x3f4a5a], [0x9f7a6a, 0xe0c060], [0x7f9080, 0xe8792a]], patterns: ['bricks', 'panels', 'none', 'squares'], floors: [[0x7a7680, 'none'], [0x6a6470, 'squares'], [0x8a7a68, 'bricks']], rugs: ['none', 'none', 'striped'], lamps: ['tubes', 'bulbs'], art: ['pipes', 'papers', 'clock', 'wanted', 'tally', 'graph', 'chalk'], dado: 0.9, ceiling: 0xa8a098 },
  lab: { papers: [[0xe0f0f0, 0x4fb0a0], [0xd0e0f5, 0x4f6fc0], [0xe8f5d8, 0x7fb03a], [0xf0e0f0, 0xa04fa0], [0xf5f0d8, 0xd0a03a]], patterns: ['squares', 'none', 'dots', 'panels'], floors: [[0xd8e0e0, 'squares'], [0x8fa8b0, 'checks'], [0xb8c8b8, 'none']], rugs: ['none', 'target'], lamps: ['square', 'tubes'], art: ['chalk', 'graph', 'eyes', 'papers', 'clock', 'map'], dado: 1.1 },
  snow: { papers: [[0xd0e8f5, 0x5f8fc0], [0xe8f0fa, 0xc03f3f], [0xb8d8e8, 0x3f6a5a], [0xdcd8f0, 0x7a6ab0]], patterns: ['stars', 'diamonds', 'waves'], floors: [[0xf0f5fa, 'none'], [0xa8c8d8, 'squares'], [WALNUT, 'wood']], rugs: ['round', 'target', 'striped'], lamps: ['star', 'bulbs'], art: ['antlers', 'paddles', 'window', 'landscape', 'bunting'] },
  farm: { papers: [[0xe8d0a0, 0xa8402f], [0xc8d8a0, 0x8a5a34], [0xf0c890, 0x5f8a4a], [0xd8c0a8, 0x4f7a9a]], patterns: ['panels', 'checks', 'stripes', 'none'], floors: [[0xc9a850, 'grass'], [0x9f6a45, 'wood'], [0x8a7048, 'none']], rugs: ['none', 'striped', 'long'], lamps: ['disc', 'bulbs'], art: ['landscape', 'plates', 'portrait', 'papers', 'antlers'], dado: 1 },
  vault: { papers: [[0x7f8a99, 0xe0b040], [0x8a9a7a, 0x3f5a4a], [0x9a7f8a, 0xc9c0b0], [0x6a8a9f, 0xd9583f], [0xa89a70, 0x33384a]], patterns: ['squares', 'panels', 'bricks', 'diamonds'], floors: [[0xb8b0a8, 'checks'], [0x6a7484, 'squares'], [0x4b505c, 'none']], rugs: ['none', 'long', 'target'], lamps: ['square', 'tubes'], art: ['clock', 'portrait', 'graph', 'wanted', 'tally', 'map'], dado: 1.4 },
  romance: { papers: [[0xf09ab0, 0xb02f4a], [0xd890c0, 0xf5d0a0], [0xf0b0a0, 0x9f3f6a], [0xc0607a, 0xf5e0d8]], patterns: ['dots', 'stripes', 'diamonds', 'waves'], floors: [[0xb84f6a, 'none'], [0xf0d8d0, 'checks'], [WALNUT, 'wood']], rugs: ['round', 'long', 'target'], lamps: ['bulbs', 'star', 'disc'], art: ['hearts', 'mirror', 'portrait', 'abstract', 'landscape'] },
} as const satisfies Record<string, Style>
export type StyleKey = keyof typeof STYLES

/** The nth room done in a style. Lists of different lengths go round at different speeds, so it is a long time before two agree. */
export function decorate(key: StyleKey, n: number, r: Rng): Decor {
  const s: Style = STYLES[key], at = <T>(list: readonly T[], i: number): T => {
    const v = list[i % list.length]
    if (v === undefined) throw new Error(`${key} has an empty list`)
    return v
  }
  const [paper, second] = at(s.papers, n), [floor, boards] = at(s.floors, n + Math.floor(n / s.papers.length)), first = r.int(0, s.art.length - 1)
  // once all the way round is the first one again, so the last one goes one further
  const step = 1 + (n % 2), extra = (3 * step) % s.art.length ? 0 : 1
  return {
    paper: shade(paper, r), second, pattern: at(s.patterns, n + Math.floor(n / 6)), dado: s.dado && n % 3 < 2 ? s.dado : 0, floor, boards, rug: at(s.rugs, n), lamp: at(s.lamps, n), ceiling: s.ceiling ?? 0xe9dfca,
    art: [0, 1, 2, 3].map((i) => at(s.art, first + i * step + (i === 3 ? extra : 0))),
  }
}
/** No two tins of paint are the same, whatever it says on the lid. */
const shade = (c: number, r: Rng): number => [16, 8, 0].reduce((out, k) => out | (clamp(((c >> k) & 255) + r.int(-13, 13), 0, 255) << k), 0)
