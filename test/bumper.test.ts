import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Bumper } from '../src/world/cars/parts.ts'
import { End } from '../src/world/cars/wear.ts'

function tips(bar: Bumper): number[] {
  const p = bar.mesh.geometry.getAttribute('position')
  const v = new THREE.Vector3()
  const low = [1, 1]
  bar.mesh.updateMatrix()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(bar.mesh.matrix)
    if (Math.abs(v.x) < .75) continue
    const j = v.x < 0 ? 0 : 1
    low[j] = Math.min(low[j]!, v.y)
  }
  return low
}

for (const van of [false, true]) for (const front of [false, true]) {
  const make = () => new Bumper(front, van, 'L8')
  const label = (van ? 'van' : 'car') + (front ? ' front' : ' rear')
  test(label + ' hangs from the opposite clip, rebounds and straightens on the lift', () => {
    for (const bias of [-1, 1]) for (const hz of [30, 60, 120]) {
      const bar = make(), original = bar.mesh.geometry, end = new End()
      end.bumper = .96
      end.crease = .71
      end.bias = bias
      const j = bias < 0 ? 0 : 1
      bar.fit(end)
      const first = tips(bar)[j]!
      let low = first
      for (let i = 0; i < hz; i++) {
        if (bar.step(1 / hz)) low = Math.min(low, tips(bar)[j]!)
      }
      const last = tips(bar)
      assert.ok(last[1 - j]! > last[j]! + .19 && first > last[j]! + .17)
      assert.ok(low < last[j]! - .01 && low + (van ? .83 : .68) > 0)
      assert.ok(bar.mesh.visible && bar.exposed.visible && !bar.step(1 / 60))
      const saved = bar.mesh.geometry.getAttribute('position').array.slice()
      bar.fit(end, .75)
      assert.ok(tips(bar)[j]! > last[j]!)
      bar.fit(end, 1)
      assert.deepEqual(bar.mesh.geometry.getAttribute('position').array, saved)
      assert.deepEqual(tips(bar), last)
      end.reset()
      bar.fit(end)
      assert.equal(bar.mesh.geometry, original)
      assert.deepEqual(bar.mesh.position, bar.mount)
    }
  })
  test(label + ' keeps the fold in the loose part, separate from the replacement', () => {
    const bar = make(), twin = make(), end = new End()
    end.bumper = .74
    end.crease = .53
    bar.fit(end)
    const bent = bar.mesh.geometry
    assert.notEqual(bent, twin.mesh.geometry)
    end.bumper = 1
    const loose = bar.torn(0)
    bar.fit(end)
    assert.equal(loose, bent)
    assert.ok(!bar.mesh.visible && bar.exposed.visible)
    const p = loose.getAttribute('position')
    const base = twin.mesh.geometry.getAttribute('position')
    let low = 0, high = 0
    for (let i = 0; i < p.count; i++) {
      const dz = (front ? 1 : -1) * (p.getZ(i) - base.getZ(i))
      low = Math.min(low, dz)
      high = Math.max(high, dz)
      assert.equal(p.getY(i), base.getY(i))
    }
    assert.ok(low < -.029 && high > .081)
    const saved = p.array.slice()
    end.reset()
    bar.fit(end)
    assert.equal(bar.mesh.geometry, twin.mesh.geometry)
    assert.deepEqual(p.array, saved)
  })
}

test('registration stays cream with its black lettering facing out after a corner bends', () => {
  for (const paint of [undefined, 0xffbc25]) for (const bias of [-1, 0, 1]) {
    const bar = new Bumper(true, !!paint, 'CL0D', paint)
    const base = bar.mesh.geometry, src = base.getAttribute('position')
    const color = base.getAttribute('color'), index = base.index!
    const loose = bar.torn(bias)
    const p = loose.getAttribute('position'), tint = loose.getAttribute('color')
    const mesh = new THREE.Mesh(loose), ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, 0, -1))
    let seen = 0
    for (let j = 0; j < index.count; j += 3) {
      const id = index.getX(j)
      if (Math.abs(src.getX(id)) > .2) continue
      if (color.getX(id) > .99) assert.ok(tint.getX(id) > .99)
      if (Math.abs(src.getZ(id) - (paint ? .159 : .154)) > .00001) continue
      const centre = ray.ray.origin.set(0, 0, 0)
      for (let i = 0; i < 3; i++) centre.addScaledVector(new THREE.Vector3().fromBufferAttribute(p, index.getX(j + i)), 1 / 3)
      centre.z += .25
      assert.equal(ray.intersectObject(mesh, false)[0]?.faceIndex, j / 3)
      seen++
    }
    assert.ok(seen > 10)
  }
})
