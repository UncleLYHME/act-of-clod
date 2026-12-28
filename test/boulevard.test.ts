import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Batch } from '../src/gfx/batch.ts'
import { mural } from '../src/world/skyline.ts'
import { BORDER, fromLoop, LOOP, newRoad, reach, STUDIO } from '../src/world/layout.ts'
import { ROAD_IDS, ROADS } from '../src/life/roads.ts'

test('three times the original floor area, with room for both verges at every bend', () => {
  assert.ok(Math.abs(STUDIO.rx * STUDIO.rz / (74 * 122) - 3) < 1e-10)
  for (const z of [LOOP.north, LOOP.south]) for (const e of [-1, 1]) {
    for (let i = 0; i <= 24; ++i) {
      const a = i * Math.PI / 48, d = Math.sign(z)
      const p = (r: number) => [e * (LOOP.x - LOOP.bend + r * Math.sin(a)), z + d * (r * Math.cos(a) - LOOP.bend)] as const
      assert.ok(fromLoop(...p(LOOP.bend)) < 1e-6)
      assert.ok(newRoad(...p(LOOP.bend - 4.5)))
      assert.ok(newRoad(...p(LOOP.bend + 4.5)))
      assert.ok(reach(...p(LOOP.bend + 6.2)) < .94)
    }
  }
})

test('cars appear behind the portals, follow the tarmac and stay in their lane on the bends', () => {
  for (const name of ROAD_IDS) {
    const road = ROADS[name]
    assert.ok(Math.abs(road.at(0).x) > BORDER.portal + 4)
    assert.ok(Math.abs(road.at(road.length).x) > BORDER.portal + 4)
    if (!/harbour|fair/.test(name)) continue
    for (let i = 0; i <= road.length; i += .21) {
      const { x, z } = road.at(i)
      if (Math.abs(z + 8) < 4.2) continue
      assert.ok(fromLoop(x, z) < LOOP.half - .95, name + ' left the road at ' + [x, z])
      assert.ok(newRoad(x, z))
    }
  }
  for (const [a, b] of [[ROADS.harbourFromEast, ROADS.harbourFromWest], [ROADS.fairFromEast, ROADS.fairFromWest]] as const) {
    for (let s = 1; s < a.length - 1; s += .65) {
      const p = a.at(s)
      for (let t = 1; t < b.length - 1; t += .65) {
        const q = b.at(t)
        if (Math.abs(p.z + 8) > 9) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 3.6)
      }
    }
  }
})

test('no shafts behind the mural for a falling player to slip into', () => {
  const blocks = mural(new Batch()).filter(shape => shape.kind === 'box' && shape.half[2] > 1)
  assert.ok(blocks.length >= 110)
  for (const shape of blocks) {
    if (shape.kind !== 'box' || !shape.at) throw Error('missing backing')
    const [x, , z] = shape.at, a = shape.ry ?? 0
    for (const u of [-shape.half[0], 0, shape.half[0]]) {
      const bx: number = x + Math.cos(a) * u - Math.sin(a) * shape.half[2]
      const bz: number = z - Math.sin(a) * u - Math.cos(a) * shape.half[2]
      assert.ok(reach(bx, bz) >= 1, 'gap at ' + [bx, bz])
    }
  }
})
