import assert from 'node:assert/strict'
import test from 'node:test'
import { wrap } from '../src/core/math.ts'
import { YARD } from '../src/world/layout.ts'
import { carriage, CROSSINGS, EAST, Journey, LAP, nearest, RAIL, railAt, round, WEST } from '../src/world/rail/line.ts'

test('the station, both road crossings and the rail joins are on one continuous loop', () => {
  assert.ok(Math.abs(railAt(0).z - RAIL.stop) < 1e-8)
  for (const [i, s] of CROSSINGS.entries()) {
    const p = railAt(s)
    assert.equal(p.x, i ? EAST : WEST)
    assert.ok(Math.abs(p.z - YARD) < 1e-8)
  }
  for (let i = -624; i < 3423; i++) {
    const s = LAP * i / 2900, p = railAt(s), q = railAt(s + .001)
    assert.ok(Math.abs(Math.hypot(q.x - p.x, q.z - p.z) - .001) < 1e-8)
    assert.ok(Math.abs(wrap(q.yaw - p.yaw)) < .00011)
    for (const offset of [-.414, 0, .414]) {
      const a = railAt(s, offset), b = nearest(a.x, a.z)
      assert.ok(Math.abs(b.gap - Math.abs(offset)) < 1e-8)
      assert.ok(Math.abs(round(b.s - s + LAP * .5) - LAP * .5) < 1e-8)
    }
  }
})

test('both wheelsets stay on the rails through the tangent to curve transition', () => {
  for (const l of [.867, 1.074]) for (let i = 0; i < 1080; ++i) {
    const p = carriage(i * LAP / 1080, l)
    const u = Math.sin(p.yaw), v = Math.cos(p.yaw)
    for (const e of [-l, l]) for (const side of [-.414, .414]) {
      const w = nearest(p.x + u * e + v * side, p.z + v * e - u * side)
      assert.ok(Math.abs(w.gap - .414) < .004)
    }
  }
})

test('walking out before the gate latches cancels the start, including during the whistle', () => {
  for (const until of [.36, .889]) {
    const j = new Journey()
    assert.ok(j.start() && !j.start())
    j.step(until, true)
    const gap = j.gate
    assert.equal(j.step(.001, false), 'cancel')
    assert.equal(j.gate, gap)
    assert.equal(j.distance, 0)
    assert.equal(j.step(.95, false), 'open')
    assert.equal(j.gate, 0)
  }
})

test('brake for the lane, wait without creeping, restart, and stop precisely at the platform', () => {
  for (const hz of [30, 60, 120]) {
    const j = new Journey(), changes = []
    assert.ok(j.start())
    let held = 0
    for (let i = 0; i < 40 * hz; ++i) {
      const speed = j.speed, s = j.distance
      const stop = CROSSINGS[1] - 8
      const event = j.step(1 / hz, true, held < hz ? stop - s : Infinity)
      if (event) changes.push(event)
      if (j.waiting) {
        held++
        assert.ok(Math.abs(j.distance - stop) < .001)
      }
      assert.ok(j.distance >= s && (j.distance - s) * hz < 6.09)
      assert.ok(Math.abs(j.speed - speed) * hz < 3.69)
      if (j.speed) assert.equal(j.gate, 1)
    }
    assert.equal(held, hz)
    assert.deepEqual(changes, ['depart', 'arrive', 'open'])
    assert.equal(j.distance, LAP)
    assert.equal(j.gate, 0)
    assert.ok(j.start())
    j.step(1.2, true)
    j.step(.7, true)
    j.stop()
    const at = j.distance
    j.step(.9, true)
    assert.equal(j.gate, 0)
    assert.equal(j.distance, at)
    assert.ok(!j.start())
    j.reset()
    assert.ok(j.start())
  }
})
