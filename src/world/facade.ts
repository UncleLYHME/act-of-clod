import type { Batch } from '../gfx/batch.ts'
import { LOOK, PATTERN, type Look } from '../gfx/surface.ts'
import type { Rng } from '../core/math.ts'
import { hang, INDOORS, lamp, picture, rug, type Decor } from './rooms/decor.ts'
import type { BuildingSpec, Shop } from './specs.ts'

/** Depth of the rooms behind the front. The rest of a building is the back rooms. */
export const ROOM = 6
export const WALL = 0.3
export const GROUND = 4.6
const CURTAINS = [0xd9674f, 0xe8d9b5, 0x5f8f9a, 0xc99a3a] as const

/** A hole in a front wall. `lo` is measured from the floor. */
export interface Hole {
  w: number
  h: number
  lo: number
}
export interface Bay {
  /** Middle of the bay, in the building's own frame. */
  x: number
  w: number
  y0: number
  y1: number
}

export const baysOf = (spec: BuildingSpec): { cols: number; floors: number; bays: Bay[] } => {
  const base = spec.base ?? 0, first = base ? 3.33 : Math.min(GROUND, spec.h), cols = Math.max(3, Math.round(spec.w / 4.2))
  const upper = Math.max(0, Math.round((spec.h - base - first) / 3.25)), ground = upper ? first : spec.h - base
  const cw = spec.w / cols, fh = upper ? (spec.h - base - ground) / upper : 0, bays: Bay[] = []
  for (let f = 0; f <= upper; f++) for (let c = 0; c < cols; c++) bays.push({ x: -spec.w / 2 + cw * (c + 0.5), w: cw, y0: f ? base + ground + fh * (f - 1) : base, y1: base + ground + fh * f })
  return { cols, floors: upper + 1, bays }
}

export function holeFor(spec: BuildingSpec, bay: Bay, f: number, door: boolean): Hole {
  if (f > 0 || bay.y0 > 0) return { w: Math.min(2.3, bay.w - 1.3), h: bay.y1 - bay.y0 - 1.25, lo: 0.72 }
  if (door) return { w: 1.9, h: 2.9, lo: 0.2 }
  return spec.shop ? { w: bay.w - 0.6, h: 2.3, lo: 0.8 } : { w: Math.min(2.4, bay.w - 1.2), h: 2.6, lo: 0.95 }
}

/** The four solid bits round a hole: [half w, half h, x, y]. Shared by the picture and the physics. */
export function surround(bay: Bay, k: Hole): [number, number, number, number][] {
  const h = bay.y1 - bay.y0, side = (bay.w - k.w) / 2, top = h - k.lo - k.h
  return [
    [side / 2, h / 2, bay.x - bay.w / 2 + side / 2, bay.y0 + h / 2],
    [side / 2, h / 2, bay.x + bay.w / 2 - side / 2, bay.y0 + h / 2],
    [k.w / 2, k.lo / 2, bay.x, bay.y0 + k.lo / 2],
    [k.w / 2, top / 2, bay.x, bay.y1 - top / 2],
  ]
}

function trimmings(b: Batch, r: Rng, bay: Bay, k: Hole, trim: number): void {
  const { x } = bay, y = bay.y0 + k.lo + k.h / 2
  if (r.chance(0.55)) {
    const c = r.pick(CURTAINS), cw = k.w * r.range(0.13, 0.22)
    for (const e of [-1, 1]) b.box(cw, k.h * 0.96, 0.05, x + e * (k.w / 2 - cw / 2), y, -WALL - 0.06, c, LOOK.matte, 0)
  }
  for (const e of [-1, 1]) b.box(0.14, k.h + 0.3, 0.24, x + e * (k.w / 2 + 0.05), y, 0.03, trim, LOOK.paint, 0.03)
  b.box(k.w + 0.44, 0.22, 0.3, x, y + k.h / 2 + 0.1, 0.05, trim, LOOK.paint, 0.03)
  b.box(k.w + 0.54, 0.14, 0.44, x, y - k.h / 2 - 0.06, 0.08, trim, LOOK.paint, 0.03)
  if (r.chance(0.14)) {
    b.box(k.w * 0.9, 0.2, 0.26, x, y - k.h / 2 + 0.1, 0.32, 0x8a4a2c, LOOK.wood, 0.03)
    for (let i = 0; i < 6; i++) {
      const fx = x - k.w * 0.38 + i * k.w * 0.152
      b.ball(0.13, fx, y - k.h / 2 + 0.26, 0.32, 0x4f8a45, LOOK.matte)
      b.ball(0.065, fx + 0.04, y - k.h / 2 + 0.38, 0.38, r.pick([0xe0533f, 0xf2c23a, 0xe88fb0]), LOOK.matte)
    }
  }
}

