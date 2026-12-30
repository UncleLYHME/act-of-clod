import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { cracks } from '../gfx/surface.ts'
import type { Shape, Strike, Thing } from '../physics/thing.ts'
import { crashDamage, Structure } from '../rules/structure.ts'
import { Collapse, type Loosened, type Lump, type Slab } from './collapse.ts'
import { place, type Site } from './context.ts'
import { baysOf, GROUND, ROOM, type Bay } from './facade.ts'
import { boardroomAbove, FLIGHT, HALL_END, levelOf } from './interiors.ts'
import type { Room } from './rooms/deal.ts'
import { Shell, type Suite, type Wall, type WallKind } from './shell.ts'
import type { BuildingSpec } from './specs.ts'

/** Speed (m/s, straight into it) that goes through a wall, and the share of speed left afterwards. */
const TOUGH: Record<WallKind, { speed: number; keep: number }> = { front: { speed: 14, keep: 0.62 }, side: { speed: 15.5, keep: 0.58 }, inner: { speed: 6, keep: 0.86 } }
/** Things heavier than this hit like a vehicle. */
const HEAVY = 90

const V = new THREE.Vector3()

/** A street building made of rooms. Windows and walls break, storeys give way, and all of it goes back on `reset`. */
export class Building {
  readonly spec: BuildingSpec
  readonly structure: Structure
  readonly shell: Shell
  collapse: Collapse | null = null
  /** Earlier ones: a building can go in two goes. */
  private readonly ruins: Collapse[] = []
  private readonly site: Site
  private readonly to: Shell['to']
  private core!: Thing
  private readonly bays: readonly Bay[]
  /** Each column owns a slab and any parapets or dormers resting on it. */
  private readonly roofFrom: number[] = []
  /** Several limbs land within a few milliseconds; that is one blow, not five. */
  private recent = { cell: -1, amount: 0, left: 0 }
  private groan = 0
  private touched = false
  /** Does things in the name of whoever is to blame for the state it is in. Null if that is the claimant. */
  private culprit: ReturnType<Site['events']['attribute']> = null

  constructor(site: Site, spec: BuildingSpec, rooms: readonly Room[]) {
    this.site = site
    this.spec = spec
    const { cols, floors, bays } = baysOf(spec)
    this.bays = bays
    this.structure = new Structure({ cols, rows: 2, floors }, spec.need)
    this.shell = new Shell(site, spec, this.structure, bays, rooms, { struck: (w, s) => this.struck(w, s), spill: (at, n) => this.spill(at, n) })
    this.to = this.shell.to
  }
  /** Nothing of it is there until this is done. */
  *raise(): Generator<void> {
    const { site, spec } = this
    yield* this.shell.build()
    const shapes: Shape[] = []
    for (let i = 0; i < this.structure.damage.length; i++) shapes.push(this.floor(i))
    for (const roof of this.shell.roofs) {
      this.roofFrom.push(shapes.length)
      shapes.push(...roof.shapes)
    }
    this.core = site.add({
      name: spec.name, cover: spec.cover ?? 'building', value: 260, nature: 'fixed', at: [spec.x, 0, spec.z], ry: spec.ry, shapes, debris: { bit: 'crumb', color: [spec.color, spec.trim], n: 8 },
      onStrike: (_, s) => { this.strike(this.nearest(s.at), s); return 0 },
    })
  }

  /** Whether a spot on the ground is within `pad` metres of the walls. */
  near(x: number, z: number, pad: number): boolean {
    const l = this.local(new THREE.Vector3(x, 0, z))
    return Math.abs(l.x) < this.spec.w / 2 + pad && l.z < pad && l.z > -this.spec.d - pad
  }
  get standing(): boolean {
    return this.structure.standing === this.structure.grid.floors
  }
  /** Something is about to happen, or happening. */
  get busy(): boolean {
    return this.structure.giving !== null || (this.collapse?.moving ?? false)
  }

  /** Coming down, and not because of the claimant. */
  get theirs(): boolean {
    return (this.structure.giving !== null && this.culprit !== null) || (this.collapse !== null && this.collapse.moving && this.collapse.culprit !== null)
  }

