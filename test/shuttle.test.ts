import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { RAPIER, STEP } from '../src/physics/physics.ts'
import { closestFixture } from '../src/game/sitting.ts'
import type { Water } from '../src/world/harbour/water.ts'
import { Shuttle } from '../src/world/city/shuttle.ts'
import { room, signs } from './city-site.ts'

await RAPIER.init()
signs()

function crossing(t: TestContext) {
  const site = room(t)
  const { s, w, world, fixtures } = site
  Object.assign(s, { events: { pedestrian: () => w.walker } })
  const taxi = new Shuttle(s, { splash: () => {} } as unknown as Water)
  const { boat, seats, route } = taxi
  world.timestep = STEP
  world.step()
  const first = seats[0]!.f
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / STEP); ++i) {
      taxi.step(STEP)
      fixtures.step(STEP)
      world.step()
      if (!(i % 17)) {
        for (const { f, offset } of seats) {
          assert.ok(Math.abs(f.at.x - offset - boat.body.translation().x) < .001)
          assert.equal(fixtures.near(f.at)?.filter(o => o === f).length, 1)
        }
      }
    }
  }
  return { ...site, taxi, boat, first, route, run }
}

test('only an actual passenger may use the benches, which travel and reset with the hull', t => {
  const { taxi, boat, w, pos, first, route, run, fixtures } = crossing(t)
  const origin = first.at.clone()
  pos.copy(first.at)
  pos.z += .86
  pos.y += .38
  assert.equal(closestFixture(w, 0), undefined)
  Object.assign(w.walker, { underfoot: boat })
  assert.equal(closestFixture(w, 0), first)
  for (let i = 0; i < 140; i++) {
    pos.copy(first.at).y += .106
    run(.1)
    assert.ok(taxi.aboard(pos) && !route.stopped)
  }
  assert.equal(route.bank, -1)
  assert.ok(!fixtures.near(origin)?.includes(first))
  const there = first.at.clone()
  boat.loosen()
  taxi.step(STEP)
  assert.equal(route.call(1), 'closed')
  assert.ok(!taxi.aboard(pos))
  boat.reset()
  assert.equal(route.bank, 1)
  assert.equal(route.call(1), 'board')
  assert.ok(!fixtures.near(there)?.includes(first))
  assert.ok(first.at.equals(origin) && fixtures.near(origin)?.includes(first))
})

test('the west call box summons the boat, which waits for a wader to pass', t => {
  const { w, pos, guest, run, first, route } = crossing(t)
  pos.set(131.2, .88, -68.76)
  const call = closestFixture(w, Math.PI / 2)?.machine
  assert.ok(call && call.verb === 'Call')
  call.use(guest)
  run(.37)
  assert.equal(call.verb, undefined)
  pos.set(167, 1.01, first.at.z)
  run(9)
  assert.ok(route.moving && route.stopped && !route.speed && route.position - pos.x > 4.3)
  pos.z += 3.5
  run(10)
  assert.ok(!route.moving && route.bank === -1)
  assert.equal(call.verb, undefined)
  assert.equal(route.call(1), 'ready')
  run(3)
  assert.equal(call.verb, 'Call')
})
