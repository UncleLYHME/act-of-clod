import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { Batch } from '../src/gfx/batch.ts'
import { Distance } from '../src/gfx/distance.ts'
import { LAYER } from '../src/gfx/layers.ts'
import { Pool } from '../src/gfx/pool.ts'
import { Roll } from '../src/gfx/roll.ts'
import { TIERS } from '../src/gfx/tier.ts'
import { Headlamp } from '../src/world/cars/lenses.ts'
import { roadWheel } from '../src/world/cars/wheel.ts'
import { runningGear } from '../src/world/rail/running-gear.ts'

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

test('a distant prop loses its small fittings, keeping their true position and scale for a closer look', async () => {
  const scene = new THREE.Scene(), pool = new Pool(scene), group = new THREE.Group()
  const dial = new Batch().box(.56, .56, .56, 0, 0, 12, 0xad3210).mesh()
  const parent = new Batch().box(4, 2, 2, 0, 0, 12, 0xb87732).mesh()
  group.add(parent, dial)
  for (let i = 0; i < 10; i++) group.add(parent.clone())
  scene.add(group)
  await pool.collect(new Set([group]))
  const roll = scene.children.find(o => o instanceof Roll)!
  const eye = new THREE.Vector3()
  const visible = () => {
    scene.updateMatrixWorld()
    ;(pool as unknown as { sync(eye: THREE.Vector3): void }).sync(eye)
    assert.ok(roll.getVisibleAt(0), 'large object lost with a small attachment')
    return roll.getVisibleAt(1)
  }
  pool.care = TIERS.low
  group.position.z = 62
  assert.equal(visible(), false, 'the mesh origin is closer than the dial itself')
  assert.ok(roll.within(1, new THREE.Vector3(0, 0, 74), .1))
  pool.care = TIERS.high
  assert.ok(visible(), 'quality switch with the camera at rest')
  pool.care = TIERS.low
  assert.equal(visible(), false)
  group.position.z = 64
  dial.scale.setScalar(2)
  assert.ok(visible(), 'use the current world scale')
  dial.scale.setScalar(1)
  group.position.z = 10
  assert.ok(visible(), 'back within reach')
})

test('tyres and lit headlamps use their own distant drawings as long as their car is visible', async () => {
  const scene = new THREE.Scene(), pool = new Pool(scene), car = new THREE.Group()
  const lamp = new Headlamp(-1, false, false)
  lamp.light(true)
  car.add(lamp.frame)
  for (let n = 0; n < 12; n++) car.add(roadWheel(.34))
  car.position.z = 80
  scene.add(car)
  pool.care = TIERS.low
  await pool.collect(new Set())
  const roll = scene.children.find(o => o instanceof Roll)!
  const sync = () => {
    scene.updateMatrixWorld()
    ;(pool as unknown as { sync(eye: THREE.Vector3): void }).sync(new THREE.Vector3())
    return Array.from({ length: roll.instanceCount }, (_, i) => roll.getVisibleAt(i)).filter(Boolean).length
  }
  assert.equal(sync(), 14, 'twelve tyres, the housing and the lit glass')
  car.visible = false
  assert.equal(sync(), 0, 'the whole vehicle still hides together')
})

test('a distant locomotive keeps all eight wheels, including the small leading pair', async () => {
  const scene = new THREE.Scene(), pool = new Pool(scene), engine = new THREE.Group()
  const run = runningGear(engine, true)
  engine.position.z = 80
  scene.add(engine)
  pool.care = TIERS.low
  await pool.collect(new Set())
  const roll = scene.children.find(o => o instanceof Roll)!
  const count = () => {
    scene.updateMatrixWorld()
    ;(pool as unknown as { sync(eye: THREE.Vector3): void }).sync(new THREE.Vector3())
    return engine.children.filter((part, id) => part.rotation.x > Math.PI / 2 && roll.getVisibleAt(id)).length
  }
  run(1.1)
  assert.equal(count(), 8)
  engine.visible = false
  assert.equal(count(), 0)
})
