import assert from 'node:assert/strict'
import test from 'node:test'
import { MOTORS, power, rpm, shift, type Motor } from '../src/world/cars/motors.ts'

function run(m: Motor, gas: number, start = 0, belt = false, water = false): number {
  let speed = start
  for (let i = 0; i < 720; i++) speed = power(m, 1 / 120, speed, gas, false, 1, belt, water)
  return speed
}

test('even the fastest car obeys the wash belt and slows in the shallows', () => {
  for (const m of Object.values(MOTORS)) {
    assert.equal(run(m, .5), m.top / 2)
    assert.equal(run(m, -1), -m.reverse)
    assert.equal(run(m, 1, m.top, true), 3.46)
    assert.equal(run(m, -1, m.top, true), -3.46)
    assert.equal(run(m, 1, m.top, false, true), m.top * .41)
  }
})

test('the gearbox does not hunt near a shift or stay in third when reversing', () => {
  const m = MOTORS.family
  assert.equal(shift(m, 8, 0), 1)
  assert.equal(shift(m, 7.7, 1), 1)
  assert.ok(rpm(m, 8, 0, 1) > rpm(m, 8, 1, 1))
  assert.equal(shift(m, 15, 1), 2)
  assert.equal(shift(m, 14, 2), 2)
  assert.equal(shift(m, 11, 2), 1)
  assert.equal(shift(m, -1, 2), 0)
  assert.ok(rpm(m, -5, 0, 0) > rpm(m, -2, 0, 0))
  assert.equal(shift(MOTORS.sport, 8, 0), 0)
})

test('running dry preserves pedal strength in both directions and cuts drive at zero', () => {
  const next = (speed: number, pedal: number) => power(MOTORS.family, .1, speed, pedal, false, 1, false, false, true)
  for (const dir of [-1, 1]) {
    assert.ok(Math.abs(next(dir * 5, -dir * .1) - dir * 4.636) < 1e-6)
    assert.ok(Math.abs(next(dir * 5, -dir) - dir * 2.8) < 1e-6)
    assert.equal(next(dir * 5, dir), next(dir * 5, 0))
    assert.equal(next(dir * .2, -dir), 0)
    assert.equal(next(0, dir), 0)
  }
})

test('the electric float has no idle or gear change', () => {
  const m = MOTORS.float
  assert.equal(rpm(m, 0, 0, 1), 0)
  assert.equal(rpm(m, m.top / 2, 0, 0), .5)
  assert.equal(shift(m, m.top, 0), 0)
  assert.ok(run(m, 0, m.top) < run(MOTORS.family, 0, m.top))
})
