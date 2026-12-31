import type { Machine } from './city/machine.ts'
import type { Volume } from './city/lending.ts'
import { Vector3 } from 'three'
import type { Thing } from '../physics/thing.ts'
import type { ItemKey } from './rooms/items.ts'

/** A point on the front of an object. A seat's point is on the cushion,
 * directly below the hips. It goes out of service when the object moves. */
export interface Fixture {
  thing: Thing
  at: Vector3
  yaw: number
  /** Picnic benches are reached from behind, facing into the table. */
  entryYaw?: number
  kind: 'seat' | 'shelf' | 'pickup' | 'switch'
  machine?: Machine
  remote?: { receiver: Machine; press(): void }
  book?: Volume
}

const cell = (x: number, z: number) => Math.floor(x / 4) * 4096 + Math.floor(z / 4)

export class Fixtures {
  readonly all: Fixture[] = []
  readonly loose = new Set<Volume>()
  private readonly shelves: Fixture[] = []

  readonly running = new Set<Machine>()

  step(h = 0) {
    for (const controller of this.running) controller.step(h)
    for (const shelf of this.shelves) {
      if (shelf.thing.displaced && shelf.book?.location === 'shelf') shelf.book.spill()
    }
  }
  private readonly cells = new Map<number, Fixture[]>()

  add(thing: Thing, kind: Fixture['kind'], x: number, y: number, z: number): Fixture {
    const at = new Vector3(x, y, z).applyQuaternion(thing.home.q).add(thing.home.p)
    const fixture = { thing, at, yaw: thing.spec.ry ?? 0, kind }
    this.all.push(fixture)
    if (kind === 'shelf') this.shelves.push(fixture)
    this.file(fixture)
    return fixture
  }

  /** An open deck can cross many cells. Move its seats between bins
   * only when the two-metre approach crosses a boundary. */
  slide(f: Fixture, x: number, z: number) {
    const move = cell(f.at.x - 2, f.at.z - 2) !== cell(x - 2, z - 2)
    if (move) this.file(f, true)
    f.at.set(x, f.at.y, z)
    if (move) this.file(f)
  }

  private file(fixture: Fixture, remove = false) {
    const { at } = fixture
    // Duplicate only at tile edges. No scanning the whole town for a
    // button prompt as we walk. Keep the actual reach below two metres.
    const sx = Math.floor((at.x - 2) / 4), sz = Math.floor((at.z - 2) / 4)
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const key = (sx + i) * 4096 + sz + j
      const list = this.cells.get(key)
      if (remove) {
        const n = list?.indexOf(fixture) ?? -1
        if (list && n >= 0) list.splice(n, 1)
        if (!list?.length) this.cells.delete(key)
      } else if (list) list.push(fixture)
      else this.cells.set(key, [fixture])
    }
  }

  near(p: { x: number; z: number }) { return this.cells.get(cell(p.x, p.z)) }

  furniture(thing: Thing, key: ItemKey) {
    if (key === 'sofa') this.add(thing, 'seat', 0, .02, .109)
    if (key === 'armchair') this.add(thing, 'seat', 0, .07, .101)
  }
}
