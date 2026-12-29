import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Batch } from '../src/gfx/batch.ts'
import { CLIPPINGS, LAWNS } from '../src/world/layout.ts'
import { Meadow } from '../src/world/meadow.ts'
import { Yards } from '../src/world/streets/yards.ts'
import { verges } from '../src/world/verge.ts'

test('pedestrian links reach the outer shops and leave the take-off and the wash alone', () => {
  const yard = new Yards(new Batch())
  yard.terraces()
  for (const side of [-1, 1]) {
    for (let x = 96.18; x <= 121; x += .57) assert.ok(yard.paved(side * x, 12.4, true))
    for (let z = -155.6; z >= -199; z -= .39) assert.ok(yard.paved(side * 53, z, true))
    for (let z = 115.6; z <= 157; z += .43) assert.ok(yard.paved(side > 0 ? 57 : -61.42, z, true))
    assert.ok(!yard.paved(side * 104.7, -57))
    assert.ok(!yard.paved(side * 105.4, -40.6))
  }
})

test('paving clips the original grass only within a plot, leaving the mower route intact', () => {
  const yards = new Yards(new Batch())
  const tuft = verges([]).find(p => p.size > .32 && Math.abs(p.z + 137) < 3 && Math.abs(p.x + 51) < 6)!
  const meadow = new Meadow(new THREE.Scene(), [])
  assert.ok(meadow.brushing(tuft.x, tuft.z))
  yards.flags(tuft.x, tuft.z, 4, 3)
  yards.walk(false, tuft.x, tuft.z + 1.5, tuft.z + 5)
  const town = new Meadow(new THREE.Scene(), [], yards)
  assert.ok(!town.brushing(tuft.x, tuft.z))
  assert.ok(yards.paved(tuft.x + 1.4, tuft.z + 4))
  assert.ok(yards.paved(tuft.x + 1.4, tuft.z + 4, true))
  assert.ok(!yards.paved(tuft.x + 1.8, tuft.z + 4))
  let cut = 0
  for (const start of LAWNS) for (let j = 0; j < 48; ++j) {
    const z = start.z - .21 * j
    const n = town.mow(start.x, z, 0)
    assert.equal(n, meadow.mow(start.x, z, 0))
    cut += n
  }
  assert.ok(cut >= CLIPPINGS)
})

test('wheat replaces the meadow, can be cut once and returns on reset', () => {
  const yard = new Yards(new Batch())
  yard.wheat(-66.57, -121.93, 10, 8.361)
  const meadow = new Meadow(new THREE.Scene(), [], yard)
  const wheat = yard.crop
  assert.ok(wheat.length > 100 && wheat.every(t => t.bloom === 3 && yard.paved(t.x, t.z)))
  assert.ok(wheat.every(t => !yard.paved(t.x, t.z, true)))
  yard.walk(true, -121.93, -71, -62)
  assert.ok(yard.paved(-66.57, -121.93, true), 'a paved crossing takes precedence over the soil below')
  function harvest() {
    let n = 0
    for (const t of wheat) n += meadow.mow(t.x, t.z, 0)
    return n
  }
  assert.equal(harvest(), wheat.length)
  assert.equal(harvest(), 0)
  meadow.reset()
  assert.equal(harvest(), wheat.length)
})
