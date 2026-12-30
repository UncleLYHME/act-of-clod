import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MOTORS } from '../src/world/cars/motors.ts'
import { Tank } from '../src/world/cars/tank.ts'

const family = () => new Tank(MOTORS.family, false, 4, 38)

test('idling, coasting, reverse and full throttle have distinct fuel costs', () => {
  const cost = (speed: number, pedal: number, hz = 60, tank = family()) => {
    for (let i = 0; i < hz * 20; i++) tank.burn(1 / hz, speed, pedal)
    return tank.initial - tank.litres
  }
  assert.ok(cost(0, 0) > 0)
  assert.ok(cost(0, 0) < cost(6, 0))
  assert.ok(cost(6, 0) < cost(-6, -1))
  assert.equal(cost(6, 1), cost(-6, -1))
  assert.equal(cost(6, -1), cost(6, 0))
  assert.ok(cost(6, 1) < cost(18, 1))
  assert.ok(cost(6, 1) < cost(6, 1, 60, new Tank(MOTORS.panel, true, 0, 0)))
  assert.ok(Math.abs(cost(14, 1, 30) - cost(14, 1, 120)) < 1e-9)
})

test('one drive crosses reserve, runs dry and can take a partial or a full refill', () => {
  const tank = family()
  assert.ok(tank.percent > 20 && tank.percent < 100)
  assert.ok(!tank.low && !tank.full && !tank.empty)
  let low = false
  for (let i = 0; i < 60 * 240 && !tank.empty; i++) {
    tank.burn(1 / 60, MOTORS.family.top, 1)
    if (tank.low && !tank.empty) low = true
  }
  assert.ok(low && tank.empty)
  tank.burn(10, 10, -1)
  assert.equal(tank.litres, 0)
  assert.equal(tank.percent, 0)
  assert.equal(tank.fill(-1), 0)
  assert.equal(tank.fill(.02), .02)
  assert.equal(tank.percent, 1)
  assert.ok(!tank.empty && tank.low)
  assert.equal(tank.fill(100), tank.capacity - .02)
  assert.ok(tank.full && !tank.low)
  assert.equal(tank.percent, 100)
  assert.equal(tank.fill(1), 0)
})

test('restarting on a full tank burns fuel before the gauge drops a whole point', () => {
  const tank = family()
  tank.fill(tank.capacity)
  tank.burn(2, 0, 0)
  assert.ok(!tank.full && tank.litres < tank.capacity)
  assert.equal(tank.percent, 100)
  tank.burn(20, 0, 0)
  assert.equal(tank.percent, 99)
})
