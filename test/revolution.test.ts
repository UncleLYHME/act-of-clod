import test from 'node:test'
import assert from 'node:assert/strict'
import { TAU } from '../src/core/math.ts'
import { angleAt, Revolution, WHEEL } from '../src/world/fair/revolution.ts'

test('leaving the cabin before the catch engages reverses the bar without moving the wheel', () => {
  const r = new Revolution()
  assert.ok(r.start())
  assert.ok(!r.start())
  r.step(.38, true)
  const down = r.bar
  assert.ok(down > .5 && down < 1)
  assert.equal(r.step(.01, false), 'cancel')
  assert.equal(r.bar, down)
  assert.ok(!r.start())
  r.step(.2, true)
  assert.ok(r.bar < down)
  assert.equal(r.step(.3, true), 'open')
  assert.equal(r.angle, 0)
  assert.ok(r.start())
})

test('the car stops at the sill and the catch stays closed throughout the trip', () => {
  for (const h of [1 / 120, 1 / 41, 1 / 20]) {
    const r = new Revolution(), changes = []
    assert.ok(r.start())
    let speed = 0, apex = 0
    for (let i = 0; i < 35 / h; i++) {
      const last = r.angle
      const change = r.step(h, true)
      if (change) changes.push(change)
      if (r.phase !== 'rolling' && change !== 'arrive') continue
      assert.equal(r.bar, 1)
      const v = (r.angle - last) * WHEEL.radius / h
      assert.ok(v >= 0 && v < 3.1 && Math.abs(v - speed) / h < 1.55)
      speed = v
      apex = Math.max(apex, r.height)
      if (change === 'arrive') {
        assert.equal(r.angle, TAU)
        assert.ok(r.height < 1e-9 && speed < .001)
      }
    }
    assert.deepEqual(changes, ['dispatch', 'arrive', 'open'])
    assert.ok(Math.abs(apex - WHEEL.radius * 2) < .0004)
    assert.equal(r.bar, 0)
    assert.ok(r.start())
  }
  assert.equal(angleAt(-1), 0)
  assert.equal(angleAt(100), TAU)
})

test('the emergency release raises the bar without restarting a broken wheel', () => {
  const r = new Revolution()
  r.start()
  r.step(1, true)
  r.step(12, true)
  r.phase = 'halted'
  const stopped = r.angle
  for (let i = 0; i < 60; i++) {
    r.release(1 / 60)
    assert.equal(r.start(), false)
    assert.equal(r.angle, stopped)
    if (i === 23) assert.ok(Math.abs(r.bar - .5) < .001)
  }
  assert.equal(r.bar, 0)
})
