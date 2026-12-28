import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Shoulder } from '../src/game/shoulder.ts'

await RAPIER.init()

test('a slow manual turn always takes over from the displayed horn angle, even at the end of the return', () => {
  const world = new Physics()
  const horn = { at: new Vector3(), slope: null, sidestep: -.763 }
  const road = { at: new Vector3(), slope: null }
  for (const hz of [30, 60, 120]) {
    const dt = 1 / hz, s = new Shoulder(world)
    for (let tap = 1; tap < hz * 2; tap++) {
      s.reset()
      for (let i = 0; i < hz; i++) s.glance(horn, 0, 0, 1, false, dt, 1.6)
      assert.ok(s.offset < -.74)
      s.glance(horn, 0, 0, 0, false, dt, 1.6)
      for (let i = 1; i < tap; i++) s.glance(road, 0, 0, i * dt, false, dt, 1.6)
      const seen = s.offset
      const bearing = s.glance(road, -.14 * dt, 0, 0, false, dt, 1.6) + s.offset
      assert.ok(Math.abs(bearing - seen + .14 * dt) < .0001, 'lost a slow turn at ' + tap + '/' + hz)
      for (let i = 1; i <= 4 * hz; i++) s.glance(road, 0, 0, i * dt, false, dt, 1.6)
      assert.ok(Math.abs(s.offset) < .001)
    }
  }
  world.world.free()
})
