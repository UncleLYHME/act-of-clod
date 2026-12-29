import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Batch } from '../src/gfx/batch.ts'
import { Distance } from '../src/gfx/distance.ts'
import { LAYER } from '../src/gfx/layers.ts'
import { Pool } from '../src/gfx/pool.ts'
import { Roll } from '../src/gfx/roll.ts'

test('a hidden, damaged part returns to its place only after both repairs and cleaning', async () => {
  const scene = new THREE.Scene(), pool = new Pool(scene), distance = new Distance()
  const part = new Batch().box(1, .4, 1, 0, 0, 0, 0x225599).mesh()
  const { geometry, material } = part
  scene.add(part)
  for (let i = 0; i < 11; i++) scene.add(part.clone())
  distance.add(part)
  await pool.collect(new Set())
  const roll = scene.children.find(o => o instanceof Roll)
  assert.ok(roll)
  const eye = new THREE.Vector3()
  function check(layer: number, batched: boolean): void {
    distance.update(eye, true)
    scene.updateMatrixWorld()
    ;(pool as unknown as { sync(eye: THREE.Vector3): void }).sync(eye)
    assert.equal(part.layers.mask, layer)
    assert.equal(pool.separate.has(part), !(layer & (1 << LAYER.pooled)))
    assert.equal(roll!.getVisibleAt(0), batched)
    assert.equal(roll!.instanceCount, 12)
    if (batched) assert.ok(roll!.within(0, part.position, .01))
  }
  const shown = 1 << LAYER.shown, away = 1 << LAYER.away, pooled = 1 << LAYER.pooled
  check(pooled, true)
  eye.z = 900
  part.geometry = geometry.clone()
  check(away, false)
  part.material = new THREE.MeshStandardMaterial()
  part.geometry = geometry
  eye.z = 0
  check(shown, false)
  part.material = material
  part.position.x = 11
  part.visible = false
  check(pooled, false)
  part.visible = true
  check(pooled, true)
  part.geometry = geometry.clone()
  check(shown, false)
  eye.z = 900
  part.geometry = geometry
  check(away | pooled, false)
  eye.z = 0
  check(pooled, true)
})
