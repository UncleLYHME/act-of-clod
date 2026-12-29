import { test } from 'node:test'
import assert from 'node:assert/strict'
import { approach, drains, footpath, waitingAt, ZEBRAS } from '../src/world/streets/plan.ts'
import { CROSS, LOOP, newRoad, reach } from '../src/world/layout.ts'
import { verges } from '../src/world/verge.ts'
import { footing, KERB } from '../src/world/ground.ts'
import { groundAt } from '../src/life/pavement.ts'

test('shoes, street walkers and shadows follow the same slope into the plaza', () => {
  for (const x of [-4, 0, 4]) {
    for (const [z, y] of [[-40, KERB], [-39.72, .105], [-39.44, .07], [-39.16, .035], [-38.88, .02], [-34, .02]] as const) {
      assert.ok(Math.abs(footing(x, z) - y) < 1e-6)
      assert.ok(Math.abs(groundAt(x, z) - y) < 1e-6)
    }
  }
  for (const x of [-6, 6]) assert.equal(groundAt(x, -39.44), KERB)
})

test('every street crossing reaches a pavement on each bank without a tram line or tufts in the way', () => {
  for (const m of ZEBRAS) {
    assert.ok(newRoad(m.x, m.z) && Math.abs(m.z - CROSS) > 15)
    for (const side of [-1, 1]) {
      const dx = m.across ? 0 : side, dz = m.across ? side : 0
      const kerb = (range: number) => ({ x: m.x + dx * range, z: m.z + dz * range, y: .92 })
      const wait = kerb(LOOP.half + .49), pass = kerb(LOOP.half + 1.85)
      assert.ok(footpath(wait.x, wait.z) && !newRoad(wait.x, wait.z) && reach(pass.x, pass.z) < 1)
      assert.equal(waitingAt(wait, { x: 0, z: 0 }), m)
      assert.equal(waitingAt(pass, { x: -dx, z: -dz }), m)
      assert.equal(waitingAt(pass, { x: dx, z: dz }), undefined)
      assert.equal(waitingAt(pass, { x: dz, z: -dx }), undefined)
      assert.equal(waitingAt({ ...wait, y: 8 }, { x: 0, z: 0 }), undefined)
    }
  }
  for (const t of verges([])) assert.ok(!footpath(t.x, t.z))
})

test('give way to a pedestrian on either approach, at the bumper, never from the wrong street', () => {
  for (const m of ZEBRAS) for (const e of [-1, 1]) {
    const yaw = m.across ? e * Math.PI / 2 : e === 1 ? 0 : Math.PI
    const car = (gap: number, lateral = LOOP.lane) => ({
      x: m.x - gap * Math.sin(yaw) + lateral * Math.cos(yaw),
      z: m.z - gap * Math.cos(yaw) - lateral * Math.sin(yaw), yaw,
    })
    for (const nose of [1.83, 2.05, 3.8]) {
      assert.equal(approach(m, car(2.46 + nose), nose), 0)
      assert.ok(approach(m, car(4 + nose), nose) < 5)
      assert.ok(approach(m, car(13 + nose), nose) > 10)
      assert.equal(approach(m, car(-3), nose), Infinity)
      assert.equal(approach(m, car(8, 7), nose), Infinity)
      assert.equal(approach(m, { ...car(8), yaw: yaw + Math.PI / 2 }, nose), Infinity)
    }
  }
})

test('drain grates stay clear of both tactile strips at every crossing', () => {
  const grates = drains()
  assert.ok(grates.length > 50)
  for (const d of grates) for (const m of ZEBRAS) {
    if (m.across !== d.across) continue
    const gap = Math.abs(m.across ? d.x - m.x : d.z - m.z)
    assert.ok(gap > 2.77 / 2 + .768 / 2)
  }
})
