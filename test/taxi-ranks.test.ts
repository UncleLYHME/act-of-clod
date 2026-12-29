import assert from 'node:assert/strict'
import test from 'node:test'
import { Directions } from '../src/game/directions.ts'
import { Survey } from '../src/game/survey.ts'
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

function radius(x: number, z: number): number {
  const u = Math.abs(x) - LOOP.x + LOOP.bend
  const v = Math.max(LOOP.north - z, z - LOOP.south) + LOOP.bend
  return Math.hypot(Math.max(0, u), Math.max(0, v))
}

test('the shift stays in the left lane through each bend, clear of oncoming traffic', () => {
  for (const [i, from] of RANKS.entries()) {
    const to = RANKS[(i + 1) % RANKS.length]!
    const legs = to.approach(from.aim)
    // The final diagonal leaves the running lane to pull into the bay.
    const lane = legs.slice(0, -1)
    assert.ok(lane.length > 2)
    for (let j = 1; j < lane.length; j++) {
      const a = lane[j - 1]!, b = lane[j]!
      const n = Math.ceil(a.distanceTo(b))
      for (let k = 0; k <= n; k++) {
        const { x, z } = a.clone().lerp(b, k / n)
        const r = radius(x, z) - LOOP.bend
        assert.ok(Math.abs(r - LOOP.lane) < .25, from.name + ' at ' + x + ', ' + z)
      }
    }
  }
})

test('resuming at either side of a bend rejoins the left lane without doubling back', () => {
  const survey = new Survey([])
  for (const [i, from] of RANKS.entries()) {
    const to = RANKS[(i + 1) % RANKS.length]!
    const [a, b, , c, d] = to.approach(from.aim)
    for (const [p, q] of [[a!, b!], [c!, d!]] as const) {
      const heading = q.clone().sub(p).normalize()
      for (const offset of [0, LOOP.lane * 2]) {
        const start = p.clone().lerp(q, .5)
        start.x -= offset * heading.z
        start.z += offset * heading.x
        const trail = new Directions(survey).follow(start, to.aim, 'drive', true, undefined, to)!
        const { x, z } = trail.aim
        assert.ok((x - start.x) * heading.x + (z - start.z) * heading.z > 3, from.name)
        for (const leg of [trail.aim, ...trail.legs.slice(0, -2)]) {
          assert.ok(radius(leg.x, leg.z) > LOOP.bend + 1.15, from.name + ' at ' + JSON.stringify(leg))
        }
      }
    }
  }
})

test('recalculating on the final approach never points back to a marker we just passed', () => {
  const survey = new Survey([])
  for (const to of RANKS) for (const lane of [-1, 1]) {
    const edge = fromLoop(to.x, to.z)
    for (const distance of [12.2, 12, 10, 8, 6, 4, 2]) {
      const p = to.point(lane * LOOP.lane - edge, -distance)
      const d = new Directions(survey)
      const trail = d.follow(p, to.aim, 'drive', true, undefined, to)!
      const ahead = (trail.aim.x - p.x) * Math.sin(to.yaw) + (trail.aim.z - p.z) * Math.cos(to.yaw)
      assert.ok(ahead > 0, to.name + ' ' + distance + ' m out, lane ' + lane + ', aim ' + ahead)
    }
  }
})
