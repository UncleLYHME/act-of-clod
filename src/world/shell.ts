import * as THREE from 'three'
import { where } from './bangs.ts'
import { Batch, prototype } from '../gfx/batch.ts'
import { CONTENTS } from '../physics/physics.ts'
import type { Shape, Strike, Thing } from '../physics/thing.ts'
import type { Structure } from '../rules/structure.ts'
import { place, type Site } from './context.ts'
import { DOOR, doorLeaf, doorStyles, front, heap, holeFor, partition, partyWall, plainWall, roof, ROOM, slab, surround, WALL, type Bay, type Hole } from './facade.ts'
import type { Room } from './rooms/deal.ts'
import type { Decor } from './rooms/decor.ts'
import type { Put } from './rooms/layout.ts'
import { ITEMS, type ItemKey } from './rooms/items.ts'
import type { Tint } from './rooms/item.ts'
import { board } from './signage.ts'
import { LOOK } from '../gfx/surface.ts'
import type { BuildingSpec, Tenants } from './specs.ts'

export type WallKind = 'front' | 'side' | 'inner'
export interface Wall {
  kind: WallKind
  thing: Thing
  piece: number
  cell: number
  up: boolean
  /** Half extents in world axes, for the lump it becomes if the building falls. */
  half: [number, number, number]
}
export interface Suite {
  id: number
  name: string
  room: Room
  visited: boolean
  /** World position of its middle. */
  at: THREE.Vector3
  /** Metres across and front to back, and whether it looks out on the street or the yard. */
  w: number
  deep: number
  front: boolean
  /** Ends of the building it has a side window at. */
  ends: readonly (-1 | 1)[]
  shop: boolean
  tenants: Tenants
  /** Way the street is. */
  yaw: number
  /** Standing height at a place in the room, measured like the furniture: across from the middle, back from its front wall. */
  spot(x: number, z: number): THREE.Vector3
  goods: readonly Furniture[]
  /** Whoever is in. They go down with the building. */
  people: Thing[]
  /** Its storey has gone. */
  lost: boolean
}
export interface Furniture { put: Put; piece: number; thing: Thing }
export interface Hooks {
  struck(wall: Wall, s: Strike): number
  spill(at: THREE.Vector3, n: number): void
}
/** Where a wall stands and which way it faces, in the building's frame. */
interface Frame {
  x: number
  z: number
  turn: number
}

/** What it says on the door. */
const DOORPLATE: Record<Tenants, string> = { flats: 'Flat', offices: 'Suite', hotel: 'Room', bank: 'Office', council: 'Office' }

/** How close you have to be for the furniture to explode at you. */
const GUEST = 7
/** Any bouncier and a trampoline left alone jumps higher every time, until it leaves through a wall. */
const LIVELY = 0.7

let suites = -1, doors = 1

/** Builds every wall, window, door and sofa of a building and remembers where they went. */
export class Shell {
  readonly walls: Wall[] = []
  readonly panes: { thing: Thing; cell: number }[] = []
  readonly doors: { thing: Thing; cell: number }[] = []
  readonly contents: { thing: Thing; cell: number }[] = []
  readonly rooms = new Map<number, Suite>()
  readonly slabs: number[] = []
  readonly roofs: number[] = []
  readonly heaps: { piece: number; at: THREE.Vector3 }[] = []
  readonly signs: Thing[] = []
  /** Bolted to the roof, until there is no roof. */
  readonly rooftop: Thing[] = []
  readonly to: (x: number, y: number, z: number) => [number, number, number]
  private readonly site: Site
  private readonly spec: BuildingSpec
  private readonly structure: Structure
  private readonly bays: readonly Bay[]
  private readonly plan: readonly Room[]
  private readonly hooks: Hooks

  constructor(site: Site, spec: BuildingSpec, structure: Structure, bays: readonly Bay[], rooms: readonly Room[], hooks: Hooks) {
    this.site = site
    this.spec = spec
    this.structure = structure
    this.bays = bays
    this.plan = rooms
    this.hooks = hooks
    this.to = place(spec.x, spec.z, spec.ry)
  }

  bay(i: number): Bay {
    const { c, f } = this.structure.cell(i), b = this.bays[f * this.structure.grid.cols + c]
    if (!b) throw new Error(`${this.spec.name} has no bay ${i}`)
    return b
  }

