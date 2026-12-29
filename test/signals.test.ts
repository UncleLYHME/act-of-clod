import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { carSpec, vanSpec } from '../src/world/vehicles.ts'

for (const van of [false, true]) {
  test(`${van ? 'Van' : 'Hatchback'} flashers shine through amber lenses, clear of reverse and brake lights`, () => {
    const spec = van ? vanSpec([0, 0, 0], 0, { name: 'Van', color: 0x457523, band: 0, value: 0 })
      : carSpec([0, 0, 0], 0, 0x7a5f8f)
    const a = spec.axles!
    a.input(0, true, true)
    a.illuminate(true)
    a.distress()
    a.settle(1 / 60)
    assert.ok(a.signals.bulbs.every(b => b.visible))
    a.root.updateMatrixWorld(true)
    const surfaces: THREE.Object3D[] = []
    a.root.traverseVisible(o => { if (o instanceof THREE.Mesh) surfaces.push(o) })
    for (const side of [-1, 1]) {
      function through(x: number, y: number, direction: number, lens: THREE.Object3D) {
        const ray = new THREE.Raycaster(new THREE.Vector3(side * x, y, direction * 3), new THREE.Vector3(0, 0, -direction))
        ray.layers.enableAll()
        const hits = ray.intersectObjects(surfaces, false)
        assert.ok(hits[0]?.object === lens, 'obscured bulb on ' + [side, x, y])
        assert.ok(hits.find(h => h.object !== lens)?.object === a.chassis, 'no lens behind bulb')
      }
      through(van ? .733 : .637, van ? .104 : -.116, 1, a.signals.bulb(side))
      through(van ? .837 : .672, van ? .037 : .009, -1, a.signals.bulb(side))
      through(van ? .737 : .572, van ? .037 : .009, -1, a.reverse)
    }
  })
}

test('ten warning flashes at every frame rate, independent of ignition, lamps, and pedals', () => {
  const a = carSpec([0, 0, 0], 0, 0x7a5f8f).axles!
  for (const rate of [30, 60, 120]) {
    a.input(0)
    a.distress()
    const edges: number[] = []
    for (let i = 0; i < 7 * rate; i++) {
      if (i === rate) a.switchLights()
      if (i === 2 * rate) a.input(null)
      const on = a.signals.bulbs.every(b => b.visible)
      a.settle(1 / rate)
      if (on !== a.signals.bulbs.every(b => b.visible)) edges.push(i / rate)
      assert.ok(!a.braking && !a.backing)
    }
    assert.equal(edges.length, 20)
    edges.forEach((at, i) => assert.ok(Math.abs(at - .32 * i) <= 1 / rate + .00001))
    assert.ok(a.signals.bulbs.every(b => !b.visible))
    a.reset()
  }
})

test('Calm keeps a steady warning until timeout, reset or repair', () => {
  const a = carSpec([0, 0, 0], 0, 0x7a5f8f).axles!
  for (const end of ['reset', 'repair', 'timeout']) {
    a.distress()
    for (let i = 0; i < 380; i++) {
      a.settle(1 / 60, true)
      assert.ok(a.signals.bulbs.every(b => b.visible))
    }
    if (end === 'repair') a.clearWarning()
    if (end === 'reset') a.reset()
    a.settle(.1, true)
    assert.ok(a.signals.bulbs.every(b => !b.visible))
    a.settle(.1)
    assert.ok(a.signals.bulbs.every(b => !b.visible))
  }
})
