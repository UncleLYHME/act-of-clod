import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Vector3 } from 'three'
import { Ragdoll } from '../src/actor/ragdoll.ts'
import type { Controls } from '../src/core/input.ts'
import type { FlingWorld } from '../src/game/fling.ts'
import { closestFixture, Sitting } from '../src/game/sitting.ts'
import { Walker } from '../src/game/walker.ts'
import { Physics, RAPIER, STEP } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'
import { hints } from '../src/ui/hints.ts'
import type { Fuses } from '../src/world/bangs.ts'
import { Fixtures } from '../src/world/fixtures.ts'

await RAPIER.init()

function setup(t: TestContext) {
  const physics = new Physics(), { world } = physics
  t.after(() => world.free())
  const fixtures = new Fixtures()
  const add = (x: number, y: number, z: number, width: number, h: number, d: number) => {
    const thing = new Thing(physics, { at: [x, y, z], nature: 'bolted', name: 'Box', cover: 'contents', value: 1,
      shapes: [{ kind: 'box', half: [width, h, d] }] })
    physics.add(thing)
    return thing
  }
  add(0, -.5, 0, 8, .5, 8)
  const sofa = add(0, .4, 0, .95, .4, .42)
  fixtures.furniture(sofa, 'sofa')
  const ragdoll = new Ragdoll(physics), walker = new Walker(physics, ragdoll, () => 'gary', { crossing: () => undefined } as unknown as Fuses)
  walker.start(new Vector3(0, 0, 1.47), Math.PI, false)
  world.step()
  const w = { physics, walker, ragdoll, town: { fixtures }, rig: { heading: 0 }, sound: { play() {} }, say() {} } as unknown as FlingWorld
  return { w, sofa, add, walker, world, fixtures }
}

test('only an intact seat we can see, on the same floor and facing us, offers a place', t => {
  const { w, sofa, walker, world, add, fixtures } = setup(t)
  assert.equal(closestFixture(w, 0)?.thing, sofa)
  assert.equal(closestFixture(w, Math.PI), undefined)
  walker.pos.z = -1.3
  assert.equal(closestFixture(w, Math.PI), undefined)
  walker.pos.z = 1.4
  walker.pos.y += 3
  assert.equal(closestFixture(w, 0), undefined)
  walker.pos.y -= 3
  const wall = add(0, 1, .9, 2, 1, .08)
  world.step()
  assert.equal(closestFixture(w, 0), undefined)
  wall.remove()
  world.step()
  assert.equal(closestFixture(w, 0), fixtures.all[0])
  const guest = add(0, 1, .18, .17, .29, .19)
  world.step()
  assert.equal(closestFixture(w, 0), undefined)
  guest.remove()
  world.step()
  sofa.loosen()
  assert.equal(closestFixture(w, 0), undefined)
  sofa.reset()
  assert.equal(closestFixture(w, 0)?.thing, sofa)
})

test('sitting turns and lowers the body, freeing a blocked approach by standing to the side', t => {
  const { w, add, walker, world, fixtures } = setup(t)
  const seat = new Sitting(w, fixtures.all[0]!)
  for (let n = 0; n < 96; n++) seat.step(STEP)
  seat.draw()
  assert.ok(seat.settled)
  assert.ok(Math.abs(walker.pos.y - .526) < .001)
  assert.ok(Math.abs(walker.pos.z - .109) < .001)
  assert.ok(Math.abs(Math.sin(walker.yaw)) < 1e-5)
  add(0, .5, 1.47, .26, .5, .22)
  world.step()
  seat.control({ use: 'KeyE' } as Controls)
  let up = false
  for (let n = 0; n < 80 && !up; n++) up = seat.step(STEP)
  assert.ok(up)
  assert.ok(Math.abs(walker.pos.x) > .54, 'standing inside the box')
  assert.ok(walker.grounded && walker.on)
})

test('the seat prompt stays actionable and drops walking actions until the player stands', () => {
  assert.deepEqual(hints('keys', { kind: 'foot', car: 'Sit' }, 'rest')[0], ['E', 'Sit', true])
  assert.deepEqual(hints('pad', { kind: 'foot', seated: true, car: 'Stand' }), [['B', 'Stand up', true], ['Right stick', 'Look around', true]])
})

test('an approach held throughout sitting does not count as standing up again', t => {
  const { w, fixtures } = setup(t)
  const seat = new Sitting(w, fixtures.all[0]!)
  for (let i = 0; i < 180; i++) {
    seat.control({ x: 0, y: 1 } as Controls)
    assert.equal(seat.step(STEP), false)
  }
  assert.ok(seat.settled)
  seat.control({ x: 0, y: 0 } as Controls)
  seat.control({ x: 0, y: 1 } as Controls)
  seat.step(STEP)
  assert.ok(!seat.settled)
})