  private room(i: number): Room {
    const r = this.plan[i]
    if (!r) throw new Error(`${this.spec.name} has no room ${i}`)
    return r
  }

  /** `cell` says which half of which floor it is part of. */
  private piece(cell: number, fill: (b: Batch) => void, at?: Frame, middle = false): number {
    const b = new Batch(), { x, z, ry } = this.spec, { r, f } = this.structure.cell(cell), way = r ? -1 : 1, blind = this.spec.blind ?? []
    this.site.masonry.group = {
      // the head office is two buildings, one on top of the other
      key: `${x}|${z}|${this.spec.base ?? 0}|${f}|${middle ? 'm' : r}`, middle, out: [Math.sin(ry) * way, Math.cos(ry) * way], ends: ([-1, 1] as const).filter((e) => !blind.includes(e)).map((e) => [Math.cos(ry) * e, -Math.sin(ry) * e]),
      // whatever sticks up above the roof can be seen from the other side
      top: f >= this.structure.grid.floors - 1,
    }
    b.at(x, 0, z, ry, () => { if (at) b.at(at.x, 0, at.z, at.turn, () => fill(b)); else fill(b) })
    return this.site.masonry.one(b)
  }
  /** Half extents given in the building's frame, in world axes. */
  across([x, y, z]: readonly [number, number, number], turn = 0): [number, number, number] {
    return Math.abs(Math.sin(this.spec.ry + turn)) > 0.5 ? [z, y, x] : [x, y, z]
  }

