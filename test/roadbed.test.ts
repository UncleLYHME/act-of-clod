import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Batch } from '../src/gfx/batch.ts'
import { roadbed } from '../src/world/cars/roadbed.ts'
import { YARD } from '../src/world/layout.ts'
import { DISC } from '../src/world/park/spin.ts'
import { EAST, RAIL, WEST } from '../src/world/rail/line.ts'
import { Yards } from '../src/world/streets/yards.ts'

test('the promenade path stops at the gravel edge, including at a junction', () => {
  const yards = new Yards(new Batch())
  yards.terraces()
  for (const side of [1, -1]) {
    assert.equal(roadbed(yards, side * 92, 12.4), 'hard')
    // The east path now crosses the asphalt leading to Morrison Bridge.
    assert.equal(roadbed(yards, side * 94.57, 12.4), side > 0 ? 'hard' : 'gravel')
    assert.equal(roadbed(yards, side * 94.57, 8), 'gravel')
    assert.equal(roadbed(yards, side * 98, 12.4), 'hard')
  }
  assert.equal(roadbed(yards, 0, 47.75), 'hard')
  assert.equal(roadbed(yards, 0, 48.25), 'grass')
})

test('the drives to the draughts and book swap courts cross on top of the gravel', () => {
  const yards = new Yards(new Batch())
  yards.terraces()
  yards.walk(true, 36.43, 93.28, 99.64, 2.03)
  yards.walk(true, 61.48, -93.29, -99.06, 2.073)
  for (const [x, z] of [[94.57, 36.43], [-94.57, 61.48]] as const) {
    assert.equal(roadbed(yards, x, z), 'hard')
    assert.equal(roadbed(yards, x, z - 1.3), 'gravel')
    assert.equal(roadbed(yards, x, z + 1.3), 'gravel')
  }
})

test('the edge of the rubber pad and circular paths leave grass in the corners', () => {
  const yards = new Yards(new Batch())
  const { x, z, pad } = DISC
  assert.equal(roadbed(yards, x - 3.8, z), 'rubber')
  assert.equal(roadbed(yards, x + pad - .005, z), 'rubber')
  assert.equal(roadbed(yards, x + 4, z + 4), 'grass')
  yards.circle(60.8, 51.7, 7.51)
  assert.equal(roadbed(yards, 67.8, 51.7), 'hard')
  assert.equal(roadbed(yards, 67.8, 58.7), 'grass')
})

test('the rails continue through gravel and wooden crossings', () => {
  const yards = new Yards(new Batch())
  for (const x of [EAST, WEST]) {
    assert.equal(roadbed(yards, x, YARD), 'timber')
    assert.equal(roadbed(yards, x, YARD + 7), 'gravel')
    for (const sign of [-1, 1]) {
      const rail = x + sign * RAIL.gauge / 2
      assert.equal(roadbed(yards, rail, YARD), 'hard')
      assert.equal(roadbed(yards, rail, YARD + 7), 'hard')
      assert.equal(roadbed(yards, x + sign * 1.005, YARD), 'timber')
      assert.equal(roadbed(yards, x + sign * 1.015, YARD), 'hard')
    }
  }
  assert.equal(roadbed(yards, RAIL.x, RAIL.south + RAIL.radius), 'gravel')
})