  /** Floor of a cell in the building's frame. */
  private floor(i: number): Shape {
    const b = this.shell.bay(i), back = this.structure.cell(i).r === 1, d = back ? this.spec.d - HALL_END : HALL_END
    return { kind: 'box', half: [b.w / 2, 0.15, d / 2], at: [b.x, b.y0, back ? -(this.spec.d + HALL_END) / 2 : -HALL_END / 2] }
  }
  private struck(w: Wall, s: Strike): number {
    const heavy = s.by !== null && s.by.mass > HEAVY, worn = this.structure.damage[w.cell] ?? 0, { speed, keep } = TOUGH[w.kind]
    if (w.kind !== 'inner') this.strike(w.cell, s)
    if (s.speed * (heavy ? 1.8 : s.by ? 0.6 : 1 / this.site.breach) < speed * (1 - worn * 0.65)) return 0
    this.breach(w, s.v)
    return keep
  }

  /** Banknotes. Everybody likes banknotes. */
  spill(at: THREE.Vector3, n: number): void {
    this.site.particles.burst('cash', at, { n, speed: 7, size: 0.13, life: 4.5, color: [0x7fb069, 0x9fc98a, 0x6fa05a], spread: 0.6, push: { x: 0, y: 2.5, z: 0 } })
    this.site.sound.play('cash', { at })
  }

  /** Cell nearest to a point in the world, among those still standing. */
  private nearest(p: THREE.Vector3): number {
    const { cols } = this.structure.grid, l = this.local(p)
    const c = clamp(Math.floor(((l.x + this.spec.w / 2) / this.spec.w) * cols), 0, cols - 1)
    let f = 0
    while (f < this.structure.standing - 1 && l.y > (this.bays[f * cols]?.y1 ?? 0)) f++
    return this.structure.index({ c, r: l.z > -HALL_END ? 0 : 1, f })
  }
  /** Across the frontage, height and distance towards the street. */
  local(p: THREE.Vector3): { x: number; y: number; z: number } {
    const { x, z, ry } = this.spec, dx = p.x - x, dz = p.z - z
    return { x: dx * Math.cos(ry) - dz * Math.sin(ry), y: p.y, z: dx * Math.sin(ry) + dz * Math.cos(ry) }
  }

  strike(cell: number, s: Strike): void {
    const heavy = s.by !== null && s.by.mass > HEAVY
    let amount = crashDamage(s.speed + (heavy ? 10 : 0)) * (s.by && !heavy ? 0.3 : 1)
    if (this.recent.left > 0 && this.recent.cell === cell) amount -= this.recent.amount
    if (amount <= 0.02) return
    this.recent = { cell, amount: amount + (this.recent.left > 0 && this.recent.cell === cell ? this.recent.amount : 0), left: 0.2 }
    this.hurt(cell, amount, s.at)
  }

  /** Whoever did some damage answers for what comes down later. Once it is the claimant, it stays that way. */
  private touch(): void {
    const run = this.site.events.attribute()
    if (!run || !this.touched) this.culprit = run
    this.touched = true
  }
  private hurt(cell: number, amount: number, at: THREE.Vector3): void {
    if (this.structure.standing === 0) return
    if (this.structure.hurt(cell, amount).length) this.touch()
    cracks.add(at, 0.9 + amount * 3.4)
    this.site.sound.play('crack', { k: 0.3 + amount * 0.7, at })
    if (amount > 0.3) this.site.particles.burst('puff', at, { n: 5, speed: 3, size: 0.45, life: 1.1, color: [0xd9c8b0], spread: 0.6 })
  }

