import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Road, ROADS } from '../src/life/roads.ts'
import { Signals } from '../src/world/cars/signals.ts'

test('signal ahead of the junction, wait in the queue, then cancel on the new road', () => {
  for (const side of [-1, 1]) {
    const road = new Road([[0, -20], [0, 0], [side * 20, 0]]), lights = new Signals(false, false)
    assert.equal(road.signal(4), 0)
    assert.equal(road.signal(6), side)
    for (let frame = 0; frame < 360; frame++) {
      lights.approach(road.signal(frame < 300 ? 10 : 17 + (frame - 300) / 14))
      lights.step(1 / 60, false, true)
      assert.equal(lights.lit, side)
      assert.equal(lights.bulb(side).visible, true)
      assert.equal(lights.bulb(-side).visible, false)
    }
    lights.approach(road.signal(25))
    lights.step(1 / 60, false, true)
    assert.equal(lights.lit, 0)
    lights.approach(road.signal(17))
    lights.step(1 / 60, false, false)
    assert.equal(lights.lit, side)
    lights.step(1 / 60, false, false)
    assert.equal(lights.lit, 0, 'ghost signal after leaving the route')
  }
})

test('ring road drivers only indicate where they leave or join the high street', () => {
  for (const [route, wanted] of [[ROADS.east, []], [ROADS.west, []], [ROADS.harbourFromWest, [1, 1]],
    [ROADS.harbourFromEast, [-1, -1]], [ROADS.fairFromWest, [-1, -1]], [ROADS.fairFromEast, [1, 1]],
    [ROADS.northFromWest, [1, -1, 1]]] as const) {
    const turns: number[] = []
    let last = 0
    for (let s = 0; s < route.length; s += .25) {
      const now = route.signal(s)
      if (now && last !== now) turns.push(now)
      last = now
    }
    assert.deepEqual(turns, wanted)
  }
})

for (const hz of [30, 60, 120]) test('driver signals ignore corrections and yield to hazards at ' + hz + ' Hz', () => {
  const lights = new Signals(true, false)
  const drive = (amount: number, seconds: number) => {
    let edges = 0
    for (let i = 0; i < Math.round(hz * seconds); i++) {
      lights.steer(amount)
      if (lights.step(1 / hz, true, false)) edges++
    }
    return edges
  }
  assert.equal(drive(.44, 1), 0)
  assert.equal(drive(1, .14), 0)
  assert.equal(drive(0, .3), 0)
  assert.equal(drive(1, 1.6), 5)
  assert.ok(lights.bulb(1).visible && !lights.bulb(-1).visible)
  assert.equal(drive(-1, .27), 2)
  assert.ok(!lights.bulb(1).visible && lights.bulb(-1).visible)
  drive(0, .24)
  assert.equal(lights.lit, 0)
  drive(-1, .36)
  lights.distress()
  assert.equal(drive(1, .13), 1)
  assert.ok(lights.bulbs.every(m => m.visible))
  drive(1, .32)
  assert.ok(lights.bulbs.every(m => !m.visible))
  lights.reset()
  drive(1, .25)
  assert.equal(lights.lit, 1)
  lights.step(1 / hz, false, false)
  assert.equal(lights.lit, 0)
})

test('Calm holds a single arrow continuously and lets hazards override the turn', () => {
  const lights = new Signals(false, true)
  lights.steer(-1)
  for (let i = 0; i < 120; i++) {
    lights.step(1 / 60, true, true)
    if (i > 13) assert.equal(lights.lit, -1)
  }
  lights.distress()
  for (let i = 0; i < 120; i++) {
    lights.step(1 / 60, true, true)
    assert.ok(lights.both && lights.bulbs.every(m => m.visible))
  }
  lights.reset()
  assert.ok(lights.bulbs.every(m => !m.visible))
})
