import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Batch } from '../src/gfx/batch.ts'
import { bounds } from '../src/gfx/bounds.ts'
import { Roll } from '../src/gfx/roll.ts'
import { scenery } from '../src/gfx/scenery.ts'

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

test('fixed scenery keeps the original triangles in draw order and culls only whole sections', () => {
  const source = () => {
    const b = new Batch()
    for (const z of [-20, 20, -35, -60]) {
      b.at(0, 0, z, Math.PI / 4, () => {
        b.ball(1.1, 0, 1, 0, 0x90b3dd)
        b.put(new THREE.BoxGeometry(.7, 1.1, .33).toNonIndexed(), 0x7799bb, [.32, .2, 0, 0], 2, 0, 0)
      })
    }
    return b
  }
  const flat = source().bake(), tiles = scenery(source())
  assert.equal(tiles.instanceCount, 4)
  for (const [name, a] of Object.entries(flat.attributes)) assert.deepEqual(tiles.geometry.getAttribute(name).array, a.array)
  assert.deepEqual([...tiles.geometry.index!.array], [...flat.index!.array])
  const lens = new THREE.PerspectiveCamera(60, 1, .1, 100)
  const ranges = tiles as unknown as { _multiDrawCount: number; _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array }
  const draw = () => {
    lens.updateMatrixWorld()
    tiles.onBeforeRender(null, null, lens)
    const width = tiles.geometry.index!.array.BYTES_PER_ELEMENT
    return Array.from({ length: ranges._multiDrawCount }, (_, i) => [ranges._multiDrawStarts[i]! / width, ranges._multiDrawCounts[i]])
  }
  const length = flat.index!.count / 4
  assert.deepEqual(draw(), [[0, length], [2 * length, 2 * length]])
  lens.rotation.y = Math.PI
  assert.deepEqual(draw(), [[length, length]])
})

test('a shopfront draws together until a panel bends, moves out of sight or changes colour', () => {
  const mesh = new Roll(5, 20, 30, new THREE.MeshBasicMaterial()), lens = new THREE.PerspectiveCamera(60, 1, .1, 100)
  const wall = new THREE.Matrix4().makeTranslation(0, 0, -10)
  for (let i = 0; i < 5; i++) {
    const id = mesh.addInstance(mesh.addGeometry(bounds(new THREE.PlaneGeometry().translate(i - 2, 0, 0))))
    mesh.setMatrixAt(id, wall)
  }
  mesh.join(0, 5)
  const ranges = mesh as unknown as { _multiDrawCount: number; _multiDrawCounts: Int32Array; _indirectTexture: THREE.DataTexture }
  const draw = () => {
    mesh.onBeforeRender(null, null, lens)
    return Array.from({ length: ranges._multiDrawCount }, (_, i) => [ranges._indirectTexture.image.data![i], ranges._multiDrawCounts[i]])
  }
  const split = [[0, 12], [2, 6], [3, 12]]
  assert.deepEqual(draw(), [[0, 30]])
  mesh.setMatrixAt(2, new THREE.Matrix4().makeTranslation(0, 0, -10.03))
  assert.deepEqual(draw(), split)
  mesh.setMatrixAt(2, new THREE.Matrix4().makeTranslation(0, 0, 10))
  assert.deepEqual(draw(), [[0, 12], [3, 12]])
  mesh.setColorAt(2, new THREE.Vector4(1, 1, 1, .6))
  mesh.setMatrixAt(2, wall)
  assert.deepEqual(draw(), split)
  mesh.setColorAt(2, new THREE.Vector4(1, 1, 1, 1))
  assert.deepEqual(draw(), [[0, 30]])
  mesh.deleteInstance(2)
  mesh.setMatrixAt(3, wall)
  assert.deepEqual(draw(), [[0, 12], [3, 12]])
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
