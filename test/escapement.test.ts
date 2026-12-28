import assert from 'node:assert/strict'
import test from 'node:test'
import { TAU, wrap } from '../src/core/math.ts'
import { Escapement, TIP } from '../src/world/rail/escapement.ts'

test('the key adds exactly two laps and never interrupts a spin', () => {
  for (const hz of [30, 60, 120]) {
    const clock = new Escapement()
    clock.reset(40)
    clock.wind(40)
    const start = clock.angle
    for (let i = 1; i <= hz * 8; ++i) {
      const before = clock.angle
      if (i === hz) clock.wind(41)
      clock.step(40 + i / hz, 1 / hz)
      assert.ok(clock.angle > before && clock.angle - before < 2.5 / hz)
    }
    assert.equal(clock.spinning(48), false)
    assert.ok(Math.abs((clock.angle - start) / TAU - 2 - 8 / 60) < 1e-8)
  }
})

test('a shoe can slip the clutch for minutes without storing up speed', () => {
  const clock = new Escapement(), shoe = { x: 1, y: 1.1, z: -2.5, grounded: true }
  clock.wind(0)
  for (let i = 1; i <= 120; ++i) clock.step(i / 60, 1 / 60, shoe)
  assert.ok(clock.paused)
  const stopped = clock.angle
  for (let i = 121; i <= 60 * 145; ++i) clock.step(i / 60, 1 / 60, shoe)
  assert.equal(clock.angle, stopped)
  assert.ok(!clock.credit)
  for (let i = 60 * 145 + 1; i <= 60 * 160; ++i) {
    const prev = clock.angle
    clock.step(i / 60, 1 / 60)
    assert.ok(clock.angle >= prev && clock.angle - prev < .01)
  }
  assert.ok(Math.abs(wrap(clock.angle - TAU * 160 / 60)) < 1e-8)
  assert.ok(!clock.paused)
})

test('the leap must clear a moving arm and stay inside its tip', () => {
  for (const [x, y, grounded, credit] of [
    [2.63, 2.17, false, true], [2.63, 1.38, false, false], [2.63, 2.17, true, false],
    [2.63, 7, false, false], [TIP + .06, 2.17, false, false], [.42, 2.3, false, false],
  ] as const) {
    const clock = new Escapement()
    clock.wind(0)
    for (let i = 1; i <= 130; i++) clock.step(i / 60, 1 / 60, { x, y, z: 0, grounded })
    assert.equal(clock.credit, credit)
    clock.reset(12)
    assert.ok(!clock.credit && !clock.spinning(12))
    assert.equal(clock.angle, TAU / 5)
  }
})