/** Wall with an optional hole. Outside face at z = 0, looking towards +z, papered on the inside. */
export function panel(b: Batch, bay: Bay, k: Hole | null, o: { color: number; look: Look; decor: Decor }): void {
  const bits = k ? surround(bay, k) : [[bay.w / 2, (bay.y1 - bay.y0) / 2, bay.x, (bay.y0 + bay.y1) / 2] as const]
  for (const [hw, hh, x, y] of bits) if (hw > 0.01 && hh > 0.01) {
    b.box(hw * 2, hh * 2, WALL, x, y, -WALL / 2, o.color, o.look, 0)
    b.at(x, 0, -WALL - 0.03, Math.PI, () => hang(b, o.decor, 0, hw * 2, y - hh - bay.y0, y + hh - bay.y0, bay.y0, 0))
  }
}

/** One bay of front wall, with everything that comes away with it. */
export function front(b: Batch, r: Rng, spec: BuildingSpec, bay: Bay, k: Hole, f: number, door: boolean, decor: Decor): void {
  const shop = f === 0 ? spec.shop : undefined
  panel(b, bay, k, { color: shop ? shop.color : spec.color, look: shop ? LOOK.paint : spec.look, decor })
  const y = bay.y0 + k.lo + k.h / 2
  if (shop) {
    if (!door) {
      b.box(k.w + 0.2, 0.14, 0.5, bay.x, bay.y0 + k.lo, 0.05, 0xb98a5a, LOOK.wood, 0.02)
      b.box(0.08, k.h, 0.12, bay.x, y, -0.08, shop.color, LOOK.paint, 0)
      for (const e of [-1, 1]) goods(b, r, shop, bay.x + (e * k.w) / 4, bay.y0 + k.lo + 0.07, -0.1)
    }
    if (bay.y1 > 4) b.box(bay.w, 0.22, 0.42, bay.x, 3.68, 0.1, shop.color, LOOK.paint, 0.04)
  } else {
    if (!door) trimmings(b, r, bay, k, spec.trim)
    b.box(bay.w, f || bay.y0 > 0 ? 0.18 : 0.62, 0.42, bay.x, f || bay.y0 > 0 ? bay.y0 + 0.02 : 0.31, 0.02, f || bay.y0 > 0 ? spec.trim : 0x7d7484, LOOK.plaster, 0.03)
  }
}

/** Side or back wall: the same window with less effort put into it. */
export function plainWall(b: Batch, spec: BuildingSpec, bay: Bay, k: Hole | null, decor: Decor): void {
  panel(b, bay, k, { color: spec.color, look: spec.look, decor })
  if (!k) return
  const y = bay.y0 + k.lo + k.h / 2
  b.box(k.w + 0.3, 0.16, 0.36, bay.x, y - k.h / 2 - 0.06, 0.04, spec.trim, LOOK.paint, 0)
  b.box(k.w + 0.3, 0.18, 0.28, bay.x, y + k.h / 2 + 0.08, 0.02, spec.trim, LOOK.paint, 0)
}

/** Wall between front and back room, done up to match whichever room you are in. */
export function partition(b: Batch, bay: Bay, k: Hole, near: Decor, far: Decor): void {
  for (const [hw, hh, x, y] of surround(bay, k)) if (hw > 0.01 && hh > 0.01) {
    b.inside(near.room ?? 0, () => b.box(hw * 2, hh * 2, 0.08, x, y, 0, 0xd8cdb8, INDOORS, 0))
    for (const [d, turn] of [[near, 0], [far, Math.PI]] as const) b.at(x, 0, turn ? -0.07 : 0.07, turn, () => hang(b, d, 0, hw * 2, y - hh - bay.y0, y + hh - bay.y0, bay.y0, 0))
  }
  b.inside(near.room ?? 0, () => {
    for (const e of [-1, 1]) b.box(0.09, k.h, 0.2, bay.x + e * (k.w / 2 + 0.03), bay.y0 + k.lo + k.h / 2, 0, 0xf0e6d2, INDOORS, 0)
    b.box(k.w + 0.2, 0.1, 0.2, bay.x, bay.y0 + k.lo + k.h + 0.03, 0, 0xf0e6d2, INDOORS, 0)
  })
  const px = k.w / 2 + (bay.w - k.w) / 4, y = bay.y0 + 1.95
  for (const [d, turn] of [[near, 0], [far, Math.PI]] as const) b.at(bay.x, 0, turn ? -0.1 : 0.1, turn, () => { for (const i of [0, 1]) picture(b, d, i, i ? px : -px, y, 0) })
}

