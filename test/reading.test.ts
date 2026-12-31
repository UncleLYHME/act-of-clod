import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Vector3 } from 'three'
import type { FlingWorld } from '../src/game/fling.ts'
import { Reader } from '../src/game/reading.ts'
import { closestFixture } from '../src/game/sitting.ts'
import { Batch } from '../src/gfx/batch.ts'
import { Physics, RAPIER, STEP } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import { hints } from '../src/ui/hints.ts'
import { editions } from '../src/world/city/editions.ts'
import { libraryShell } from '../src/world/city/library.ts'
import { bookcase } from '../src/world/city/stacks.ts'
import { library } from '../src/world/city/venues.ts'
import type { Site } from '../src/world/context.ts'
import { Fixtures } from '../src/world/fixtures.ts'

await RAPIER.init()

function stacks(t: TestContext) {
  const physics = new Physics(), { world } = physics
  t.after(() => world.free())
  const fixtures = new Fixtures()
  const shown: boolean[] = []
  const goods = { of: () => shown.push(true) - 1, show: (id: number, on: boolean) => { shown[id] = on }, place() {} }
  const add = (spec: ThingSpec) => {
    const o = new Thing(physics, spec)
    physics.add(o)
    return o
  }
  const sound = { play() {} }
  const s = { fixtures, goods, add, sound } as unknown as Site
  const rack = bookcase(s, library, 0, 0, 0, 'low', 1)
  bookcase(s, library, 0, 2.5, Math.PI, 'low', 2)
  const shelf = fixtures.all[0]!, book = shelf.book!, pos = shelf.at.clone().add(new Vector3(0, -.25, .54))
  const walker = { pos, vel: new Vector3(), yaw: Math.PI, grounded: true }
  const w = { physics, walker, town: { fixtures }, sound, say() {} } as unknown as FlingWorld
  world.step()
  return { w, shelf, book, world, rack, shown, add, fixtures }
}

test('only the rack the book came from accepts it and reset restores the closed copy', t => {
  const { w, shelf, book, shown, fixtures } = stacks(t)
  assert.equal(closestFixture(w, 0), shelf)
  assert.equal(closestFixture(w, Math.PI), fixtures.all[1])
  book.take()
  assert.equal(closestFixture(w, 0), undefined)
  assert.equal(closestFixture(w, 0, book), shelf)
  assert.equal(closestFixture(w, Math.PI, book), undefined)
  book.show(shelf.at, book.thing.home.q, true)
  assert.deepEqual(shown.slice(1, 3), [false, true])
  book.thing.reset()
  assert.deepEqual(shown.slice(1, 3), [true, false])
  assert.equal(book.location, 'shelf')
  assert.equal(book.thing.body.isEnabled(), false)
})

test('a barrier entering the reach on the exact pickup frame blocks the transfer', t => {
  const { w, shelf, book, world, add } = stacks(t)
  const reader = new Reader(w, shelf, book)
  reader.step(STEP)
  reader.step(.235)
  const { x, z } = shelf.at
  add({ at: [x, 1, z + .23], name: 'Pane', cover: 'building', nature: 'fixed', shapes: [{ kind: 'box', half: [1, 1, .026] }], value: 50 })
  world.step()
  reader.step(STEP)
  assert.ok(reader.done)
  assert.equal(book.location, 'shelf')
})

test('a fallen stack spills one book once, leaving another reader’s copy alone', t => {
  const { book, rack, fixtures } = stacks(t)
  rack.loosen()
  const other = fixtures.all[1]!.book!
  other.take()
  other.shelf.thing.loosen()
  fixtures.step()
  assert.equal(book.location, 'loose')
  assert.equal(other.location, 'held')
  assert.equal(fixtures.loose.size, 1)
  book.thing.body.setTranslation({ x: 5, y: 1, z: 3 }, true)
  fixtures.step()
  assert.equal(book.thing.body.translation().x, 5)
  book.thing.reset()
  assert.equal(fixtures.loose.size, 0)
})

test('library glass, roof and door opening agree at both distances', () => {
  const shell = libraryShell()
  assert.equal(shell.panes.length, 24)
  for (const draft of [true, false]) {
    const b = new Batch()
    assert.deepEqual(libraryShell(b, draft), shell)
    const g = b.bake()
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    assert.ok(min.y < .05 && max.y > 6)
    assert.ok([min.x, min.z, max.x, max.z].every(x => Math.abs(x) < 10.5))
    g.dispose()
  }
  for (const part of shell.shapes) {
    if (part.kind !== 'box') continue
    const [x, y, z] = part.at!, [w, h, d] = part.half
    if (z + d >= 7.5 && y - h < 2.12) assert.ok(Math.abs(x) - w >= .71)
  }
})

test('reading a page offers exactly the applicable actions', () => {
  const story = editions[0]!
  const page = { ...story, count: story.pages.length, number: 1, text: story.pages[0]! }
  const m = { kind: 'foot', car: 'Close', book: true, page } as const
  assert.deepEqual(hints('keys', m), [['Q', 'Next page', true], ['E', 'Close', true]])
  page.number = page.count
  assert.deepEqual(hints('pad', m), [['B', 'Close', true]])
  assert.ok(!hints('keys', { kind: 'foot', book: true, seated: true, car: 'Stand' }).some(a => a[0] === 'G'))
})
