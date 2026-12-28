import assert from 'node:assert/strict'
import test from 'node:test'
import { LOOP, WASH, newRoad, washLane } from '../src/world/layout.ts'

test('the washing lane follows the painted arc back to the loop', () => {
  const { x, z, exit, bend, half } = WASH
  assert.equal(newRoad(x, z), true)
  for (let i = 0; i <= 20; i++) {
    const angle = Math.PI * i / 40
    for (const r of [bend, bend + half - .03, bend + half + .03, bend - half - .03, bend - half + .03]) {
      const p = { x: x - bend + r * Math.cos(angle), z: exit + bend - r * Math.sin(angle), y: .68 }
      assert.equal(washLane(p.x, p.z), Math.abs(bend - r) < half)
      assert.equal(newRoad(p.x, p.z), washLane(p.x, p.z))
    }
  }
  assert.equal(washLane(LOOP.x, exit), true)
  assert.equal(washLane(-x, z), false)
})
