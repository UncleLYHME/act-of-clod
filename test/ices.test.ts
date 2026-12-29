import assert from 'node:assert/strict'
import test from 'node:test'
import { BAYS } from '../src/world/ices/bays.ts'
import { fromLoop, LOOP } from '../src/world/layout.ts'

for (const bay of BAYS) {
  test(bay.name + ' directions turn in from the outer lane and straighten before the window', () => {
    assert.deepEqual(bay.approach(bay.aim), [])
    for (const direction of [-1, 1]) {
      const [lane, ready] = bay.approach(bay.point(1, -33 * direction))
      assert.ok(lane && ready)
      assert.ok(Math.abs(fromLoop(lane.x, lane.z) - LOOP.lane) < .01)
      assert.ok(ready.distanceTo(bay.aim) > 4.4 && lane.distanceTo(ready) > 4)
      const heading = Math.atan2(bay.x - ready.x, bay.z - ready.z)
      assert.equal(bay.window(bay.aim, heading), direction)
    }
  })

  test(bay.name + ' serves a parked van through the window facing the pavement', () => {
    for (const direction of [1, -1]) {
      const yaw = bay.yaw + (direction < 0 ? Math.PI : 0)
      assert.equal(bay.window(bay.aim, yaw), direction)
      assert.equal(bay.window(bay.point(1.48, -2.9), yaw - .678), direction)
      assert.equal(bay.window(bay.point(-1.66, 2.87), yaw + .712), direction)
      assert.equal(bay.window(bay.point(0, 3.1), yaw), 0)
      assert.equal(bay.window(bay.point(-1.86, 0), yaw), 0)
      assert.equal(bay.window(bay.point(0, 0).setY(1.5), yaw), 0)
      assert.equal(bay.window(bay.aim, yaw + .89), 0)
      assert.equal(bay.window(bay.stand, yaw), 0)
    }
    for (const other of BAYS) if (other !== bay) assert.equal(other.window(bay.aim, bay.yaw), 0)
  })
}
