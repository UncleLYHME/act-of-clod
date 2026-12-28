import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Crossing, HULL } from '../src/world/harbour/crossing.ts'
import { NORTH, SOUTH, shallows } from '../src/world/harbour/chart.ts'

test('low tide ends at the inside of the quay', () => {
  for (const e of [1, -1]) for (const bank of [NORTH, SOUTH]) {
    const inwards = bank === NORTH ? .02 : -.02
    assert.ok(shallows(40.99 * e, bank + inwards))
    assert.ok(!shallows(40.99 * e, bank))
    assert.ok(!shallows(41 * e, bank + inwards))
  }
})

test('two-way service with enough time to walk off, including long and short frames', () => {
  for (const hz of [30, 72, 120, 233]) {
    const r = new Crossing(), start = r.z
    assert.ok(Math.abs(start + HULL - SOUTH) < .13)
    for (const e of [-1, 1]) {
      const heard = []
      for (let i = 0; i < 18 * hz; i++) {
        const old = r.z, speed = r.speed
        const signal = r.step(1 / hz, true, false)
        assert.ok(e * (r.z - old) >= -1e-6 && Math.abs(r.speed) < 6)
        assert.ok(Math.abs(r.speed - speed) < 3.4 / hz)
        if (signal) heard.push(signal)
        if (signal === 'moored') break
      }
      assert.deepEqual(heard, ['leave', 'moored'])
      assert.equal(r.bank, e)
      assert.ok(Math.abs(r.z + HULL * e - (e === -1 ? NORTH : SOUTH)) < .13)
      for (let i = 0; i < 4 * hz; i++) assert.equal(r.step(1 / hz, true, false), undefined)
    }
    assert.equal(r.z, start)
  }
})

test('a passenger can turn round, a call brings the ferry, and a second call queues a return', () => {
  const r = new Crossing()
  assert.equal(r.call(1), 'board')
  assert.equal(r.step(.01, true, false), 'leave')
  for (let i = 0; i < 190; i++) r.step(.01, i < 100, false)
  assert.equal(r.moving || r.departing, false)
  assert.equal(r.call(-1), 'ready')
  for (let i = 0; i < 261; i++) r.step(.01, false, false)
  assert.equal(r.moving, true)
  assert.equal(r.call(1), 'ready')
  r.call(-1)
  for (let i = 0; i < 2130; i++) r.step(.01, false, false)
  assert.equal(r.bank, 1)
  assert.equal(r.moving, false)
})

test('brakes clear of a wader, no repeated alarms and no leap on resuming or resetting', () => {
  const r = new Crossing(), start = r.z
  r.call(-1)
  for (let i = 0; i < 570; i++) r.step(.01, false, false)
  const before = r.z
  assert.equal(r.step(.01, false, true), 'stop')
  for (let i = 0; i < 114; i++) assert.equal(r.step(.01, false, true), undefined)
  assert.ok(before - r.z < .85 && before > r.z)
  assert.equal(r.speed, 0)
  r.step(.01, false, false)
  assert.ok(r.speed < 0 && r.speed >= -.11)
  r.reset()
  assert.equal(r.speed, 0)
  assert.equal(r.z, start)
  assert.equal(r.stopped || r.departing || r.moving, false)
})

test('a wreck stops in place and refuses crossings until the town resets', () => {
  const r = new Crossing()
  r.call(-1)
  for (let i = 0; i < 320; i++) r.step(.01, false, false)
  const z = r.z
  assert.ok(r.moving)
  r.call(1)
  r.halt()
  assert.equal(r.call(-1), 'closed')
  assert.equal(r.call(1), 'closed')
  for (let i = 0; i < 1520; i++) assert.equal(r.step(.01, true, false), undefined)
  assert.equal(r.moving || r.departing, false)
  assert.equal(r.z, z)
  assert.equal(r.speed, 0)
  r.reset()
  assert.equal(r.call(-1), 'ready')
  assert.equal(r.step(.01, false, false), 'leave')
})
