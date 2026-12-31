import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Vector3 } from 'three'
import { closestFixture } from '../src/game/sitting.ts'
import { RAPIER, STEP } from '../src/physics/physics.ts'
import { TIDE } from '../src/world/harbour/chart.ts'
import { cargoYard } from '../src/world/city/port.ts'
import { room } from './city-site.ts'

await RAPIER.init()

function yard(t: TestContext) {
  const site = room(t)
  const { s, fixtures, world, add } = site
  add({ name: 'Ground', nature: 'fixed', cover: 'street', value: 0, at: [211, -.1, 162], shapes: [{ kind: 'box', half: [33, .1, 46] }] })
  add({ name: 'River wall', nature: 'fixed', cover: 'street', value: 0, at: [195.42, .456, 149], shapes: [{ kind: 'box', half: [.49, .46, 21.5] }] })
  const { load, m } = cargoYard(s)
  world.timestep = STEP
  world.step()
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / STEP); ++i) {
      fixtures.step(STEP)
      world.step()
      s.physics.sync()
    }
  }
  const p = () => new Vector3().copy(load.body.translation())
  return { ...site, m, load, p, run }
}

test('the hoist clears the parapet, brakes on request, and returns one box to the same barge', t => {
  const { load, m, p, run, pos, w, guest } = yard(t)
  pos.set(206, .88, 162)
  assert.ok(closestFixture(w, -Math.PI / 2) === m.button)
  assert.equal(m.verb, 'Unload')
  const ship = p()
  assert.ok(Math.abs(ship.y - 1.216 - .81 - TIDE) < .001)
  m.use(guest)
  run(4.03)
  const above = p()
  assert.ok(above.x > 194 && above.x < 197 && above.y > 5.8, JSON.stringify([above, m.verb]))
  m.use(guest)
  assert.equal(m.verb, 'Resume')
  run(.81)
  assert.ok(p().distanceTo(above) < .001 && load.before.length() === 0)
  m.use(guest)
  run(4.25)
  assert.equal(m.verb, 'Load')
  assert.ok(p().x > 198 && p().y < 1.26)
  m.use(guest)
  run(8.4)
  assert.equal(m.verb, 'Unload')
  assert.ok(p().distanceTo(ship) < .001)
})

test('a person, vehicle or crate blocks the descent. The hoist resumes without dropping through it', t => {
  const { m, guest, add, run, p } = yard(t)
  const obstruction = add({ nature: 'fixed', cover: 'street', name: 'Load', at: [198.7, .82, 162],
    value: 0, shapes: [{ kind: 'box', half: [.54, .82, .64] }] })
  const calls: string[] = []
  m.use({ ...guest, say: text => calls.push(text) })
  run(8.4)
  assert.deepEqual(calls, ['Clear the cargo bay'])
  assert.equal(m.verb, 'Resume')
  assert.ok(p().y >= 2.84 && p().y < 2.92)
  obstruction.remove()
  run(.08)
  const before = p()
  m.use(guest)
  run(.05)
  assert.ok(p().distanceTo(before) < .17)
  run(3.3)
  assert.equal(m.verb, 'Load')
})

test('a broken station or lost load halts the crane. Reset restores both ends', t => {
  const { m, load, guest, run, p } = yard(t)
  m.use(guest)
  run(2)
  const stop = p()
  m.thing.loosen()
  run(.73)
  assert.ok(p().distanceTo(stop) < .001 && !m.verb && !load.before.length())
  load.reset()
  m.thing.reset()
  run(.24)
  assert.ok(p().distanceTo(load.home.p) < .001 && m.watch?.equals(load.home.p))
  load.loosen()
  assert.ok(!m.verb, 'orphaned controls')
  load.reset()
  run(.1)
  m.use(guest)
  run(2.4)
  load.loosen()
  run(.36)
  assert.ok(load.body.isDynamic() && p().y < 5.29 && !m.verb)
})
