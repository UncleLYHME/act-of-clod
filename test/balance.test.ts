import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Balance, COURT, launch, through } from '../src/world/park/balance.ts'

const { tilt, seat, rim, radius } = COURT

test('a landing loads the cup once, with the throw delayed until the stop', () => {
  for (const hz of [60, 120, 240]) {
    const arm = new Balance(), shots: number[] = []
    arm.land(seat, 5.01)
    assert.ok(arm.rate > 0 && !arm.angle)
    for (let i = 1; i <= hz; i++) {
      const toss = arm.step(1 / hz, seat)
      assert.ok(Math.abs(arm.angle) <= tilt)
      if (toss) {
        assert.equal(arm.angle, tilt)
        assert.ok(i / hz > .083 && i / hz < .164)
        shots.push(toss)
      }
    }
    assert.equal(shots.length, 1)
    assert.equal(arm.angle, tilt)
    for (let i = 0; i < 4 * hz; ++i) assert.equal(arm.step(1 / hz, 0), 0)
    assert.equal(arm.angle, 0)
    assert.equal(arm.rate, 0)
  }
})

test('walking onto the seat, the handrail and the wrong end cannot fire the duck', () => {
  for (const [d, speed] of [[seat, 0], [seat, 2.65], [0, 8], [-seat, 8], [1.23, 5]] as const) {
    const arm = new Balance()
    arm.land(d, speed)
    for (let j = 0; j < 240; j++) assert.equal(arm.step(1 / 120, d), 0)
    if (Math.abs(d) === seat) assert.equal(arm.angle, Math.sign(d) * tilt)
    arm.reset()
    assert.equal(arm.load, 0)
    assert.equal(arm.angle, 0)
  }
})

test('the edge of the platform gives a short shot and the middle reaches the hoop', () => {
  const arm = new Balance()
  const peak = (d: number) => {
    arm.reset()
    arm.land(d, 4.21)
    const v = launch(arm.load)
    return COURT.axle + seat * Math.sin(tilt) + .391 + v.y ** 2 / 28
  }
  assert.ok(peak(seat) > rim + .5)
  assert.ok(peak(seat + .68) < rim)
})

test('a made shot must cross the plane of the rim from above and clear the edge', () => {
  assert.equal(through(rim - .1, 0, rim, 0), true)
  assert.equal(through(rim - .1, .18, rim + .01, .11), true)
  assert.equal(through(rim + .1, 0, rim - .1, 0), false)
  assert.equal(through(rim - .1, 0, rim - .01, 0), false)
  assert.equal(through(rim - .1, 0, rim + .01, radius), false)
})
