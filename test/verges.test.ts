import assert from 'node:assert/strict'
import test from 'node:test'
import { backup, parseSave, readBackup } from '../src/core/save.ts'
import { kerb, STREETS, WALK } from '../src/world/city/avenues.ts'
import { gap, lots, overlaps, pavement, point, sites, yard, type Footprint } from '../src/world/city/blocks.ts'
import { laybys, streetLights } from '../src/world/city/boulevards.ts'
import { reach } from '../src/world/city/extent.ts'
import { plantings } from '../src/world/city/greenway.ts'
import { promenades, trail as paths } from '../src/world/city/paths.ts'
import { venues } from '../src/world/city/venues.ts'

const plots = [...lots.map(yard), ...Object.values(sites)]
const lanes = STREETS.map(pavement)

test('parking stays clear of yards, through lanes and all other bays', () => {
  for (const [i, p] of laybys.entries()) {
    for (const plan of [...plots, ...lanes, ...laybys.slice(0, i)])
      assert.ok(!overlaps(plan, p), 'blocked bay ' + i)
    assert.ok(Math.abs(kerb(p.x, p.z) - WALK - p.d / 2) < .01)
  }
})

test('a respray in each parking bay survives a reload and a career export', () => {
  const save = parseSave(null)
  const tuning = save.tuning = Object.fromEntries(laybys.map(p =>
    [`lot.${Math.round(p.x * 1000)}.${Math.round(p.z * 1000)}`, { owned: ['lagoon'], fitted: { paint: 'lagoon' } }]))
  assert.equal(Object.keys(tuning).length, 16)
  assert.ok('lot.1007700.-16000' in tuning)
  assert.deepEqual(parseSave(JSON.stringify(save)).tuning, tuning)
  assert.deepEqual(readBackup(backup(save)), save)
})

test('street furniture stays on the outside edge of the kerb and leaves the school crossing clear', () => {
  const posts = streetLights()
  assert.ok(posts.length > 700)
  for (const post of posts) {
    for (const p of [post, post.bin]) {
      if (!p) continue
      assert.ok(Math.abs(kerb(p.x, p.z) - .504) < .001)
      assert.ok(!laybys.some(l => gap(l, p.x, p.z) < 2.84))
      assert.ok(!paths.some(l => gap(l, p.x, p.z) < .52))
      assert.ok(p.z < -86 || p.z > -39 || Math.abs(p.x - 904) >= 2.18)
    }
  }
})

test('a walker coming from the road has a clear approach to each public entrance', () => {
  const posts = streetLights()
  for (const v of venues) {
    const door = point(v, 0, v.d / 2)
    const length = kerb(door.x, door.z)
    for (const post of posts) for (const p of [post, post.bin]) {
      if (!p) continue
      const dx = p.x - door.x, dz = p.z - door.z
      const along = dx * v.sin + dz * v.cos
      if (along < 0 || along > length) continue
      assert.ok(Math.abs(dx * v.cos - dz * v.sin) >= 1.32, 'obstruction at ' + v.name)
    }
  }
})

test('the woodland walk and its entrances pass through the gaps between homes and trees', () => {
  const trail: Footprint[] = []
  for (const segments of promenades) {
    for (const [i, [x, z]] of segments.entries()) {
      assert.ok(reach(x, z) < .979, 'outside the studio')
      if (!i) continue
      const [u, v] = segments[i - 1]!, n = Math.hypot(x - u, z - v)
      const segment = { x: (x + u) / 2, z: (v + z) / 2, cos: (u - x) / n, sin: (z - v) / n, w: n + 3.1, d: 3.1 }
      assert.ok(![...plots, ...laybys].some(p => overlaps(p, segment)))
      trail.push(segment)
    }
  }
  const keepClear = [...plots, ...laybys, ...trail]
  const plants = plantings()
  assert.ok(plants.length > 1300)
  for (const p of plants) {
    assert.ok(kerb(p.x, p.z) >= WALK + 1.35)
    assert.ok(!keepClear.some(b => gap(b, p.x, p.z) < 1.5))
  }
})
