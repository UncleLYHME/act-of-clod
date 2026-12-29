import assert from 'node:assert/strict'
import test from 'node:test'
import { FEET } from '../src/life/actor.ts'
import { drains } from '../src/world/streets/plan.ts'
import { DECK } from '../src/world/harbour/chart.ts'
import { BAYS } from '../src/world/ices/bays.ts'
import { fromLoop, LOOP } from '../src/world/layout.ts'
import { RANKS } from '../src/world/taxi/ranks.ts'

for (const rank of RANKS) {
  test(rank.name + ' directs cabs with the traffic into a level bay off the running lane', () => {
    assert.deepEqual(rank.approach(rank.aim), [])
    for (const sign of [1, -1]) {
      const [lane, entry] = rank.approach(rank.point(0, sign * 50))
      assert.ok(lane && entry)
      assert.ok(Math.abs(fromLoop(lane.x, lane.z) - LOOP.lane) < .01)
      assert.ok(fromLoop(rank.x, rank.z) - LOOP.lane > 2.7)
      assert.ok(lane.distanceTo(entry) > 6 && entry.distanceTo(rank.aim) > 4.6)
      const yaw = Math.atan2(rank.x - entry.x, rank.z - entry.z)
      assert.equal(rank.window(rank.aim, yaw), 1)
      assert.ok(rank.ground(rank.point(sign * 1.6, 0).z) < .05)
    }
    for (const stop of [...RANKS, ...BAYS]) if (stop !== rank) assert.ok(stop.aim.distanceTo(rank.aim) > 12)
    assert.ok(rank.queue.distanceTo(rank.exit) > 2.7)
    assert.ok(rank.queue.distanceTo(rank.aim) > 4)
  })
}

test('passengers waiting on the quay walk down the existing ramp to a level kerb', () => {
  const rank = RANKS.find(stop => stop.quay)!
  assert.equal(rank.queue.y, DECK + FEET)
  assert.equal(rank.exit.y, DECK + FEET)
  assert.equal(rank.ground(rank.exit.z), DECK)
  assert.equal(rank.ground(rank.queue.z), DECK)
  let y = rank.ground(rank.queue.z)
  for (let d = 4.87; d > 1.2; d -= .06) {
    const v = rank.ground(rank.point(d, 0).z)
    assert.ok(y >= v && y - v < .026)
    y = v
  }
  assert.ok(y < .05)
})

test('the ferry asphalt clears every drain bar in its footprint', () => {
  const quay = RANKS.find(stop => stop.quay)!
  for (const g of drains()) {
    if (Math.abs(g.x - quay.x) < 5.5 && Math.abs(g.z - quay.z) < 2.4) assert.ok(quay.asphalt > .045)
  }
})