export const DOOR: Hole = { w: 1.15, h: 2.2, lo: 0.15 }
const DOORS = [0x8a5a3a, 0x5f7f7a, 0xd9cdb5, 0xa8483f] as const
export const doorStyles = DOORS.length
/** Origin in the middle of the door. */
export function doorLeaf(b: Batch, w: number, h: number, style: number, glazed: boolean): void {
  const c = DOORS[style % DOORS.length] ?? DOORS[0]
  b.box(w, h, 0.09, 0, 0, 0, c, LOOK.wood, 0.02)
  if (glazed) b.box(w * 0.62, h * 0.46, 0.11, 0, h * 0.18, 0, 0x9cc4cc, LOOK.gloss, 0.01)
  else for (const y of [h * 0.22, -h * 0.22]) b.box(w * 0.66, h * 0.34, 0.12, 0, y, 0, c, LOOK.paint, 0.02)
  for (const e of [-1, 1]) b.ball(0.06, w * 0.38, -0.05, e * 0.09, 0xd9b04a, LOOK.metal)
}

function goods(b: Batch, r: Rng, shop: Shop, x: number, y: number, z: number): void {
  switch (shop.goods) {
    case 'bread':
      for (let i = 0; i < 4; i++) b.ball(0.15, x - 0.5 + i * 0.35, y + 0.1, z, r.pick([0xc98a45, 0xb8713a, 0xe0ae62]), LOOK.matte, { s: [1.3, 0.8, 0.9] })
      break
    case 'pizza':
      for (let i = 0; i < 2; i++) b.cyl(0.28, 0.28, 0.05, x - 0.32 + i * 0.64, y + 0.24, z, 0xe3a23c, LOOK.matte, 16, { rx: 1.1 })
      break
    case 'suits':
      b.spin([[0.05, 0], [0.24, 0.02], [0.2, 0.35], [0.28, 0.7], [0.08, 0.85], [0.06, 0.98]], x, y, z, r.pick([0x2f3f6a, 0x7a2f3a, 0x3f5f4a]), LOOK.matte, 12, { s: [1, 1.1, 0.7] })
      break
    case 'fish':
      for (let i = 0; i < 4; i++) b.ball(0.2, x - 0.5 + i * 0.34, y + 0.08, z, r.pick([0x8fb3c4, 0xd98a7a, 0xa5b8bd]), LOOK.gloss, { s: [0.5, 0.4, 1.1], ry: 0.3 })
      break
    case 'books':
      for (let i = 0; i < 8; i++) b.box(0.1, r.range(0.4, 0.65), 0.3, x - 0.5 + i * 0.14, y + 0.28, z, r.pick([0xb9473a, 0x3f6f8f, 0xd9a83c, 0x5f7f4f, 0x7a4f7f]), LOOK.matte, 0)
      break
    case 'plants':
      for (let i = 0; i < 2; i++) {
        b.cyl(0.17, 0.12, 0.28, x - 0.3 + i * 0.6, y + 0.14, z, 0xc4663f, LOOK.matte, 10)
        b.ball(0.28, x - 0.3 + i * 0.6, y + 0.5, z, r.pick([0x4f8a45, 0x6fa04a, 0x3f7a55]), LOOK.matte)
      }
      break
    default: {
      const never: never = shop.goods
      throw new Error(String(never))
    }
  }
}

/** The floor of one room and, if there is one, the ceiling of the room `below`, from `z0` back to `z1`. */
export function slab(b: Batch, bay: Bay, z0: number, z1: number, own: Decor, below?: Decor): void {
  const d = z0 - z1, z = (z0 + z1) / 2
  b.inside(own.room ?? 0, () => b.box(bay.w, 0.1, d, bay.x, bay.y0 + 0.1, z, own.floor, [0.9, 0, 0.14, PATTERN[own.boards]], 0))
  rug(b, own, bay.x, bay.y0 + 0.155, z, bay.w, d)
  if (bay.y0 > 0) ceiling(b, bay, bay.y0 - 0.05, z, d, below)
}
function ceiling(b: Batch, bay: Bay, y: number, z: number, d: number, own?: Decor): void {
  b.inside(own?.room ?? 0, () => b.box(bay.w, 0.2, d, bay.x, y, z, own?.ceiling ?? 0xe9dfca, INDOORS, 0))
  if (own) lamp(b, own, bay.x, y - 0.1, z)
}

