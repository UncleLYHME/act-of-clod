import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { Batch } from '../src/gfx/batch.ts'
import { Kit } from '../src/gfx/kit.ts'
import { Pool } from '../src/gfx/pool.ts'
import { Roll } from '../src/gfx/roll.ts'
import { TIERS } from '../src/gfx/tier.ts'
import { roadWheel } from '../src/world/cars/wheel.ts'

/** Run the normal scene hooks after updating the matrices, without WebGL. */
function stage() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1.6, .05, 1500)
  const matrices = () => {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    scene.onBeforeRender(null!, scene, camera, null!, null!, null!)
    const result: number[][] = [], matrix = new THREE.Matrix4()
    for (const child of scene.children) if (child instanceof THREE.InstancedMesh) {
      assert.equal(child.visible, child.count > 0)
      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, matrix)
        result.push(new THREE.Vector3().setFromMatrixPosition(matrix).toArray())
      }
    }
    return result
  }
  return { scene, camera, matrices }
}

const box = (b: Batch) => b.box(4, 6, 4, 0, 0, 0, 0xffaa66)

test('a repeated outline follows its placement, tint, visibility and the actual camera between steps', async () => {
  const { scene, camera, matrices } = stage(), kit = new Kit(false)
  const view = { draft: box, from: 64 }
  const front = kit.of('trees', box, [0, 0, -120], 0, view, 'street')
  const second = kit.of('trees', box, [5, 0, -110], 0, view, 'street')
  kit.of('trees', box, [2, 0, 160], 0, view, 'street')
  await kit.finish(scene)
  // In the game the pool installs a second hook after the kit.
  const pool = new Pool(scene)
  await pool.collect(new Set())
  const roll = scene.children.find(o => o instanceof Roll)!
  kit.care = TIERS.low
  kit.view(camera.position)
  assert.deepEqual(matrices(), [[0, 0, -120], [5, 0, -110]])
  assert.ok(!roll.getVisibleAt(front) && !roll.getVisibleAt(second))
  const { sun } = roll as unknown as { sun: { at: Int32Array } }
  const trees = scene.children.find(o => o instanceof THREE.InstancedMesh)!
  assert.ok(sun.at[front]! >= 0 && sun.at[second]! >= 0 && !trees.castShadow, 'keep just the original shadows')
  const version = trees.instanceMatrix.version
  trees.computeBoundingBox()
  trees.computeBoundingSphere()
  matrices()
  assert.equal(trees.instanceMatrix.version, version, 'no upload for a still view')
  camera.rotation.y = Math.PI
  assert.deepEqual(matrices(), [[2, 0, 160]], 'a paused camera turn')
  assert.equal(trees.boundingBox, null, 'the old bounds went with the old list')
  assert.equal(trees.boundingSphere, null)
  camera.rotation.y = 0
  kit.hide(front, true)
  assert.deepEqual(matrices(), [[5, 0, -110]], 'repack into the vacated slot')
  assert.equal(sun.at[front], -1)
  kit.show(second, false)
  assert.deepEqual(matrices(), [])
  kit.show(second, true)
  kit.place(second, new THREE.Vector3(6, 0, -111), new THREE.Quaternion())
  assert.deepEqual(matrices(), [[6, 0, -111]])
  kit.place(second, new THREE.Vector3(7, 0, -111), new THREE.Quaternion())
  assert.deepEqual(matrices(), [[7, 0, -111]], 'moving within the same slot')
  kit.place(second, new THREE.Vector3(1, 0, -3), new THREE.Quaternion())
  assert.deepEqual(matrices(), [])
  assert.ok(roll.getVisibleAt(second))
  kit.home(second)
  kit.hide(front, false)
  kit.tint(front, 1, .5, .2)
  assert.deepEqual(matrices(), [[5, 0, -110]], 'a tinted copy gets its own drawing')
  assert.ok(roll.getVisibleAt(front))
  kit.tint(front, 1, 1, 1)
  kit.care = TIERS.high
  kit.view(camera.position)
  assert.deepEqual(matrices(), [])
  assert.ok(roll.getVisibleAt(front) && roll.getVisibleAt(second))
  kit.care = TIERS.low
  kit.view(camera.position)
  assert.deepEqual(matrices(), [[0, 0, -120], [5, 0, -110]])
  camera.position.z = 900
  kit.view(camera.position)
  assert.deepEqual(matrices(), [], 'no copy beyond the tree visibility limit')
  assert.ok(!roll.getVisibleAt(front) && !roll.getVisibleAt(second))
})

test('the skyline opens up where a floor breaks and closes again on repair', async () => {
  const { scene, camera, matrices } = stage(), kit = new Kit(true)
  kit.group = { key: 'north', color: 0xa45d35, out: [0, 1], ends: [], top: true, middle: false }
  const wall = kit.one(new Batch().box(6, 4, .3, 0, 0, 0, 0xba7432))
  const sill = kit.one(new Batch().box(5, .2, .6, 0, 1.4, 0, 0xabc377))
  await kit.finish(scene)
  const roll = scene.children.find(o => o instanceof Roll)!
  camera.position.z = 342
  kit.care = { sharp: TIERS.low.nosy, fussy: false }
  kit.view(camera.position)
  assert.equal(matrices().length, 0, 'keep the packed floor on this side of 344 metres')
  camera.position.z = 346
  kit.view(camera.position)
  assert.equal(matrices().length, 1)
  assert.ok(!roll.getVisibleAt(wall) && !roll.getVisibleAt(sill))
  camera.position.z = 342
  kit.view(camera.position)
  assert.equal(matrices().length, 1, 'do not flicker when crossing back')
  kit.show(wall, false)
  assert.equal(matrices().length, 0)
  assert.ok(!roll.getVisibleAt(wall) && roll.getVisibleAt(sill))
  kit.home(wall)
  assert.equal(matrices().length, 1)
  camera.position.z = 10
  kit.view(camera.position)
  assert.equal(matrices().length, 0)
  assert.ok(Array.from({ length: roll.instanceCount }, (_, i) => roll.getVisibleAt(i)).some(Boolean))
})

test('one distant wheel changes state without leaving a duplicate at its old position', async () => {
  const { scene, camera, matrices } = stage(), pool = new Pool(scene)
  const wheels = Array.from({ length: 16 }, (_, i) => {
    const wheel = roadWheel(.32)
    wheel.position.set(i, 0, -180)
    scene.add(wheel)
    return wheel
  })
  pool.care = TIERS.low
  await pool.collect(new Set())
  const roll = scene.children.find(o => o instanceof Roll)!
  const wheel = wheels[0]!, original = wheel.geometry
  assert.equal(matrices().length, 16)
  assert.ok(!roll.getVisibleAt(0))
  wheel.geometry = original.clone()
  assert.equal(matrices().length, 15, 'dented wheel leaves the shared set')
  assert.ok(!roll.getVisibleAt(0))
  wheel.geometry = original
  wheel.position.set(2, 2, -161)
  assert.deepEqual(matrices()[0], [2, 2, -161])
  wheel.visible = false
  assert.equal(matrices().length, 15)
  wheel.visible = true
  camera.position.z = -120
  assert.equal(matrices().length, 0)
  assert.ok(roll.getVisibleAt(0), 'individual wheel visible near the camera')
})
