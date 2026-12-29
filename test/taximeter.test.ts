import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { Axles } from '../src/world/axles.ts'
import { Taximeter } from '../src/world/taxi/meter.ts'
import { carSpec } from '../src/world/vehicles.ts'

function display() {
  const car = new Axles(new THREE.Group(), false)
  const meter = new Taximeter(car)
  const [free, busy] = car.chassis.children.slice(-3)
  const fascia = new THREE.Group()
  meter.fit(fascia)
  const bars = fascia.children[0]!.children
  const read = () => [0, 7, 14, 21].map(at =>
    bars.slice(at, at + 7).reduce((n, bar, i) => n | (Number(bar.visible) << i), 0))
  return { car, meter, free: free!, busy: busy!, bars, read }
}

test('the roof and all four digits agree with the fare, including a hired cab at zero', () => {
  const { meter, busy, free, read } = display()
  assert.equal(meter.fare, null)
  assert.ok(free.visible && !busy.visible)
  assert.deepEqual(read(), [0, 0, 0, 0x3f])
  meter.show(0)
  assert.ok(!free.visible && busy.visible)
  meter.show(1098)
  assert.deepEqual(read(), [0x06, 0x3f, 0x6f, 0x7f])
  meter.show(24.6)
  assert.deepEqual(read(), [0, 0, 0x5b, 0x66])
  assert.equal(meter.fare, 24)
  meter.show(10000)
  assert.deepEqual(read(), [0x6f, 0x6f, 0x6f, 0x6f])
  assert.equal(meter.fare, 9999)
  meter.show(null)
  assert.ok(free.visible && !busy.visible)
  assert.deepEqual(read(), [0, 0, 0, 0x3f])
})

test('the meter switches existing segments without waking other cabs or redrawing the same fare', () => {
  const a = display(), b = display()
  const parts = a.bars.map(led => led.uuid)
  const before = a.car.root.userData.stir
  for (let i = 0; i < 1000; i++) a.meter.show(Math.floor(i / 10))
  assert.equal(a.car.root.userData.stir, before + 100)
  assert.equal(a.bars.length, 28)
  assert.deepEqual(a.bars.map(led => led.uuid), parts)
  assert.deepEqual(b.read(), [0, 0, 0, 0x3f])
  assert.ok(b.free.visible && !a.free.visible)
})

test('only a taxi gets the roof light and its roller clearance', () => {
  const taxi = carSpec([0, 0, 0], 0, 0xffbd41, true).axles!
  const car = carSpec([0, 0, 0], 0, 0xffbd41).axles!
  assert.ok(taxi.meter && !car.meter)
  assert.ok(taxi.roof > car.roof)
})
