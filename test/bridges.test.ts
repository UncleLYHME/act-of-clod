import { test } from 'node:test'
import assert from 'node:assert/strict'
import { roadTexture } from '../src/gfx/rain.ts'
import { Batch } from '../src/gfx/batch.ts'
import { Itinerary } from '../src/game/itinerary.ts'
import { cell, east, south, Survey } from '../src/game/survey.ts'
import { groundAt } from '../src/life/pavement.ts'
import type { Thing, ThingSpec } from '../src/physics/thing.ts'
import type { Site } from '../src/world/context.ts'
import { AVENUE, BRIDGES, GARDEN, RIVER, STREETS, crown, grade, kerb, offset } from '../src/world/city/avenues.ts'
import { district } from '../src/world/city/areas.ts'
import { eastBank } from '../src/world/city/bridges.ts'
import { axis, DEPTH, LENGTH, reach, rim, SIDES, wallPanels } from '../src/world/city/extent.ts'
import { asphalt, footing } from '../src/world/ground.ts'
import { STUDIO } from '../src/world/layout.ts'
import { TIDE, shallows } from '../src/world/harbour/chart.ts'

test('the last panel closes at the start, with no chord through the heart of the city', () => {
  for (const k of [0, .5, .92, 1]) {
    assert.deepEqual(rim(SIDES, k), rim(0, k))
    for (let i = 0; i < SIDES; ++i) {
      const a = rim(i, k), b = rim(i + 1, k)
      assert.ok(Math.abs(reach(a.x, a.z) - k) < 1e-8)
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 52)
      assert.ok(reach((a.x + b.x) / 2, (a.z + b.z) / 2) > k - .003)
      assert.ok(axis(a.x) >= 0 && axis(a.x) <= LENGTH)
    }
  }
})

test('the sky wraps in whole 16 m panels even around the shoulders of the set', () => {
  const panels = wallPanels()
  assert.equal(panels.length, SIDES + 1)
  assert.equal(panels[0], 0)
  assert.ok(Number.isInteger(panels[SIDES]))
  for (let i = 0; i < SIDES; i++) {
    const a = rim(i, 1), b = rim(i + 1, 1)
    const spacing = Math.hypot(b.x - a.x, b.z - a.z) / (panels[i + 1]! - panels[i]!)
    assert.ok(Math.abs(spacing - 16) < .05, 'panel width ' + spacing + ' at ' + i)
  }
})

test('street queries agree with the imported grid, even on the boulevard and roundabout', () => {
  assert.ok(STREETS.reduce((n, s) => n + s.length, 0) > 21000)
  assert.ok(kerb(GARDEN.x, GARDEN.z) > 14)
  for (const road of STREETS) {
    for (let d = 0; d <= road.length; d += 5) {
      const x = road.x + d * road.dx, z = road.z + d * road.dz
      assert.ok(reach(x, z) < .95 && asphalt(x, z))
      const u = x - road.dz * 8.8, v = z + road.dx * 8.8
      const nearest = Math.min(...STREETS.map(s => offset(s, u, v)))
      assert.equal(kerb(u, v), nearest)
    }
  }
})

test('wet-road shading covers the grid and leaves the garden grass dry', () => {
  const { image } = roadTexture()
  const width = (x: number, z: number) => image.data![2 * ((z + 300) * image.width + x - 54) + 1]! / 48
  for (const s of STREETS) {
    const x = Math.round((s.x + s.u) / 2), z = Math.round((s.z + s.v) / 2)
    assert.ok(width(x, z) >= 3, s.name)
  }
  assert.equal(width(GARDEN.x, GARDEN.z), 0)
})

test('corridors share a gentle crown and there is room under each for a boat', () => {
  const x = RIVER.x
  assert.ok(shallows(x, 0) && !shallows(x + RIVER.half + 1, 0))
  for (const z of BRIDGES) {
    assert.ok(footing(x, z) - .37 > TIDE + 1.7)
    for (let a = x - 60; a <= x + 60; a += .25) {
      assert.ok(asphalt(a, z) && asphalt(a, z - AVENUE + .06) && !asphalt(a, z + 5))
      assert.equal(footing(a, z), groundAt(a, z))
      assert.equal(footing(a, z - 5), crown(a))
      assert.ok(Math.abs(footing(a, z) - footing(a + .25, z)) < .039)
    }
  }
})

test('shadows follow either ramp and debris below the concrete stays below it', () => {
  for (const z of BRIDGES) {
    for (const e of [-1, 1]) {
      const x = RIVER.x + e * (RIVER.span + RIVER.ramp / 2)
      const level = groundAt(x, z, crown(x) + .43)
      const slope = grade(x, z, level)
      assert.ok(-e * slope > .14)
      for (const dx of [-2.8, 2.8]) assert.ok(Math.abs(level + slope * dx - groundAt(x + dx, z)) < .02)
    }
    assert.ok(footing(RIVER.x, z, 1) < .1)
    assert.ok(groundAt(RIVER.x, z, .67) < .1)
    assert.ok(footing(RIVER.x, z, RIVER.high) >= RIVER.high)
  }
  assert.equal(district(110, -148), 'Burnside Bridge')
  assert.equal(district(167, 14), 'Morrison Bridge')
  assert.equal(district(221, 108), 'Hawthorne Bridge')
  assert.equal(district(258, 240), 'Port Excess')
})

test('route search crosses every built bridge in both modes and never crosses open water', () => {
  const things: Thing[] = []
  eastBank({ scenery: new Batch(), add: (spec: ThingSpec) => things.push({ spec } as Thing) } as unknown as Site)
  const plan = new Survey(things), route = new Itinerary(plan)
  for (const z of BRIDGES) for (const mode of ['walk', 'drive'] as const) {
    const m = mode === 'walk' ? plan.foot : plan.road
    for (let x = 99; x <= 232; x++) {
      assert.ok(m[cell(x, z)], 'blocked at ' + [x, z])
      assert.ok(plan.foot[cell(x, z + 5)] && plan.foot[cell(x, z - 5)])
    }
    assert.equal(m[cell(RIVER.x, z + 9)], 0)
    const trip = route.find({ x: 88, z }, { x: 254, z }, mode, false)
    assert.ok(trip.length && trip.every(p => p.by === mode && Math.abs(p.z - z) < 6))
  }
  for (const [x, z] of [[-113, 0], [1042, 268], [1064, -292], [LENGTH, STUDIO.z - DEPTH + 6]] as const) {
    assert.equal(x, east(cell(x, z)))
    assert.equal(z, south(cell(x, z)))
    assert.ok(plan.foot[cell(x, z)])
  }
})
