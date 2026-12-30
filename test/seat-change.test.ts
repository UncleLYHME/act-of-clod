import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { SeatChange, nextSeat, seatAt } from '../src/game/seat-change.ts'
import { SEAT_DROP } from '../src/actor/steering.ts'
import { carSpec, vanSpec } from '../src/world/vehicles.ts'

const hatch = carSpec([0, 0, 0], 0, 0x159a9b)
const van = vanSpec([0, 0, 0], 0, { name: 'Delivery', color: 0x4f8f9f, band: 0xe7ddbf, value: 0 })

test('stand by a specific door to get its seat, including the back of the hatch', () => {
  for (const spec of [hatch, van]) {
    const a = spec.axles!
    for (const door of a.doors) {
      assert.equal(seatAt(a, door.side * 1.42, door.outer.z), door.seat)
      assert.equal(seatAt(a, door.side * 1.48, door.outer.z + .19), door.seat)
    }
    assert.equal(seatAt(a, -.03, -2.22), 0)
    assert.equal(seatAt(a, 1.66, a.truck ? .72 : -.432), 1)
  }
})

test('cycle in cabin order, skip occupied seats and never offer the same place', () => {
  assert.equal(nextSeat(4, 0, () => false), 1)
  assert.equal(nextSeat(4, 0, i => i === 1 || i === 2), 3)
  assert.equal(nextSeat(4, 3, i => i === 1), 0)
  assert.equal(nextSeat(2, 1, () => false), 0)
  assert.equal(nextSeat(2, 0, i => i === 1), undefined)
})

test('a change follows the car, ducks between rows and ends on the exact new cushion', () => {
  for (const cabin of [hatch.cabin!, van.cabin!]) {
    for (const [i, from] of cabin.seats.entries()) for (const [j, to] of cabin.seats.entries()) {
      if (i === j) continue
      for (const hz of [30, 60, 120]) {
        const change = new SeatChange(cabin, i, j)
        const last = new THREE.Vector3(...from.at)
        last.y -= SEAT_DROP
        for (let n = 0; n < 2 * hz && !change.done; n++) {
          change.step(1 / hz)
          assert.ok(last.distanceTo(change.at) < 4.6 / hz)
          last.copy(change.at)
          if (from.at[2] !== to.at[2] && Math.abs(change.at.z + .3) < .086) assert.ok(Math.abs(change.at.x) < .1)
        }
        assert.ok(change.done)
        const goal = new THREE.Vector3(...to.at)
        goal.y -= SEAT_DROP
        assert.ok(last.distanceTo(goal) < 1e-6)
      }
    }
  }
})