  /** Something went off nearby. */
  blast(at: THREE.Vector3, radius: number, power: number): void {
    const { rows, cols } = this.structure.grid, reach = radius * 0.8
    // most of the town is nowhere near it
    if (!this.near(at.x, at.z, reach)) return
    const hits: { cell: number; d: number; at: THREE.Vector3 }[] = []
    for (let i = 0; i < this.structure.standing * rows * cols; i++) {
      const b = this.shell.bay(i), z = this.structure.cell(i).r ? -ROOM - 1 : 0
      const p = new THREE.Vector3(...this.to(b.x, (b.y0 + b.y1) / 2, z)), d = p.distanceTo(at)
      if (d < reach) hits.push({ cell: i, d, at: p })
    }
    hits.sort((a, b) => a.d - b.d).slice(0, 4).forEach((h) => this.hurt(h.cell, power * 0.75 * (1 - h.d / reach), h.at))
    for (const w of this.shell.walls) if (w.up && V.copy(w.thing.home.p).distanceTo(at) < reach * 0.55 * power) this.breach(w, V.sub(at).normalize().multiplyScalar(12))
  }

  private breach(w: Wall, v: THREE.Vector3): void {
    if (!w.up) return
    w.up = false
    w.thing.remove()
    const { particles: p, sound } = this.site, soft = w.kind === 'inner', at = w.thing.home.p, push = { x: v.x * 0.4, y: v.y * 0.25 + 1, z: v.z * 0.4 }
    const color = soft ? [0xe9dfca, 0xd9cbb0] : [this.spec.color, this.spec.color, this.spec.trim, 0x8a7a70]
    p.burst('crumb', at, { n: soft ? 16 : 34, speed: 5, size: soft ? 0.14 : 0.26, life: soft ? 2.5 : 6, color, spread: 1.7, push })
    p.burst('puff', at, { n: soft ? 5 : 12, speed: 4, size: 0.6, life: 1.5, color: [0xd9c8b0, 0xc9b8a4], spread: 1.4, push })
    if (!soft) this.site.rubble.toss(at, 2, { v: push, speed: 3, spread: 0.8, color: [this.spec.color, this.spec.trim] })
    sound.play('crunch', { k: soft ? 0.5 : 1, at })
    // nothing left to hang from
    for (const door of this.shell.doors) if (door.cell === w.cell && door.thing.home.p.distanceTo(at) < 1.2) door.thing.loosen()
    if (soft) return
    if (this.structure.hurt(w.cell, 0.12).length) this.touch()
    for (const pane of this.shell.panes) if (pane.cell === w.cell && pane.thing.state !== 'gone' && pane.thing.home.p.distanceTo(at) < 1.2) pane.thing.remove()
    if (this.structure.cell(w.cell).f === 0 && w.kind === 'front') for (const t of this.shell.signs) t.loosen()
  }

