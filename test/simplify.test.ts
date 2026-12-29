import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { levels } from '../src/gfx/pool.ts'
import { hurry, surface, variant } from '../src/gfx/surface.ts'
import { simplifier, simplify } from '../src/gfx/simplify.ts'
import { canopy, leaflet } from '../src/world/canopy.ts'
import { poplar } from '../src/world/poplar.ts'

const tris = (g: THREE.BufferGeometry): number => (g.index?.count ?? 0) / 3
const size = (g: THREE.BufferGeometry): THREE.Vector3 => {
  g.computeBoundingBox()
  return g.boundingBox?.getSize(new THREE.Vector3()) ?? new THREE.Vector3()
}

test('a round thing keeps its size and loses most of its corners', () => {
  const ball = new THREE.SphereGeometry(0.5, 32, 24), small = simplify(ball, 0.12)
  assert.ok(tris(small) < tris(ball) / 2, `${tris(ball)} became ${tris(small)}`)
  assert.ok(size(small).distanceTo(size(ball)) < 0.06)
})

test('one after the other gives the same as one at a time', () => {
  const g = mergeGeometries([new THREE.SphereGeometry(0.5, 32, 24), new THREE.BoxGeometry(1, 0.2, 2)]), simpler = simplifier(g), numbers = (x: THREE.BufferGeometry): unknown => [x.index?.array, x.getAttribute('position').array, x.getAttribute('normal').array]
  for (const cell of [0.05, 0.36, 0.12]) assert.deepEqual(numbers(simpler(cell)), numbers(simplify(g, cell)))
})

test('a box stays the box it was', () => {
  const box = new THREE.BoxGeometry(2, 1, 3)
  assert.equal(tris(simplify(box, 0.12)), 12)
  assert.ok(size(simplify(box, 0.12)).equals(size(box)))
})

test('a window stays in front of what it is stuck to', () => {
  const car = mergeGeometries([new THREE.BoxGeometry(2, 1, 1), new THREE.BoxGeometry(0.8, 0.5, 0.06).translate(0, 0, 0.5)]), small = simplify(car, 0.1)
  assert.ok((small.getAttribute('position').array as Float32Array).some((z, i) => i % 3 === 2 && z > 0.52))
})

test('what is smaller than a pixel goes altogether', () => {
  assert.equal(tris(simplify(new THREE.SphereGeometry(0.02, 8, 6), 0.12)), 0)
})

test('parts that move separately are not sewn together', () => {
  const [a, b] = [0, 1].map((bone) => new THREE.BoxGeometry(0.4, 0.4, 0.4).translate(bone * 0.01, 0, 0).setAttribute('bone', new THREE.BufferAttribute(new Float32Array(24).fill(bone), 1)))
  const both = mergeGeometries([a, b] as THREE.BufferGeometry[])
  assert.equal(tris(simplify(both, 0.15, 'bone')), 24)
})

test('a cloud keeps its string however far away it is', () => {
  const cloud = mergeGeometries([new THREE.SphereGeometry(2, 24, 16), new THREE.CylinderGeometry(0.02, 0.02, 20, 6).translate(0, 11, 0)])
  for (const g of levels(cloud)) assert.ok(size(g ?? new THREE.BufferGeometry()).y > 20)
  assert.deepEqual(levels(new THREE.SphereGeometry(0.02, 8, 6)).map((g) => g !== null), [true, false, false, false])
})

test('copied materials keep the lighting path selected before the town loaded', () => {
  hurry(true)
  try {
    const m = variant()
    assert.equal(m.defines?.BRISK, '')
    assert.notEqual(m.defines, surface().defines)
  } finally { hurry(false) }
})

test('every leaf is visible from the street and the sky with one set of faces', () => {
  const round = canopy(0x73994a, 1, 2), tall = poplar(1, 0xf6f9fc).crown(0x97aa49)
  assert.equal(tris(leaflet()), 3)
  assert.ok(!Array.isArray(round.material))
  assert.equal(round.material.side, THREE.DoubleSide)
  assert.equal(round.material, tall.material)
  for (const crown of [round, tall]) {
    assert.ok(crown.castShadow && crown.receiveShadow)
    const core = crown.children[0]
    assert.ok(core instanceof THREE.Mesh && core.castShadow && core.material.side === THREE.FrontSide)
    for (const view of levels(crown.geometry)) {
      const indices = view!.index!.array
      const faces = new Set<string>()
      for (let i = 0; i < indices.length; i += 3) faces.add(indices.slice(i, i + 3).sort().join())
      assert.equal(faces.size, indices.length / 3)
    }
  }
})

test('the four shapes of tree keep their outline when seen from across town', () => {
  const heights = []
  for (let kind = 0; kind < 4; kind++) {
    const tree = canopy(0x73994a, 1, kind).geometry
    assert.equal(tree, canopy(0x73994a, 1, kind).geometry)
    const views = levels(tree)
    heights.push(size(tree).y)
    let before = tris(tree)
    for (const g of views.slice(1)) {
      assert.ok(g && tris(g) < before * 0.7)
      before = tris(g)
      for (const side of ['min', 'max'] as const) {
        g.computeBoundingBox()
        assert.ok(tree.boundingBox![side].distanceTo(g.boundingBox![side]) < 0.14)
      }
    }
  }
  assert.ok(Math.max(...heights) - Math.min(...heights) > 0.25)
})
