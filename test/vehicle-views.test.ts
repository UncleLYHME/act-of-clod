import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { levels } from '../src/gfx/pool.ts'
import { carSpec, vanSpec } from '../src/world/vehicles.ts'
import { stuntCar } from '../src/world/stunts.ts'

test('the stunt stripes clear the rolled nose even in the distant drawing', () => {
  const a = stuntCar().axles!, body = a.chassis
  assert.ok(body instanceof THREE.Mesh)
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0))
  for (const [i, g] of levels(a.lid!.geometry).entries()) {
    assert.ok(g)
    const color = g.getAttribute('color')
    const lid = new THREE.Mesh(g)
    const car: THREE.Mesh = new THREE.Mesh(levels(body.geometry)[i]!)
    for (const x of [-.14, .14]) for (let z = 1.1; z <= 1.7; z += .02) {
      ray.ray.origin.set(x, .7, z)
      const stripe = ray.intersectObject(lid)[0]
      const hull: THREE.Intersection | undefined = ray.intersectObject(car)[0]
      assert.ok(stripe && hull && stripe.distance < hull.distance, 'stripe buried at level ' + i)
      const j = stripe.face!.a
      assert.ok(color.getX(j) > .98 && color.getY(j) > .35)
    }
  }
})

for (const truck of [false, true]) {
  const car = truck ? vanSpec([0, 0, 0], 0, { name: 'Van', color: 0x4f8f9f, band: 0xe7ddbf, value: 0 })
    : carSpec([0, 0, 0], 0, 0x7a5f8f)
  const a = car.axles!
  test(car.name + ' keeps a round tyre and visible alloy across all distances', () => {
    const tyre = a.tyres[0]!
    const ref = tyre.geometry.index!.count
    for (const [level, geo] of levels(tyre.geometry).entries()) {
      assert.ok(geo)
      if (level) assert.ok(geo.index!.count < ref / 4)
      const wheel = new THREE.Mesh(geo, tyre.material)
      for (let i = 0; i < 72; ++i) {
        const angle = i * Math.PI / 36
        const v = new THREE.Vector3(0, Math.cos(angle), Math.sin(angle))
        const edge = new THREE.Raycaster(v.clone(), v.clone().negate()).intersectObject(wheel, false)[0]
        assert.ok(edge && Math.abs(edge.point.length() - a.radius) < a.radius * .04, 'tread at ' + [level, i])
      }
      for (const e of [-1, 1]) for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * .4, r = a.radius * .374
        const ray = new THREE.Raycaster(new THREE.Vector3(e, Math.cos(angle) * r, Math.sin(angle) * r), new THREE.Vector3(-e, 0, 0))
        const hits = ray.intersectObject(wheel, false)
        const hit = hits[0]
        assert.ok(hit?.face && geo.getAttribute('color').getX(hit.face.a) > .48, 'dark spoke at ' + [level, i, e])
        if (level) assert.ok(hits.every(h => Math.abs(h.distance - hit.distance) < 1e-6), 'stacked wheel faces')
      }
    }
  })

  test(car.name + ' has an unbroken roof, doors and working lamps in each lighter model', () => {
    a.input(0, true, true)
    a.illuminate(true)
    a.distress()
    a.settle(1 / 60)
    a.root.updateMatrixWorld(true)
    const parts = new Map<THREE.Mesh, ReturnType<typeof levels>>()
    a.root.traverseVisible(o => { if (o instanceof THREE.Mesh) parts.set(o, levels(o.geometry)) })
    assert.ok(a.chassis instanceof THREE.Mesh)
    const hull = a.chassis, ref = hull.geometry.index!.count
    for (const level of [1, 2, 3]) {
      const shapes: THREE.Mesh[] = [], source = new Map<THREE.Object3D, THREE.Mesh>()
      for (const [part, views] of parts) {
        const shape = views[level]
        if (!shape) continue
        const mesh = new THREE.Mesh(shape, part.material)
        mesh.matrixWorld.copy(part.matrixWorld)
        source.set(mesh, part)
        shapes.push(mesh)
        if (part === hull) assert.ok(shape.index!.count < ref / 4)
      }
      function visible(from: THREE.Vector3, to: THREE.Vector3, expected: THREE.Mesh, what: string, handle?: THREE.Mesh) {
        const ray = new THREE.Raycaster(from, to.clone().sub(from).normalize())
        const hit = ray.intersectObjects(shapes, false).find(h => source.get(h.object) !== handle)
        assert.ok(hit && source.get(hit.object) === expected, what + ' at level ' + level)
      }
      const z = truck ? 1.08 : 0
      visible(new THREE.Vector3(0, 3, z), new THREE.Vector3(0, 0, z), hull, 'roof')
      for (const door of a.doors) {
        const { high, low, front, back } = door.jamb
        for (const k of [.12, .38, .82]) for (const j of [.18, .5, .8]) {
          const z = back + (front - back) * k
          const sill = door.seat < 2 ? low : Math.max(low, -.31 + Math.sqrt(Math.max(0, .43 ** 2 - (z + 1.08) ** 2)))
          const from = new THREE.Vector3(door.side * 3, sill + (high - sill) * j, z)
          visible(from, from.clone().setX(0), door.panel, 'door ' + [k, j], door.handle)
        }
      }
      for (const lamp of a.lamps) {
        for (const [p, lens] of [[lamp.frame.position, lamp.lit], [lamp.frontSignal, a.signals.bulb(lamp.side)],
          [lamp.rearSignal, a.signals.bulb(lamp.side)], [lamp.tail, a.stop]] as const) {
          visible(p.clone().setZ(3 * Math.sign(p.z)), p, lens, 'light at ' + p.toArray())
        }
      }
    }
  })
}
