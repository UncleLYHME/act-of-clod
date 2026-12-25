import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Batch } from '../src/gfx/batch.ts'
import { PLANS } from '../src/world/plans.ts'
import { baysOf, ROOM } from '../src/world/facade.ts'
import { deal } from '../src/world/rooms/deal.ts'
import { BACKS } from '../src/world/rooms/backs.ts'
import { FLATS } from '../src/world/rooms/flats.ts'
import { ITEMS } from '../src/world/rooms/items.ts'
import { OFFICES } from '../src/world/rooms/offices.ts'
import { BANK, COUNCIL, HOTEL } from '../src/world/rooms/places.ts'

const town = deal(PLANS), rooms = town.flat()

test('no two rooms in town are the same', () => {
  const titles = new Map<string, number>(), looks = new Map<string, number>(), count = (m: Map<string, number>, k: string): void => void m.set(k, (m.get(k) ?? 0) + 1)
  for (const r of rooms) {
    count(titles, r.name)
    const { paper, pattern, floor, boards, art } = r.decor
    count(looks, [paper, pattern, floor, boards, ...art, ...r.put.map((p) => p.key).sort()].join())
  }
  assert.ok(rooms.length > 900)
  assert.deepEqual([...titles].filter(([, n]) => n > 1), [])
  assert.deepEqual([...looks].filter(([, n]) => n > 1), [])
})

test('nobody in a building has the same furniture as a neighbour', () => {
  town.forEach((own, i) => {
    const sets = own.map((r) => r.put.map((p) => p.key).sort().join())
    assert.equal(new Set(sets).size, sets.length, `${PLANS[i]?.name}: ${sets.filter((s, n) => sets.indexOf(s) !== n)}`)
  })
})

test('furniture stands inside its room and not inside other furniture', () => {
  town.forEach((own, i) => {
    const spec = PLANS[i]
    if (!spec) throw new Error('no plan')
    const { cols } = baysOf(spec), w = spec.w / cols
    own.forEach((r, n) => {
      if (r.secret) return
      const deep = Math.floor(n / cols) % 2 ? spec.d - ROOM : ROOM
      const boxes = r.put.map((p) => {
        const [x, , z] = ITEMS[p.key].half, c = Math.abs(Math.cos(p.turn)), s = Math.abs(Math.sin(p.turn))
        return { key: p.key, x: p.x, z: p.z, w: c * x + s * z, d: s * x + c * z }
      })
      boxes.forEach((a, k) => {
        assert.ok(Math.abs(a.x) + a.w <= w / 2 && a.z - a.d >= 0.3 && a.z + a.d <= deep, `${r.name}: ${a.key} is through the wall`)
        for (const b of boxes.slice(k + 1)) assert.ok(Math.abs(a.x - b.x) >= a.w + b.w || Math.abs(a.z - b.z) >= a.d + b.d, `${r.name}: ${a.key} is inside the ${b.key}`)
      })
    })
  })
})

test('what a room is about is in it, and no room has the same picture twice', () => {
  const themes = [...FLATS, ...OFFICES, ...HOTEL, ...BANK, ...COUNCIL, ...BACKS], heroes = new Map(themes.flatMap((t) => t.titles.map((title) => [title, t.hero] as const)))
  let asked = 0
  for (const r of rooms) {
    assert.equal(new Set(r.decor.art).size, r.decor.art.length, `${r.name}: ${r.decor.art}`)
    for (const key of heroes.get(r.name) ?? []) {
      asked++
      assert.ok(r.put.some((p) => p.key === key), `${r.name} has no ${key}`)
    }
  }
  assert.ok(asked > 900)
})

test('furniture stands on the floor, neither over it nor through it', () => {
  // one of them flies, and the way in to the other is dug out
  const allowed: Partial<Record<string, number>> = { saucer: 0.16, igloo: -0.13 }
  for (const [key, item] of Object.entries(ITEMS)) {
    const b = new Batch()
    item.build(b, [1, 2])
    const g = b.bake()
    g.computeBoundingBox()
    const gap = (g.boundingBox?.min.y ?? NaN) + item.half[1], most = allowed[key] ?? 0.075
    assert.ok(Math.abs(gap) <= Math.abs(most), `${item.name}: ${gap.toFixed(3)} m`)
  }
})
