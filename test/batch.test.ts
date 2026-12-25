import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Batch } from '../src/gfx/batch.ts'
import { bounds } from '../src/gfx/bounds.ts'
import { Roll } from '../src/gfx/roll.ts'

const shapeOf = (b: Batch): THREE.BufferGeometry => (b as unknown as { parts: { geo: THREE.BufferGeometry }[] }).parts[0]?.geo ?? assert.fail()
const numbers = (g: THREE.BufferGeometry): unknown => [g.getAttribute('position').array, g.getAttribute('normal').array, g.index?.array]

test('a stretched cube is the box three would have made', () => {
  for (const [w, h, d] of [[1, 1, 1], [0.1, 2.35, 0.07], [13.7, 0.018, 4.2]] as const) assert.deepEqual(numbers(shapeOf(new Batch().box(w, h, d, 0, 0, 0, 0, undefined, 0))), numbers(new THREE.BoxGeometry(w, h, d)))
})

test('the same shape is only made once', () => {
  const pipe = (z: number): THREE.BufferGeometry => shapeOf(new Batch().pipe([[0, 0, 0], [0, 1, 0.2], [0, 2, z]], 0.1, 0xffffff)), ball = (r: number): THREE.BufferGeometry => shapeOf(new Batch().ball(r, 0, 0, 0, 0xffffff))
  assert.equal(pipe(0), pipe(0))
  assert.notEqual(pipe(0), pipe(0.5))
  assert.equal(ball(0.3), ball(0.3))
  assert.equal(ball(0.3), ball(0.300001), 'nearly the same will do')
  assert.notEqual(ball(0.3), ball(0.31))
})

/** `Roll` puts shapes away by itself, in fields that three keeps to itself. */
test('a shape is put away where three would have put it', () => {
  const list = [new Batch().box(1, 2, 3, 0, 1, 0, 0xcc8844), new Batch().ball(0.4, 1, 0, 0, 0x88aacc).pipe([[0, 0, 0], [0, 1, 0]], 0.1, 0x222222), new Batch().box(2, 2, 2, 5, 0, 0, 0xffffff)].map((b) => bounds(b.bake()))
  const corners = list.reduce((n, g) => n + g.getAttribute('position').count, 0), index = list.reduce((n, g) => n + (g.index?.count ?? 0), 0), material = new THREE.MeshBasicMaterial()
  const [ours, theirs] = [new Roll(3, corners, index, material), new THREE.BatchedMesh(3, corners, index, material)].map((mesh) => {
    for (const g of list) mesh.addGeometry(g)
    const { _geometryInfo: info, _nextVertexStart: next, _nextIndexStart: last } = mesh as unknown as Record<string, unknown>
    return { info, next, last, index: mesh.geometry.index?.array, corners: Object.entries(mesh.geometry.attributes).map(([name, a]) => [name, a.array, (a as THREE.BufferAttribute).version > 0]) }
  })
  assert.deepEqual(ours, theirs)
})

test('corners that share one list are left to three', () => {
  const mixed = new THREE.InterleavedBuffer(new Float32Array([0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1]), 6), g = new THREE.BufferGeometry().setAttribute('position', new THREE.InterleavedBufferAttribute(mixed, 3, 0)).setAttribute('normal', new THREE.InterleavedBufferAttribute(mixed, 3, 3)).setIndex([0, 1, 2])
  // the first one decides what the lists are like
  const plain = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)).setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)).setIndex([0, 1, 2])
  const [ours, theirs] = [new Roll(2, 6, 6, new THREE.MeshBasicMaterial()), new THREE.BatchedMesh(2, 6, 6, new THREE.MeshBasicMaterial())].map((mesh) => {
    for (const x of [plain, g]) mesh.addGeometry(x)
    return [mesh.geometry.getAttribute('position').array, mesh.geometry.getAttribute('normal').array, mesh.geometry.index?.array]
  })
  assert.deepEqual(ours, theirs)
})