  /** Put all of it there. */
  *build(): Generator<void> {
    const { site: s, spec, structure } = this, r = s.rng, { cols, floors } = structure.grid, d = spec.d
    const decor = (i: number): Decor => this.room(i).decor
    for (let i = 0; i < structure.damage.length; i++) {
      this.furnish(i, this.room(i))
      yield
    }
    for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
      const i = structure.index({ c, r: 0, f }), j = structure.index({ c, r: 1, f }), bay = this.bay(i), door = f === 0 && !spec.base && c === cols >> 1, shop = f === 0 && spec.shop !== undefined
      this.slabs[i] = this.piece(i, (b) => slab(b, bay, 0, -ROOM, decor(i), f ? decor(i - cols * 2) : undefined))
      this.slabs[j] = this.piece(j, (b) => slab(b, bay, -ROOM, -d, decor(j), f ? decor(j - cols * 2) : undefined))
      const own: Bay = { ...bay, x: 0 }

      const hole = holeFor(spec, bay, f, door)
      this.wall('front', i, { x: bay.x, z: 0, turn: 0 }, own, hole, (b) => front(b, r, spec, own, hole, f, door, decor(i)), shop ? `${spec.shop?.name}, shopfront` : `${spec.name}, front wall`)
      if (door) this.door(i, { x: bay.x, z: -0.15, turn: 0 }, own, hole, spec.shop ? `${spec.shop.name}, front door` : 'Front door', true)
      else this.pane(i, { x: bay.x, z: -0.14, turn: 0 }, own, hole, shop ? `${spec.shop?.name} window` : f ? 'Upstairs window' : 'Street window', f ? 190 : 420)

      yield
      this.wall('inner', i, { x: bay.x, z: -ROOM, turn: 0 }, own, DOOR, (b) => partition(b, own, DOOR, decor(i), decor(j)), 'Partition wall')
      this.door(i, { x: bay.x, z: -ROOM, turn: 0 }, own, DOOR, 'Bedroom door', false)

      yield
      const rear: Frame = { x: bay.x, z: -d, turn: Math.PI }
      const k = holeFor(spec, bay, 1, false)
      this.wall('side', j, rear, own, k, (b) => plainWall(b, spec, own, k, decor(j)), `${spec.name}, back wall`)
      this.pane(j, { ...rear, z: -d + 0.14 }, own, k, 'Back window', 190)

      for (const e of [-1, 1] as const) if (c === (e < 0 ? 0 : cols - 1)) for (const [cell, z0, z1] of [[i, 0, -ROOM], [j, -ROOM, -d]] as const) this.end(cell, bay, e, z0, z1, decor(cell))
      yield
      // a shop is one big room at the front, whatever goes on behind it
      if (c > 0) for (const [cell, z0, z1] of [[i, -WALL, -ROOM + 0.08], [j, -ROOM - 0.08, -d + WALL]] as const) if (!shop || cell === j) {
        const depth = z0 - z1, at: Frame = { x: bay.x - bay.w / 2, z: (z0 + z1) / 2, turn: 0 }, hh = (bay.y1 - bay.y0) / 2 - 0.16
        this.solidWall('inner', cell - 1, at, [0.1, hh, depth / 2 - 0.02], (bay.y0 + bay.y1) / 2, (b) => partyWall(b, bay, depth, decor(cell - 1), decor(cell)), 'Party wall')
      }
    }
    for (let c = 0; c < cols; c++) {
      const top = structure.index({ c, r: 0, f: floors - 1 }), bay = this.bay(top)
      this.roofs.push(this.piece(top, (b) => roof(b, spec, bay, ([-1, 1] as const).filter((e) => c === (e < 0 ? 0 : cols - 1)), [decor(top), decor(top + cols)])))
      yield
    }
    if (spec.roof === 'flat') for (let c = 0; c < cols; c++) if (r.chance(0.6)) {
      const at = this.to(this.bays[c]?.x ?? 0, 0, r.range(-d + 1.8, -2)), chimney = r.chance(0.45)
      this.rooftop.push(s.add(chimney ? {
        name: 'Chimney', cover: 'building', value: 320, nature: 'bolted', at: [at[0], spec.h + 1.4, at[2]], ry: spec.ry, mass: 32, grip: 130, friction: 0.8, bounce: 0.05, shapes: [{ kind: 'box', half: [0.75, 1.3, 0.45] }], debris: { bit: 'crumb', color: [0xa65a41, 0xc9683f], n: 34 }, onKnock: (t) => s.sound.play('crunch', { at: t.body.translation() }),
        object: prototype('chimney', (b) => { b.box(1.5, 2.6, 0.9, 0, 0, 0, 0xa65a41, LOOK.brick, 0.04); for (const e of [-0.36, 0.36]) b.cyl(0.17, 0.2, 0.55, e, 1.5, 0, 0xc9683f, LOOK.matte, 10) }),
      } : {
        name: 'Air conditioning', cover: 'building', value: 380, nature: 'bolted', at: [at[0], spec.h + 0.56, at[2]], ry: spec.ry, mass: 20, grip: 80, bounce: 0.1, shapes: [{ kind: 'box', half: [0.75, 0.45, 0.55] }], debris: { bit: 'puff', color: [0xb9bcc0, 0xe8f2f5], n: 14 }, onKnock: (t) => s.sound.play('fizz', { at: t.body.translation() }),
        object: prototype('aircon', (b) => b.box(1.5, 0.9, 1.1, 0, 0, 0, 0xb9bcc0, LOOK.metal, 0.06).cyl(0.4, 0.4, 0.08, 0, 0.48, 0, 0x4b505c, LOOK.metal, 14)),
      }))
    }
    if (spec.need > 0) for (let c = 0; c < cols; c++) for (const z of [-3, -d + 3]) {
      const at = this.to(this.bays[c]?.x ?? 0, 0, z)
      this.heaps.push({ piece: s.goods.of(`heap${spec.color}${(c + (z < -4 ? 1 : 0)) % 3}`, (b) => heap(b, spec.color, r), at, c * 1.7), at: new THREE.Vector3(...at) })
    }
    yield
    this.fascia()
  }

  /** Outside wall at one end of a room, split so that no stretch of brick is longer than a bay. */
  private end(cell: number, bay: Bay, e: -1 | 1, z0: number, z1: number, decor: Decor): void {
    const { spec } = this, n = Math.max(1, Math.round((z0 - z1) / 5)), w = (z0 - z1) / n, blind = spec.blind?.includes(e) ?? false
    for (let k = 0; k < n; k++) {
      const own: Bay = { x: 0, w, y0: bay.y0, y1: bay.y1 }, at: Frame = { x: bay.x + (e * bay.w) / 2, z: z0 - w * (k + 0.5), turn: (e * Math.PI) / 2 }
      const tall = bay.y1 - bay.y0, hole: Hole | null = blind ? null : { w: Math.min(1.9, w - 1.4), h: Math.min(2.4, tall - 1.3), lo: 0.8 }
      this.wall('side', cell, at, own, hole, (b) => plainWall(b, spec, own, hole, decor), `${spec.name}, end wall`)
      if (hole) this.pane(cell, { ...at, x: at.x - e * 0.14 }, own, hole, 'Side window', 190)
    }
  }

  private wall(kind: WallKind, cell: number, at: Frame, bay: Bay, hole: Hole | null, fill: (b: Batch) => void, name: string): void {
    const t = kind === 'inner' ? 0.08 : WALL / 2, mid = (bay.y0 + bay.y1) / 2, hh = (bay.y1 - bay.y0) / 2
    const shapes: Shape[] = hole ? surround(bay, hole).filter(([a, b]) => a > 0.02 && b > 0.02).map(([hw, h2, x, y]) => ({ kind: 'box', half: [hw, h2, t], at: [x, y - mid, 0] })) : [{ kind: 'box', half: [bay.w / 2, hh, t] }]
    const off = kind === 'inner' ? 0 : WALL / 2
    this.raise(kind, cell, { ...at, x: at.x - Math.sin(at.turn) * off, z: at.z - Math.cos(at.turn) * off }, mid, shapes, [bay.w / 2, hh, t], this.piece(cell, fill, at, kind === 'inner'), name)
  }
  private solidWall(kind: WallKind, cell: number, at: Frame, half: [number, number, number], y: number, fill: (b: Batch) => void, name: string): void {
    this.raise(kind, cell, at, y, [{ kind: 'box', half }], half, this.piece(cell, fill, at), name)
  }
  private raise(kind: WallKind, cell: number, at: Frame, y: number, shapes: Shape[], half: [number, number, number], piece: number, name: string): void {
    const s = this.site, soft = kind === 'inner'
    const thing = s.add({
      name, cover: 'building', value: soft ? 160 : 340, nature: 'fixed', at: this.to(at.x, y, at.z), ry: this.spec.ry + at.turn, shapes, debris: { bit: 'crumb', color: soft ? [0xe9dfca] : [this.spec.color, this.spec.trim], n: 8 },
      skin: { place: () => undefined, show: (on) => s.masonry.show(piece, on) },
      onStrike: (_, hit) => this.hooks.struck(wall, hit),
    })
    const wall: Wall = { kind, thing, piece, cell, up: true, half: this.across(half, at.turn) }
    this.walls.push(wall)
  }

  private pane(cell: number, at: Frame, bay: Bay, k: Hole, name: string, value: number): void {
    this.panes.push({ cell, thing: this.site.pane({ name, value, w: k.w, h: k.h, at: this.to(at.x, bay.y0 + k.lo + k.h / 2, at.z), ry: this.spec.ry + at.turn, depth: 0.2 }) })
  }
  /** Hangs in its frame until somebody arrives without knocking. */
  private door(cell: number, at: Frame, bay: Bay, k: Hole, name: string, glazed: boolean): void {
    const s = this.site, w = k.w - 0.08, h = k.h - 0.08, style = s.rng.int(0, doorStyles - 1), ry = this.spec.ry + at.turn, spot = this.to(at.x, bay.y0 + k.lo + k.h / 2, at.z)
    const id = s.goods.of(`door${w.toFixed(2)}${h.toFixed(2)}${style}${glazed}`, (b) => doorLeaf(b, w, h, style, glazed), spot, ry)
    this.doors.push({ cell, thing: s.add({
      name, cover: 'building', value: glazed ? 380 : 180, nature: 'bolted', tally: { what: 'doors', id: doors++ }, at: spot, ry, mass: glazed ? 26 : 14, grip: glazed ? 45 : 26, friction: 0.5, bounce: 0.15, shapes: [{ kind: 'box', half: [w / 2, h / 2, 0.05] }],
      debris: { bit: 'crumb', color: [0x8a5a3a, 0xc08f5f], n: 14 }, skin: { place: (p, q) => s.goods.place(id, p, q), show: (on) => s.goods.show(id, on) },
      onKnock: (t) => s.sound.play('door', { at: t.body.translation() }),
    }) })
  }

  private furnish(cell: number, room: Room): void {
    const { spec, to } = this, { c, r: row, f } = this.structure.cell(cell), bay = this.bay(cell), z0 = row ? -ROOM : 0
    const where = f === 0 && !spec.base ? (spec.shop?.name ?? 'Ground floor') : `${DOORPLATE[spec.tenants]} ${f + (spec.base ? 4 : 0)}${String.fromCharCode(65 + c)}`
    const goods = room.put.map((put) => ({ put, ...this.item(put.key, room.tint, to(bay.x + put.x, bay.y0 + 0.17 + put.lift, z0 - put.z), spec.ry + put.turn) }))
    for (const { thing } of goods) this.contents.push({ thing, cell })
    this.rooms.set(cell, {
      goods, people: [], lost: false, w: bay.w, deep: row ? spec.d - ROOM : ROOM, front: row === 0, ends: ([-1, 1] as const).filter((e) => c === (e < 0 ? 0 : this.structure.grid.cols - 1) && !spec.blind?.includes(e)), shop: spec.shop !== undefined && f === 0 && row === 0, tenants: spec.tenants, yaw: spec.ry,
      spot: (x, z) => new THREE.Vector3(...to(bay.x + x, bay.y0 + 1.01, z0 - z)), id: suites--, room, name: `${room.name}, ${where}`, visited: false, at: new THREE.Vector3(...to(bay.x, (bay.y0 + bay.y1) / 2, z0 - (row ? (spec.d - ROOM) / 2 : ROOM / 2))) })
  }
  private item(key: ItemKey, tint: Tint, at: [number, number, number], ry: number): { thing: Thing; piece: number } {
    const s = this.site, it = ITEMS[key], [hx, hy, hz] = it.half
    at[1] += hy
    const id = s.goods.of(it.build.length > 1 ? `${key}|${tint.join()}` : key, (b) => it.build(b, tint), at, ry), cash = it.cash ?? 0, lift = it.lift ?? ((it.bounce ?? 0) > 1 ? 7 : 0)
    return { piece: id, thing: s.add({
      groups: CONTENTS, name: it.name, cover: it.cover ?? 'contents', value: it.value, nature: 'loose', at, ry, mass: it.mass, friction: 0.5, bounce: Math.min(LIVELY, it.bounce ?? 0.2), shapes: [{ kind: 'box', half: [hx, hy, hz] }],
      ...(it.debris ? { debris: it.debris } : {}), ...(it.mark ? { mark: it.mark } : {}),
      skin: { place: (p, q) => s.goods.place(id, p, q), show: (on) => s.goods.show(id, on) },
      onKnock: (t) => {
        const p = where(t)
        if (cash) this.hooks.spill(p, cash)
        if (it.sound) s.sound.play(it.sound, { at: p })
        // half the kitchens in town would go up, one after the other, if it did not take a guest
        const near = s.events.claimant()?.distanceTo(p) ?? 99
        if (it.bang && near < GUEST) s.events.explode(p, it.bang)
        if (lift) s.events.updraught(p, 3, lift)
      },
    }) }
  }

  private fascia(): void {
    const { spec, site: s, to } = this, shop = spec.shop
    if (!shop || spec.h <= 7) return
    const w = spec.w - 1
    this.signs.push(...board(s, { name: `${shop.name} sign`, lines: [shop.name.toUpperCase()], w: w * 0.86, h: 0.72, bg: shop.signBg, ink: shop.signInk, at: to(0, 4.2, 0.24), ry: spec.ry }))
    // striped canvas: the best trampoline money can buy
    const canvas = new Batch(), n = Math.round(w / 0.62), aw = w / n
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + aw * (i + 0.5), c = shop.awning[i % 2 ? 1 : 0]
      canvas.box(aw, 0.08, 2.1, x, 0.13, 0.05, c, LOOK.matte, 0, { rx: 0.36 })
      canvas.cyl(aw / 2, aw / 2, 0.07, x, -0.27, 1.03, c, LOOK.matte, 12, { rx: Math.PI / 2 })
    }
    this.signs.push(s.add({ name: `${shop.name} awning`, cover: 'building', value: 380, nature: 'bolted', at: to(0, 3.05, 1.3), ry: spec.ry, bounce: 0.95, mass: 60, grip: 1100, object: canvas.mesh(), shapes: [{ kind: 'box', half: [w / 2, 0.22, 1] }] }))
  }
}
