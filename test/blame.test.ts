import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Blame } from '../src/game/blame.ts'
import type { Thing, ThingSpec } from '../src/physics/thing.ts'

const thing = (nature: ThingSpec['nature'], speed = 0): Thing => ({ spec: { nature }, before: new THREE.Vector3(speed, 0, 0), moving: speed > 0 }) as unknown as Thing
/** They touch, the way a fling hears of it. */
const touch = (blame: Blame, a: Thing, b: Thing): boolean => {
  const mine = blame.between(a, b)
  if (!mine) blame.brush(a, b)
  return mine
}

test('what somebody else nudges is theirs, and so is whatever that rolls into', () => {
  const blame = new Blame(), jogger = thing('moved', 1.5), drum = thing('loose'), next = thing('loose')
  assert.equal(touch(blame, drum, jogger), false)
  drum.before.setX(4)
  assert.equal(touch(blame, next, drum), false)
  assert.equal(blame.mine(next), false)
  // until the claimant flies into it
  blame.on(drum, true)
  assert.equal(touch(blame, next, drum), true)
  // or the town has been mended
  blame.clear()
  assert.equal(blame.mine(next), true)
})

test('somebody who only stands there does not make a thing theirs', () => {
  const blame = new Blame(), bystander = thing('moved', 0.1), drum = thing('loose', 4)
  assert.equal(touch(blame, drum, bystander), true)
  assert.equal(blame.mine(drum), true)
})

test('of two that are rolling, the one that is known to be somebody else\'s decides, unless it is slower', () => {
  const blame = new Blame(), theirs = thing('loose', 6), other = thing('loose', 0.6)
  blame.on(theirs, false)
  assert.equal(touch(blame, other, theirs), false)
  const fast = thing('loose', 9)
  assert.equal(touch(blame, fast, theirs), true)
  // what the claimant has hit is theirs at any speed
  const hit = thing('loose', 1)
  blame.on(hit, true)
  assert.equal(touch(blame, theirs, hit), true)
})
