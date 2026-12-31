import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import { Fixtures } from '../src/world/fixtures.ts'
import { Batch } from '../src/gfx/batch.ts'
import type { ThingSpec } from '../src/physics/thing.ts'
import { district } from '../src/world/city/areas.ts'
import { kerb, offset, STREETS, WALK } from '../src/world/city/avenues.ts'
import { type Footprint, lots, overlaps, pavement, point, sites, yard } from '../src/world/city/blocks.ts'
import { ceiling, opening, structure } from '../src/world/city/buildings.ts'
import { stock } from '../src/world/city/contents.ts'
import { reach } from '../src/world/city/extent.ts'
import type { Site } from '../src/world/context.ts'

test('commercial corridors, working waterfront and residential streets have different uses', () => {
  const uses = (name: string) => lots.filter(l => district(l.x, l.z) === name)
  const homes = uses('Ladd’s Gardens'), port = uses('Port Excess')
  assert.ok(lots.length > 600 && homes.length > 40 && port.length > 30)
  assert.ok(homes.filter(l => l.use === 'house').length > homes.length * .7)
  assert.ok(port.filter(l => l.use === 'shed').length > port.length * .65)
  assert.ok(lots.filter(l => l.use === 'office' && l.floors > 9).length > 10)
  assert.ok(lots.filter(l => l.use === 'shop' && l.floors > 1).length > 100)
  assert.ok(lots.filter(l => Math.abs(l.sin * l.cos) > .1).length >= 40)
})

test('each front path meets its named street and stays clear of the next yard, civic sites and pavements', () => {
  const taken = [...Object.values(sites), ...STREETS.map(pavement)]
  for (const l of lots) {
    const pad = yard(l)
    assert.equal(taken.find(r => overlaps(pad, r)), undefined)
    taken.push(pad)
    const end = point(l, 0, l.path)
    assert.ok(Math.abs(offset(l.street, end.x, end.z) - WALK) < .001)
    assert.ok(Math.abs(kerb(end.x, end.z) - WALK) < .001)
    for (const side of [-1, 1]) for (const tip of [-1, 1]) {
      const p = point(l, side * l.w / 2, tip * l.d / 2)
      assert.ok(reach(p.x, p.z) < .98)
      assert.ok(kerb(p.x, p.z) > WALK)
    }
  }
})

test('near and distant models share wall openings, pitched roofs and real floors', () => {
  const seen = new Set<string>()
  for (const l of lots) {
    const key = [l.use, l.variant, l.floors].join()
    if (seen.has(key)) continue
    seen.add(key)
    const shapes = structure(l), open = opening(l)
    for (const close of [true, false]) {
      const b = new Batch()
      assert.deepEqual(structure(l, b, !close), shapes)
      const g = b.bake()
      g.computeBoundingBox()
      const { max, min } = g.boundingBox!
      assert.ok(g.index?.count && max.y >= ceiling(l) && min.y < .03)
      assert.ok(max.x <= l.w / 2 + .6 && min.x >= -l.w / 2 - .6, key)
      assert.ok(max.z < l.d / 2 + 1.7 && min.z >= -l.d / 2 - .6)
    }
    // The torso can cross an open threshold and an already broken
    // display. A van fits straight down the centre of a freight shed.
    for (const part of shapes) {
      if (part.kind !== 'box') continue
      const [x, y, z] = part.at!, [w, h, d] = part.half
      if (z + d < l.d / 2 - 1.2 || y - h >= (l.use === 'shed' ? 2.9 : 2.02)) continue
      assert.ok(Math.abs(x) - w >= (l.use === 'shed' ? 1.15 : .64) - .001)
      if (l.use === 'shed' || y + h <= open.base + .01) continue
      assert.ok(Math.abs(Math.abs(x) - open.x) - w >= open.width / 2 - .001)
    }
  }
})

test('the aisle from each entrance is open and contents remain within their own walls', () => {
  const contents: ThingSpec[] = []
  const site = { fixtures: new Fixtures(), goods: { of: () => 0, show() {}, place() {} }, add(spec: ThingSpec) {
    contents.push(spec)
    const home = { p: new Vector3(...spec.at), q: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), spec.ry ?? 0) }
    return { home, spec, ride() {} }
  } } as unknown as Site
  for (const [i, l] of lots.entries()) {
    contents.length = 0
    const start = site.fixtures.all.length
    stock(site, l, i)
    const fixtures = site.fixtures.all.slice(start)
    assert.ok(fixtures.some(f => f.book || f.machine?.verb), [l.use, l.variant, i].join())
    assert.ok(contents.length >= 5)
    const solids: (Footprint & { name: string; h: number; y: number })[] = []
    for (const t of contents) {
      const [x, , z] = t.at, yaw = t.ry! - l.ry
      const dx = (x - l.x) * l.cos - (z - l.z) * l.sin
      const dz = (x - l.x) * l.sin + (z - l.z) * l.cos
      const shape = t.shapes[0]!
      assert.equal(shape.kind, 'box')
      const [w, , d] = shape.half, c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw))
      assert.ok(Math.abs(dx) + w * c + d * s < l.w / 2 - .22, t.name)
      assert.ok(Math.abs(dz) + w * s + d * c < l.d / 2 - .22, t.name)
      if (!t.offstage) {
        const box = { name: t.name, x: dx, z: dz, y: t.at[1], w: 2 * w, d: 2 * d, h: shape.half[1], cos: Math.cos(yaw), sin: Math.sin(yaw) }
        for (const other of solids) {
          if (Math.abs(other.y - box.y) + .003 < box.h + other.h) {
            assert.ok(!overlaps(box, other), [l.use, l.variant, box.name, other.name].join())
          }
        }
        solids.push(box)
      }
      if (dz >= 0) assert.ok(Math.abs(dx) - w * c - d * s > .8, t.name)
    }
  }
})

test('projecting balcony floors, rails and loading canopies stop a grapple or a falling player', () => {
  let balconies = 0, canopies = 0
  for (const l of lots) {
    if (l.use !== 'shop' && l.use !== 'shed') continue
    const parts = structure(l)
    const solid = (x: number, y: number, z: number) => parts.some(p => p.kind === 'box' &&
      Math.abs(p.at![0] - x) <= p.half[0] && Math.abs(p.at![1] - y) <= p.half[1] && Math.abs(p.at![2] - z) <= p.half[2])
    if (l.use === 'shop' && l.variant % 2 === 0) {
      for (let i = 1; i < l.floors - 1; i++) {
        const x = (i % 2 ? -1 : 1) * 3, y = 4 + 3.08 * i
        assert.ok(solid(x, y, 6.32) && solid(x, y + .75, 6.66))
        assert.ok(!solid(-x, y, 6.32) && !solid(x, y + .75, 6.32))
        balconies++
      }
    } else if (l.use === 'shed' && [1, 3].includes(l.variant)) {
      assert.ok(solid(0, 4.1, 7.22) && solid(2.63, 4.1, 6.5))
      assert.ok(!solid(0, 3.85, 6.7))
      canopies++
    }
  }
  assert.ok(balconies > 0 && canopies > 0)
})
