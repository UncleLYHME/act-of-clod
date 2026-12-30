import assert from 'node:assert/strict'
import { test } from 'node:test'
import { VehicleUse } from '../src/game/vehicle-use.ts'
import type { UseKey } from '../src/core/input.ts'
import type { Thing } from '../src/physics/thing.ts'

// Two parked cars can have exactly the same model and name.
const car = { name: 'Family hatchback' } as Thing, other = { name: car.name } as Thing
const idle = { device: 'keys', tow: false, flop: false, smack: false, wave: false, kick: false, lift: false, tantrum: false } as const
const tap = { ...idle, use: 'KeyE' } as const
const held = { ...tap, useHeld: 'KeyE' } as const
const dt = 1 / 60
const frame = <T extends object>(keys: T, elapsed: number) => ({ ...keys, elapsed })

test('the first tap is only an offer, expires and must be repeated on the same car and side of the interaction', () => {
  const reach = new VehicleUse()
  assert.equal(reach.accept(car, false, frame(tap, dt)), false)
  assert.equal(reach.progress, 1)
  assert.equal(reach.accept(car, false, frame(idle, 1)), false)
  assert.equal(reach.progress, .5)
  assert.equal(reach.accept(car, false, frame(tap, 1)), false, 'the two second window closed')
  assert.equal(reach.accept(other, false, frame(tap, dt)), false)
  assert.equal(reach.pending?.car, other)
  assert.equal(reach.accept(other, true, frame(tap, dt)), false)
  assert.equal(reach.accept(other, true, frame(tap, .5)), true)
  assert.equal(reach.pending, undefined)
  assert.equal(reach.progress, 0)
})

test('a new driver in the same pooled chassis needs a fresh confirmation', () => {
  const reach = new VehicleUse(), traffic = { appearance: 8 } as Thing
  assert.equal(reach.accept(traffic, false, frame(tap, dt)), false)
  traffic.appearance++
  assert.equal(reach.accept(traffic, false, frame(tap, .25)), false)
  assert.equal(reach.accept(traffic, false, frame(tap, .25)), true)
})

test('a single hold takes the same time at different frame rates and can never trigger the return trip', () => {
  for (const hz of [30, 48, 60, 120]) for (const leaving of [false, true]) {
    const reach = new VehicleUse()
    assert.equal(reach.accept(car, leaving, frame(held, 1 / hz)), false)
    const down = { ...idle, useHeld: held.useHeld }
    for (let i = 1; i < Math.ceil(.36 * hz); i++) {
      assert.equal(reach.accept(car, leaving, frame(down, 1 / hz)), false)
      assert.ok(reach.progress > 0 && reach.progress < 1)
    }
    assert.equal(reach.accept(car, leaving, frame(down, 1 / hz)), true)
    for (let i = 0; i < hz; i++) assert.equal(reach.accept(car, !leaving, frame(down, 1 / hz)), false)
    assert.equal(reach.pending, undefined)
  }
})

test('releasing early, leaving reach or doing something else cancels a hold', () => {
  const reach = new VehicleUse()
  const down = { ...idle, useHeld: held.useHeld }
  for (const stop of [null, { flop: true }, { smack: true }, { wave: true }, { kick: true }, { lift: true }, { tantrum: true }, { tow: true }, { useCancelled: true }]) {
    assert.equal(reach.accept(car, false, frame(held, dt)), false)
    assert.equal(reach.accept(car, false, frame(down, .2)), false)
    assert.equal(reach.accept(stop ? car : null, false, frame({ ...down, ...stop }, .2)), false)
    assert.equal(reach.pending, undefined)
    assert.equal(reach.accept(car, false, frame(down, .5)), false)
  }
  assert.equal(reach.accept(car, false, frame(held, dt)), false)
  assert.equal(reach.accept(car, false, frame(idle, .35)), false)
  assert.equal(reach.accept(car, false, frame(down, .35)), false, 'a held signal without a new press')
  assert.equal(reach.accept(car, false, frame(idle, 1.4)), false)
  assert.equal(reach.pending, undefined)
})

test('a second tap has to come from the same control and device', () => {
  const reach = new VehicleUse()
  for (const use of ['KeyE', 'KeyC', 'MouseRight', 'TouchUse', 'Pad1'] as const satisfies readonly UseKey[]) {
    const device = use === 'Pad1' ? 'pad' : use === 'TouchUse' ? 'touch' : 'keys'
    assert.equal(reach.accept(car, true, frame({ ...idle, device, use }, dt)), false)
  }
  assert.equal(reach.accept(car, true, frame({ ...idle, device: 'pad', use: 'Pad1' }, dt)), true)
  assert.equal(reach.accept(car, true, frame(tap, dt)), false)
  assert.equal(reach.accept(car, true, frame({ ...idle, device: 'touch' }, dt)), false)
  assert.equal(reach.accept(car, true, frame(tap, dt)), false)
  reach.clear()
  assert.equal(reach.accept(car, true, frame(tap, dt)), false)
  assert.equal(reach.accept(car, true, frame({ ...held, flop: true }, dt)), true, 'braking is compatible with getting out')
})

test('moving to another door on the same car requires its own confirmation', () => {
  const reach = new VehicleUse()
  assert.equal(reach.accept(car, false, frame(tap, dt), 1), false)
  assert.equal(reach.accept(car, false, frame(tap, dt), 2), false)
  assert.equal(reach.pending?.seat, 2)
  assert.equal(reach.accept(car, false, frame(tap, dt), 2), true)
})
