import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Blame } from '../src/game/blame.ts'
import type { Thing, ThingSpec } from '../src/physics/thing.ts'

const thing = (nature: ThingSpec['nature'], speed = 0): Thing => ({ spec: { nature }, before: new THREE.Vector3(speed, 0, 0), moving: speed > 0 }) as unknown as Thing
test('what somebody else nudges is theirs, and so is whatever that rolls into', () => {
  const blame = new Blame(), jogger = thing('moved', 1.5), drum = thing('loose'), next = thing('loose')
  assert.equal(blame.touch(drum, jogger), false)
  drum.before.setX(4)
  assert.equal(blame.touch(next, drum), false)
  assert.equal(blame.mine(next), false)
  // until the claimant flies into it
  blame.on(drum, true)
  assert.equal(blame.touch(next, drum), true)
  // or the town has been mended
  blame.clear()
  assert.equal(blame.mine(next), true)
})

test('somebody who only stands there does not make a thing theirs', () => {
  const blame = new Blame(), bystander = thing('moved', 0.1), drum = thing('loose', 4)
  assert.equal(blame.touch(drum, bystander), true)
  assert.equal(blame.mine(drum), true)
})

test('a pedestrian can begin pushing a parked object without a second collision event', () => {
  const blame = new Blame(), walker = thing('moved'), cart = thing('loose'), car = thing('loose')
  // Rapier reports the first contact only. They were touching at rest.
  assert.equal(blame.touch(walker, cart), false)
  cart.before.setX(4)
  assert.equal(blame.touch(cart, car), false)
  assert.equal(blame.mine(car), false)
  // A real impact from the player takes precedence in either order.
  blame.on(cart, true)
  cart.before.setX(0)
  assert.equal(blame.touch(cart, walker), false)
  assert.equal(blame.mine(cart), true)
  cart.before.setX(4)
  assert.equal(blame.touch(car, cart), true)
  assert.equal(blame.mine(car), true)
})

test('a quiet contact during or between flings does not put the town’s next push on the new claim', () => {
  for (const over of [true, false]) {
    const blame = new Blame(), walker = thing('moved'), cart = thing('loose')
    blame.on(cart, true)
    blame.touch(walker, cart, over)
    assert.equal(blame.mine(cart), !over)
    blame.next([], false)
    cart.before.setX(4)
    assert.equal(blame.touch(cart, thing('loose')), false)
    blame.on(cart, true)
    assert.equal(blame.touch(cart, thing('loose')), true)
    blame.next([], false)
    assert.equal(blame.mine(cart), true)
  }
})

test('a fresh player nudge after a quiet contact carries through to the next fling', () => {
  const blame = new Blame(), walker = thing('moved'), cart = thing('loose'), ball = thing('loose', 1)
  blame.on(cart, true)
  blame.touch(walker, cart)
  blame.on(ball, true)
  assert.ok(blame.touch(cart, ball))
  blame.next([], false)
  cart.before.setX(2)
  assert.ok(blame.touch(cart, thing('loose')))
})

test('a nudge from a prop already held by a pedestrian is only good for this fling', () => {
  for (const other of ['held', 'town', 'player']) {
    const blame = new Blame(), cart = thing('loose'), bin = thing('loose')
    blame.on(cart, true)
    blame.touch(cart, thing('moved'))
    blame.on(bin, other !== 'town')
    if (other === 'held') blame.touch(bin, thing('moved'))
    cart.before.setX(1.5)
    assert.ok(blame.touch(cart, bin))
    assert.ok(blame.mine(bin))
    blame.next([], false)
    bin.before.setX(1)
    assert.equal(blame.touch(bin, thing('loose')), other === 'player', other)
  }
})

test('on a walk, loose props need a shove and pass it on to the next prop', () => {
  const blame = new Blame(), bin = thing('loose', 6), cone = thing('loose'), crate = thing('loose')
  blame.next([], false, true)
  assert.equal(blame.touch(bin, cone), false)
  blame.push(bin)
  assert.equal(blame.touch(bin, cone), true)
  cone.before.setX(3)
  assert.equal(blame.touch(crate, cone), true)
  assert.equal(blame.mine(crate), true)
  // From a new walk to a shot from the sling, each has its own rules.
  blame.next([], false, true)
  assert.equal(blame.mine(cone), false)
  blame.next([], false)
  assert.equal(blame.mine(cone), true)
})

test('pieces from an accident keep their cause until they are reused', () => {
  const blame = new Blame(), lump = thing('loose', 5)
  Object.assign(lump.spec, { offstage: true, rubble: true })
  lump.state = 'home'
  blame.during(false, () => blame.freed(lump))
  assert.equal(blame.mine(lump), false)
  lump.state = 'loose'
  blame.freed(lump)
  assert.equal(blame.mine(lump), false)
  lump.state = 'home'
  blame.freed(lump)
  assert.equal(blame.mine(lump), true)
})

test('of two that are rolling, the one that is known to be somebody else\'s decides, unless it is slower', () => {
  const blame = new Blame(), theirs = thing('loose', 6), other = thing('loose', 0.6)
  blame.on(theirs, false)
  assert.equal(blame.touch(other, theirs), false)
  const fast = thing('loose', 9)
  assert.equal(blame.touch(fast, theirs), true)
  // what the claimant has hit is theirs at any speed
  const hit = thing('loose', 1)
  blame.on(hit, true)
  assert.equal(blame.touch(theirs, hit), true)
})

test('a faster passing car takes over a flying piano key after the impact on a walk', () => {
  const blame = new Blame(), key = thing('loose', 4.65), car = thing('moved', 6.85)
  blame.next([], false, true)
  Object.assign(key.spec, { offstage: true, rubble: true })
  key.state = 'home'
  blame.freed(key)
  assert.equal(blame.mine(key), true)
  assert.equal(blame.touch(key, car), false)
  assert.equal(blame.mine(key), false)
})

test('what the claimant moves is theirs again, by hand or with something they have hit', () => {
  const blame = new Blame(), jogger = thing('moved', 1.5), drum = thing('loose'), next = thing('loose'), hit = thing('loose', 2)
  blame.touch(drum, jogger)
  blame.touch(next, jogger)
  blame.on(hit, true)
  assert.equal(blame.touch(drum, hit), true)
  assert.equal(blame.mine(drum), true)
  blame.push(next)
  assert.equal(blame.mine(next), true)
  // but people go where they like, whoever has brushed past them
  blame.on(jogger, false)
  blame.push(jogger)
  assert.equal(blame.mine(jogger), false)
})

test('what is nudged between two flings is not on the next one, even if the last one had hit it', () => {
  const blame = new Blame(), jogger = thing('moved', 1.5), drum = thing('loose')
  blame.on(drum, true)
  blame.touch(drum, jogger, true)
  blame.next([], false)
  assert.equal(blame.mine(drum), false)
  // and what the last one had hit does not hand anything on
  const car = thing('moved', 6)
  blame.on(car, true)
  blame.touch(drum, car, true)
  blame.next([], false)
  assert.equal(blame.mine(drum), false)
  // during a fling it stays with whoever has hit it
  blame.on(drum, true)
  blame.touch(drum, jogger)
  assert.equal(blame.mine(drum), true)
})
