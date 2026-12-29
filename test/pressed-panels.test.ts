import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { PATTERN } from '../src/gfx/surface.ts'
import { Panels } from '../src/world/cars/panels.ts'
import { carSpec, vanSpec } from '../src/world/vehicles.ts'

const hatch = () => carSpec([0, 0, 0], 0, 0x7a5f8f).axles!
const van = () => vanSpec([0, 0, 0], 0, { name: 'Van', color: 0x4f8f9f, band: 0xe7ddbf, value: 0 }).axles!

test('a side blow creases the skin without exposing the door card or dislodging the handle', () => {
  for (const side of [-1, 1]) {
    const a = hatch(), press = new Panels(), door = a.doors.find(d => d.side === side)!
    const skin = door.panel.geometry, source = skin.getAttribute('position')
    a.wear.strike(0, 22, side, 0)
    press.fold(a)
    const v = door.panel.geometry.getAttribute('position')
    let depth = 0
    for (let i = 0; i < v.count; i++) {
      if (source.getX(i) * side < .875 || Math.abs(source.getY(i)) > .16) continue
      depth = Math.max(depth, (source.getX(i) - v.getX(i)) * side)
      assert.ok(v.getX(i) * side > .76)
    }
    assert.ok(depth > .08)
    for (const dz of [-.091, .091]) {
      const from = door.outer.clone()
      from.z += dz
      const ray = new THREE.Raycaster(from, new THREE.Vector3(-side, 0, 0))
      assert.ok(ray.intersectObject(door.panel, false)[0]!.distance < .11)
    }
    press.reset()
    assert.equal(door.panel.geometry, skin)
  }
})

test('both strips of van trim stay in front of the steel after a broadside', () => {
  const a = van(), press = new Panels(), mesh = a.chassis
  assert.ok(mesh instanceof THREE.Mesh)
  const base = mesh.geometry.getAttribute('position'), index = mesh.geometry.index!
  for (const side of [-1, 1]) {
    a.wear.strike(side + 1, 22, side, 0)
    press.fold(a)
    const v = mesh.geometry.getAttribute('position')
    for (const x of [.9865, .988]) {
      let checked = 0
      for (let i = 0; i < index.count; i += 3) {
        const ids = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
        if (!ids.every(n => Math.abs(base.getX(n) - side * x) < 1e-5 && Math.abs(base.getZ(n)) < .77)) continue
        // A crumpled strip doesn't stay level. Aim at its displaced
        // triangles rather than the old height above the sill.
        const from = new THREE.Vector3()
        for (const n of ids) from.addScaledVector(new THREE.Vector3().fromBufferAttribute(v, n), 1 / 3)
        from.x += side
        const ray = new THREE.Raycaster(from, new THREE.Vector3(-side, 0, 0))
        assert.equal(ray.intersectObject(mesh, false)[0]?.faceIndex, i / 3)
        checked++
      }
      assert.ok(checked > 10)
    }
  }
  press.reset()
})

for (const make of [hatch, van]) {
  test(make.name + ' keeps the registration in front of its plate through a rear impact', () => {
    const a = make(), press = new Panels(), mesh = a.chassis
    assert.ok(mesh instanceof THREE.Mesh)
    const base = mesh.geometry.getAttribute('position'), index = mesh.geometry.index!
    const face = -(a.truck ? 1.92 : 1.74) - .052
    for (const offset of [0, -.17, .61]) {
      a.wear.reset()
      a.wear.strike(0, 22, offset, -1)
      press.fold(a)
      const v = mesh.geometry.getAttribute('position')
      let letters = 0
      for (let i = 0; i < index.count; i += 3) {
        const ids = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
        if (!ids.every(n => Math.abs(base.getZ(n) - face) < 1e-5 && Math.abs(base.getX(n)) < .21)) continue
        const centre = new THREE.Vector3()
        for (const n of ids) centre.add(new THREE.Vector3().fromBufferAttribute(v, n))
        centre.multiplyScalar(1 / 3).z -= .5
        const ray = new THREE.Raycaster(centre, new THREE.Vector3(0, 0, 1))
        assert.equal(ray.intersectObject(mesh, false)[0]?.faceIndex, i / 3, 'buried lettering')
        letters++
      }
      assert.ok(letters > 10)
    }
    press.reset()
  })

  test(make.name + ' folds the grille and scuffs just the struck end, then restores the shared finish', () => {
    const a = make(), press = new Panels(), mesh = a.chassis
    assert.ok(mesh instanceof THREE.Mesh)
    const clean = mesh.geometry, src = clean.getAttribute('position')
    assert.ok(src.count <= 12000)
    a.wear.strike(0, 22, 0, 1)
    press.fold(a)
    const v = mesh.geometry.getAttribute('position'), look = mesh.geometry.getAttribute('aLook')
    const front = a.truck ? 1.985 : 1.785
    let deepest = 0, edge = 0, scar = -1
    for (let i = 0; i < v.count; i++) {
      const x = Math.abs(src.getX(i))
      if (Math.abs(src.getZ(i) - front - .0345) < 1e-5) {
        if (x < .08) deepest = Math.max(deepest, src.getZ(i) - v.getZ(i))
        if (x > .35) edge = Math.max(edge, src.getZ(i) - v.getZ(i))
      }
      if (look.getW(i) !== PATTERN.enamel) continue
      if (src.getZ(i) < 0) assert.equal(look.getX(i), 200)
      if (look.getX(i) > 510) scar = i
    }
    assert.ok(edge > .1 && deepest > edge + .012)
    assert.ok(scar >= 0)
    const rough = look.getX(scar)
    press.straighten(a, .5)
    assert.ok(Math.abs(look.getX(scar) - (rough + 200) / 2) < 1)
    press.straighten(a, 0)
    assert.equal(look.getX(scar), rough)
    press.straighten(a, 1)
    assert.deepEqual(look.array, clean.getAttribute('aLook').array)
    press.reset()
    assert.equal(mesh.geometry, clean)
  })
}
