import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { PATTERN } from '../src/gfx/surface.ts'
import { dent, Panels } from '../src/world/cars/panels.ts'
import { carSpec, vanSpec } from '../src/world/vehicles.ts'
import { stuntCar } from '../src/world/stunts.ts'

const hatch = () => carSpec([0, 0, 0], 0, 0x7a5f8f).axles!
const van = () => vanSpec([0, 0, 0], 0, { name: 'Van', color: 0x4f8f9f, band: 0xe7ddbf, value: 0 }).axles!

test('the stripes and vent slats stay on top of the bent bonnet', () => {
  for (const a of [stuntCar().axles!, carSpec([0, 0, 0], 0, 0xd9583f).axles!]) {
    const panels = new Panels(), lid = a.lid!
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0))
    const finish = lid.geometry.getAttribute('aLook')
    const index = lid.geometry.index!
    for (const speed of [6, 10, 17, 23]) {
      a.wear.reset()
      a.wear.strike(0, speed, speed === 17 ? -.65 : 0, 1)
      panels.fold(a)
      const p = lid.geometry.getAttribute('position')
      let count = 0
      for (let j = 0; j < index.count; j += 3) {
        const id = index.getX(j)
        if (finish.getW(id) || finish.getX(id) === 500) continue
        const centre = ray.ray.origin.set(0, 0, 0)
        for (let i = 0; i < 3; i++) centre.addScaledVector(new THREE.Vector3().fromBufferAttribute(p, index.getX(j + i)), 1 / 3)
        centre.y += .1
        assert.equal(ray.intersectObject(lid, false)[0]?.faceIndex, j / 3)
        count++
      }
      assert.ok(count >= 24)
      panels.reset()
    }
  }
})

test('a second scrape cannot undo the hinge crease or push through the rally badge', () => {
  const a = stuntCar().axles!, panels = new Panels(), v = new THREE.Vector3()
  for (const side of [-1, 1]) {
    a.wear.reset()
    a.wear.strike(0, 23, side, 1)
    const before = dent(v, a.wear, false, .888 * side, -.01, .64)
    const depth = .888 - side * v.x
    assert.ok(before > 0 && depth > .04)
    a.wear.strike(1, 6, side, 0)
    dent(v, a.wear, false, .888 * side, -.01, .64)
    assert.ok(.888 - side * v.x >= depth)
    panels.fold(a)
    const door = a.doors.find(d => d.side === side)!, p = door.panel.geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < -.14 || p.getY(i) > .12 || p.getZ(i) < .05 || p.getZ(i) > .61) continue
      assert.ok(p.getX(i) * side < .892)
    }
    panels.reset()
  }
})

test('a head-on hit lifts the bonnet above the folded wings without moving the rear hinge', () => {
  const a = hatch(), panels = new Panels(), lid = a.lid!, factory = lid.geometry
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0))
  const src = factory.getAttribute('position'), finish = factory.getAttribute('aLook')
  const twin = hatch()
  a.wear.strike(0, 23, 0, 1)
  panels.fold(a)
  assert.equal(twin.lid!.geometry, factory)
  assert.notEqual(lid.geometry, factory)
  for (const progress of [0, .5, 1]) {
    panels.straighten(a, progress)
    const p = lid.geometry.getAttribute('position')
    let tallest = 0, checked = 0
    for (let i = 0; i < p.count; i++) {
      if (finish.getW(i) !== PATTERN.enamel) continue
      const delta = p.getY(i) - src.getY(i)
      if (src.getZ(i) < 1) assert.ok(Math.abs(delta) < .005)
      tallest = Math.max(tallest, delta)
      if (i % 6 && src.getZ(i) < 1.7) continue
      ray.ray.origin.set(p.getX(i), 1, p.getZ(i))
      const deck = ray.intersectObject(a.chassis, false)[0]
      assert.ok(deck && deck.point.y < p.getY(i) - .001, 'metal poked through the bonnet at ' + i)
      checked++
    }
    assert.ok(checked > 30 && tallest >= .24 * (1 - progress))
    if (progress === 1) assert.deepEqual(p.array, src.array)
  }
  panels.reset()
  assert.equal(lid.geometry, factory)
})

test('a clipped wing wrinkles the door at that hinge and leaves both handles alone', () => {
  for (const make of [hatch, van]) {
    const a = make(), panels = new Panels()
    const skins = a.doors.map(door => door.panel.geometry)
    a.wear.strike(0, 23, -1, 1)
    panels.fold(a)
    for (const [index, door] of a.doors.entries()) {
      const v = door.panel.geometry.getAttribute('position'), p = skins[index]!.getAttribute('position')
      let depth = 0
      for (let i = 0; i < p.count; i++) {
        const movement = Math.abs(v.getX(i) - p.getX(i))
        if (p.getZ(i) < door.outer.z + .12) assert.ok(movement < .001)
        depth = Math.max(depth, movement)
      }
      assert.ok(door.seat === 0 ? depth > .04 : depth < .001)
    }
    panels.reset()
    a.doors.forEach((door, i) => assert.equal(door.panel.geometry, skins[i]))
  }
})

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
    const a = make(), press = new Panels(), mesh = a.truck ? a.chassis : a.covers.find(c => c.kind === 'boot')!.leaf
    assert.ok(mesh instanceof THREE.Mesh)
    const base = mesh.geometry.getAttribute('position'), index = mesh.geometry.index!
    const face = -(a.truck ? 1.92 : 1.747) - .052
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
    assert.ok(mesh.geometry.getAttribute('position').count <= 12000)
    const grille = a.truck ? a.covers[0]!.leaf : mesh
    const clean = mesh.geometry, src = clean.getAttribute('position')
    const grilleSrc = grille.geometry.getAttribute('position')
    a.wear.strike(0, 22, 0, 1)
    press.fold(a)
    const v = grille.geometry.getAttribute('position'), look = mesh.geometry.getAttribute('aLook')
    const front = a.truck ? 2.101 : 1.785
    let deepest = 0, edge = 0, scar = -1
    for (let i = 0; i < v.count; i++) {
      const x = Math.abs(grilleSrc.getX(i))
      if (Math.abs(grilleSrc.getZ(i) - front - .0345) < 1e-5) {
        if (x < .08) deepest = Math.max(deepest, grilleSrc.getZ(i) - v.getZ(i))
        if (x > .35) edge = Math.max(edge, grilleSrc.getZ(i) - v.getZ(i))
      }
    }
    for (let i = 0; i < src.count; i++) {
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