/** Plasterboard between two neighbours, `d` deep and centred on z = 0. */
export function partyWall(b: Batch, bay: Bay, d: number, left: Decor, right: Decor): void {
  const lo = 0.15, hi = bay.y1 - bay.y0 - 0.15
  b.inside(left.room ?? 0, () => b.box(0.1, hi - lo, d, 0, bay.y0 + (lo + hi) / 2, 0, 0xd8cdb8, INDOORS, 0))
  for (const [own, e, i] of [[left, -1, 3], [right, 1, 2]] as const) b.at(e * 0.075, 0, 0, (e * Math.PI) / 2, () => {
    hang(b, own, 0, d, lo, hi, bay.y0, 0)
    picture(b, own, i, 0, bay.y0 + 1.95, 0.03)
  })
}

/** The strip of roof that belongs to one bay. */
export function roof(b: Batch, spec: BuildingSpec, bay: Bay, edges: readonly (-1 | 1)[], rooms: readonly [Decor, Decor]): void {
  const { d, h, trim } = spec, { x, w } = bay
  b.box(w, 0.24, d, x, h - 0.02, -d / 2, 0x8d7f7c, LOOK.asphalt, 0)
  ceiling(b, bay, h - 0.2, -ROOM / 2, ROOM, rooms[0])
  ceiling(b, bay, h - 0.2, -(d + ROOM) / 2, d - ROOM, rooms[1])
  if (spec.roof === 'none') return
  b.box(w, 0.34, 0.5, x, h - 0.12, 0.06, trim, LOOK.plaster, 0.06)
  b.box(w, 0.22, 0.36, x, h - 0.62, 0.02, trim, LOOK.plaster, 0.04)
  for (let i = 0; i < Math.round(w / 0.95); i++) b.box(0.24, 0.32, 0.34, x - w / 2 + 0.47 + i * 0.95, h - 0.42, 0.18, trim, LOOK.plaster, 0.03)
  for (const e of edges) b.box(0.34, 0.34, d, x + e * (w / 2), h - 0.12, -d / 2, trim, LOOK.plaster, 0.05)
  if (spec.roof === 'mansard') {
    b.box(w, 2.3, d - 1, x, h + 1.1, -d / 2, 0x5a6480, LOOK.tiles, 0.04)
    b.box(w, 0.2, d - 2, x, h + 2.3, -d / 2, 0x6f7892, LOOK.matte, 0.02)
    b.box(1.3, 1.5, 1, x, h + 1, -0.5, trim, LOOK.paint, 0.05)
    // slats, not glass: a window up here would be a lie
    for (let i = 0; i < 5; i++) b.box(0.86, 0.13, 0.08, x, h + 0.62 + i * 0.19, 0.03, 0x4d5670, LOOK.paint, 0, { rx: 0.5 })
    b.box(1.6, 0.16, 1.3, x, h + 1.8, -0.42, 0x4d5670, LOOK.paint, 0.05)
    return
  }
  for (const z of [-0.15, -d + 0.15]) b.box(w, 0.4, 0.3, x, h + 0.2, z, trim, LOOK.plaster, 0.04)
  for (const e of edges) b.box(0.3, 0.4, d, x + e * (w / 2 - 0.15), h + 0.2, -d / 2, trim, LOOK.plaster, 0.04)
}

/** What is left where a storey used to be. */
export function heap(b: Batch, color: number, r: Rng): void {
  for (let i = 0; i < 16; i++) {
    const s = r.range(0.35, 1.1), a = r.range(0, 6.28), d = r.range(0, 1.9)
    b.box(s * 1.4, s * 0.7, s, Math.sin(a) * d, r.range(-0.1, 0.5) * (1 - d / 2.4), Math.cos(a) * d * 1.3, i % 3 ? color : 0xb8a89a, i % 3 ? LOOK.brick : LOOK.plaster, 0, { rx: r.range(-0.7, 0.7), ry: a, rz: r.range(-0.7, 0.7) })
  }
}
