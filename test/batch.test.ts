import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Batch } from '../src/gfx/batch.ts'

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