  /** Cell a point is inside of, if that part is still standing. */
  private inside(p: THREE.Vector3): number | null {
    const l = this.local(p), { d, w, h, base = 0 } = this.spec
    if (l.z > -0.7 || l.z < -d || Math.abs(l.x) > w / 2 || l.y > h || l.y < base) return null
    const cell = this.nearest(p)
    const b = this.shell.bay(cell)
    return this.structure.cell(cell).f < this.structure.standing && l.y <= b.y1 ? cell : null
  }
  /** Passing a door on the landing is not a visit to the room behind it. */
  locate(p: THREE.Vector3): { level: number; area: 'Hall' | 'Stairs' | 'Office' | 'Room'; suite?: Suite } | null {
    const { shell, spec } = this, { well } = shell
    const l = this.local(p)
    if (l.z > -0.7 || l.z < -spec.d || Math.abs(l.x) > spec.w / 2) return null
    const spine = well && l.z < -HALL_END && Math.abs(l.x - well.x) < FLIGHT
    const stairs = spine && l.z >= -well.end
    // A walker's centre remains above the roof for the first few treads.
    if (stairs && spec.roof === 'bare' && l.y >= spec.h && l.y < spec.h + 1.1) {
      return { level: this.structure.grid.floors - 1, area: 'Stairs' }
    }
    if (boardroomAbove(spec) && l.y > spec.h && l.y < 13 && this.structure.standing === this.structure.grid.floors) return { level: 2, area: stairs ? 'Stairs' : 'Office' }
    const i = this.inside(p)
    if (i === null) return null
    const level = levelOf(spec, this.structure.cell(i).f)
    if (stairs) return { level, area: 'Stairs' }
    if (spine || (l.z < -ROOM && l.z >= -HALL_END)) return { level, area: 'Hall' }
    return { level, area: 'Room', suite: shell.rooms.get(i) }
  }
  roomAt(p: THREE.Vector3): Suite | undefined {
    return this.locate(p)?.suite
  }
  /** Room at a point, if nobody has called yet. */
  visit(p: THREE.Vector3): Suite | null {
    const room = this.roomAt(p)
    if (!room || room.visited) return null
    room.visited = true
    this.spill(room.at, 14)
    if (room.room.secret) this.site.events.secret(room.room.secret, room.at.clone(), this.outwards)
    return room
  }
  private get outwards(): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(this.spec.ry), 0, Math.cos(this.spec.ry))
  }
  /** Which side to look in from, for somebody indoors: whichever outside wall is nearer. `was` is where they were being watched from, in this building or the one next door: the other side has to be clearly better than that. */
  outlook(p: THREE.Vector3, was: THREE.Vector3 | null = null): { out: THREE.Vector3; depth: number } | null {
    if (this.inside(p) === null) return null
    const front = -this.local(p).z, back = this.spec.d - front, out = this.outwards, same = was ? was.dot(out) : 0
    return front <= back + (same > 0.5 ? 5 : same < -0.5 ? 1 : 3) ? { out, depth: front } : { out: out.negate(), depth: back }
  }

  step(h: number): void {
    if (this.culprit) this.culprit(() => this.advance(h))
    else this.advance(h)
  }
  private advance(h: number): void {
    this.recent.left -= h
    for (const r of this.ruins) r.step(h)
    this.collapse?.step(h)
    // what is left waits its turn
    if (!this.touched || this.structure.standing === 0 || this.collapse?.coming) return
    const was = this.structure.giving, top = this.structure.standing, fell = this.structure.tick(h), now = this.structure.giving
    if (now !== null && was === null) this.creak(now)
    if (now !== null) {
      this.groan -= h
      if (this.groan <= 0) this.shed(now)
    }
    if (fell !== null) this.fall(fell, top)
  }

  private spot(f: number): THREE.Vector3 {
    const { cols } = this.structure.grid, b = this.shell.bay(this.structure.index({ c: this.site.rng.int(0, cols - 1), r: 0, f }))
    return new THREE.Vector3(...this.to(b.x + this.site.rng.range(-1.5, 1.5), this.site.rng.range(b.y0 + 0.3, b.y1), 0))
  }
  private creak(f: number): void {
    this.groan = 0
    const at = this.spot(f)
    this.site.sound.play('creak', { at })
    this.site.events.building('giving', at, this.outwards)
  }
  /** Cracks race across a storey that has had enough. */
  private shed(f: number): void {
    this.groan = 0.16
    const at = this.spot(f)
    cracks.add(at, this.site.rng.range(1.4, 2.8))
    this.site.particles.burst('crumb', at, { n: 5, speed: 2, size: 0.14, life: 2.5, color: [this.spec.color, this.spec.trim], spread: 0.8 })
    this.site.particles.burst('puff', at, { n: 2, speed: 1.5, size: 0.4, life: 1, color: 0xd9c8b0, spread: 0.8 })
    this.site.sound.play('crack', { k: 0.5, at })
  }

  /** Storey `f` has gone, and takes everything above it along. There were `top` of them. */
  private fall(f: number, top: number): void {
    const { site: s, structure, spec, to } = this, { cols } = structure.grid, r = s.rng
    const again = top < structure.grid.floors
    if (this.collapse) this.ruins.push(this.collapse)
    this.collapse = null
    const from = f * cols * 2, lean = structure.lean(f), drop = (this.bays[f * cols]?.y1 ?? GROUND) - (this.bays[f * cols]?.y0 ?? 0)
    for (const t of [...this.shell.signs, ...this.shell.rooftop, ...s.signs.filter((x) => x.building === spec.name).flatMap((x) => x.things)]) t.loosen()

    const lumps: Lump[] = [], color = [spec.color, spec.color, spec.trim, 0x8a7a70]
    for (let i = from; i < top * cols * 2; i++) {
      const cell = structure.cell(i), b = this.shell.bay(i)
      if (cell.f > f) {
        const at = new THREE.Vector3(...to(b.x, (b.y0 + b.y1) / 2, cell.r ? -(spec.d + HALL_END) / 2 : -HALL_END / 2))
        lumps.push({ at, level: cell.f - f, tall: (b.y1 - b.y0) / 2, release: () => this.release(i, at, top) })
        continue
      }
      this.vacate(i)
      for (const c of this.shell.contents) if (c.cell === i) c.thing.body.wakeUp()
      // the floor of the lost storey stays on as the roof of the one below
      if (f === 0) this.unroof(i)
      if (cell.r === 0) this.dust(b, r.range(-ROOM, 0))
      for (const w of this.shell.walls) if (w.cell === i) {
        if (w.up && w.kind !== 'inner') s.rubble.toss(w.thing.home.p, 1, { speed: 4, spread: 1.2, color })
        this.clear(w)
      }
    }
    if (!lumps.length) {
      for (let i = structure.damage.length; i < this.core.colliders.length; i++) this.core.colliders[i]?.setEnabled(false)
      for (const roof of this.shell.roofs) s.masonry.show(roof.piece, false)
    }
    // the last collapse left a floor behind for a roof, and there is nothing under it now
    if (!lumps.length) for (let i = top * cols * 2; i < Math.min(structure.damage.length, (top + 1) * cols * 2); i++) this.unroof(i)
    const y0 = this.bays[f * cols]?.y0 ?? 0
    const heap = (): void => {
      for (const h of this.shell.heaps) {
        s.goods.place(h.piece, V.copy(h.at).setY(y0 + 0.3), new THREE.Quaternion())
        s.goods.show(h.piece, true)
      }
    }
    if (!lumps.length) heap()

    const side = spec.detached ? lean.x : 0, z = spec.detached ? lean.z : 1, l = Math.hypot(side, z) || 1
    const dir = new THREE.Vector3(...place(0, 0, spec.ry)(side / l, 0, z / l))
    if (lumps.length) this.collapse = new Collapse(s, { name: spec.name, lumps, dir, floor: y0, color, landed: heap })
    const at = new THREE.Vector3(...to(0, y0 + drop + 2, 0))
    s.sound.play('rumble', { at })
    s.sound.play('boom', { at })
    // it only counts as a building the first time
    if (again) s.events.smashed({ id: this.core.id + (1 + structure.grid.floors - top) * 1e6, name: `${spec.name}, the rest of it`, cover: 'building', value: 1500 + lumps.length * 160 }, at)
    else s.events.consequence({ id: this.core.id + 1e6, name: `${spec.name}, all of it`, cover: 'building', value: 3000 + lumps.length * 160 }, at)
    s.events.building('falling', at, this.outwards)
  }

  /** Takes away a floor that was left open to the sky. Returns its picture. */
  private unroof(i: number): number | undefined {
    this.core.colliders[i]?.setEnabled(false)
    const id = this.shell.slabs[i]
    if (id !== undefined) this.site.masonry.show(id, false)
    return id
  }
  private clear(w: Wall): void {
    w.up = false
    if (w.thing.state !== 'gone') w.thing.remove()
  }
  /** Nobody lives here any more. */
  private vacate(i: number): void {
    for (const flight of this.shell.flights) if (flight.cell === i) flight.thing.remove()
    for (const p of this.shell.panes) if (p.cell === i && p.thing.state !== 'gone') p.thing.remove()
    for (const d of this.shell.doors) if (d.cell === i) d.thing.loosen()
    const suite = this.shell.rooms.get(i)
    if (!suite) return
    suite.lost = true
    for (const t of suite.people) t.loosen()
  }
  /** One room comes away from the building, with everything that is still in it. */
  private release(i: number, at: THREE.Vector3, top: number): Loosened {
    const { structure, spec, site: s } = this, cell = structure.cell(i), floor = this.shell.slabs[i]
    this.vacate(i)
    this.core.colliders[i]?.setEnabled(false)
    const pieces = floor === undefined ? [] : [floor], shapes = [this.turned(this.floor(i), at)], slabs: Slab[] = []
    for (const w of this.shell.walls) if (w.cell === i) {
      const { up, piece, thing } = w, v = thing.home.p, [hx, hy, hz] = w.half
      this.clear(w)
      if (!up) continue
      s.masonry.show(piece, true)
      pieces.push(piece)
      if (w.kind === 'inner') continue
      const half = [Math.max(0.1, hx - 0.1), hy - 0.1, Math.max(0.1, hz - 0.1)] as const
      shapes.push({ kind: 'box', half: [...half], at: [v.x - at.x, 0, v.z - at.z] })
      slabs.push({ piece, at: v.clone(), half })
    }
    if (cell.f === top - 1 && top < structure.grid.floors) {
      const j = i + structure.grid.cols * 2, id = this.unroof(j)
      if (id !== undefined) {
        s.masonry.show(id, true)
        pieces.push(id)
      }
      shapes.push(this.turned(this.floor(j), at))
    }
    if (cell.f === structure.grid.floors - 1 && cell.r === 1) {
      const roof = this.shell.roofs[cell.c], first = this.roofFrom[cell.c]
      if (roof && first !== undefined) {
        pieces.push(roof.piece)
        roof.shapes.forEach((shape, i) => {
          shapes.push(this.turned(shape, at))
          this.core.colliders[first + i]?.setEnabled(false)
        })
      }
    }
    // whatever has already been knocked out into the street stays there
    const b = this.shell.bay(i), cargo = this.shell.contents.filter(({ cell: c, thing: t }) => {
      if (c !== i || t.state === 'gone') return false
      const l = this.local(V.copy(t.body.translation() as THREE.Vector3))
      return Math.abs(l.x - b.x) < b.w / 2 + 0.3 && l.y > b.y0 - 0.2 && l.y < b.y1 + 0.2 && l.z < 0.3 && l.z > -spec.d - 0.3
    }).map((c) => c.thing)
    return { shapes, pieces, slabs, cargo }
  }

  private turned(k: Shape, at: THREE.Vector3): Shape {
    if (k.kind !== 'box') return k
    const [x, y, z] = k.at ?? [0, 0, 0], w = this.to(x, y, z), [hx, hy, hz] = this.shell.across(k.half)
    return { kind: 'box', half: [hx * 0.97, hy * 0.97, hz * 0.97], at: [w[0] - at.x, w[1] - at.y, w[2] - at.z] }
  }
  private dust(b: Bay, z: number): void {
    const at = V.set(...this.to(b.x, (b.y0 + b.y1) / 2, z)), p = this.site.particles
    p.burst('puff', at, { n: 13, speed: 8, size: 1.1, life: 2.8, color: [0xcbb8a4, 0xb5a496, 0xdccbb6], spread: 2 })
    p.burst('crumb', at, { n: 16, speed: 8, size: 0.3, life: 6, color: [this.spec.color, this.spec.trim], spread: 2 })
  }

  reset(): void {
    for (const c of this.ruins) c.clear()
    this.ruins.length = 0
    this.collapse?.clear()
    this.collapse = null
    this.structure.reset()
    this.touched = false
    this.culprit = null
    this.recent.left = 0
    // switching on a floor that is on already wakes everything that stands on it
    for (const c of this.core.colliders) if (!c.isEnabled()) c.setEnabled(true)
    for (const id of this.shell.slabs) if (id !== undefined) this.site.masonry.home(id)
    for (const roof of this.shell.roofs) this.site.masonry.home(roof.piece)
    for (const w of this.shell.walls) {
      w.up = true
      this.site.masonry.home(w.piece)
    }
    for (const h of this.shell.heaps) this.site.goods.show(h.piece, false)
    for (const room of this.shell.rooms.values()) room.visited = room.lost = false
  }
}
