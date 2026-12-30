import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { prepareReach, Reach } from '../src/actor/reach.ts'
import { POSES } from '../src/actor/pose.ts'
import { Lighter } from '../src/actor/lighter.ts'

function tryIt(hz: number, roll: number, retry = false) {
  const lighter = new Lighter(roll, retry)
  let clicks = 0, contacts = 0, flame = false, bent = false
  for (let i = 0; i < 5 * hz && !lighter.done; i++) {
    const cue = lighter.step(1 / hz)
    if (cue === 'flick') {
      clicks++
      assert.ok(lighter.drawn && lighter.squat > 1, 'must draw it and crouch first')
      assert.equal(lighter.dip, 0)
    }
    if (lighter.dip > .9) bent = true
    if (cue === 'touch') {
      assert.ok(flame && bent && lighter.burning && lighter.dip > .99)
      contacts++
    }
    flame ||= lighter.burning
  }
  assert.ok(lighter.done && !lighter.drawn && !lighter.burning && !lighter.squat)
  return { clicks, contacts, flame, bent }
}

test('the flint can catch early, sputter or fail, independent of the display rate', () => {
  for (const hz of [30, 60, 120]) {
    for (const [roll, clicks] of [[.01, 1], [.28, 2], [.68, 3], [.87, 4]] as const) {
      assert.deepEqual(tryIt(hz, roll), { clicks, contacts: 1, flame: true, bent: true })
    }
    assert.deepEqual(tryIt(hz, .99), { clicks: 4, contacts: 0, flame: false, bent: false })
    assert.equal(tryIt(hz, .99, true).contacts, 1, 'retry escaped the run of bad luck')
  }
})

test('changing the leading hand blends the nozzle pose through both ends of the draw', () => {
  const nozzle = new Reach(), lighter = new Lighter(.3)
  nozzle.at.set(.3, 1, .35)
  nozzle.weight = 1
  lighter.hand.side = 'R'
  lighter.hand.other = nozzle
  const pose = (hand: Reach) => {
    const body = structuredClone(POSES.limp)
    prepareReach(body, new Vector3(0, .9, 0), 0, 0, hand)
    return [...body.waist, ...body.neck]
  }
  assert.deepEqual(pose(lighter.hand), pose(nozzle))
  lighter.hand.weight = 1
  const crouching = pose(lighter.hand)
  lighter.hand.other = undefined
  assert.deepEqual(crouching, pose(lighter.hand))
})
