import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Batch } from '../src/gfx/batch.ts'
import { Kit } from '../src/gfx/kit.ts'
import { Displays } from '../src/life/displays.ts'
import type { Site } from '../src/world/context.ts'
import type { Suite } from '../src/world/shell.ts'
import { ITEMS, type ItemKey } from '../src/world/rooms/items.ts'

async function exhibit(key: ItemKey) {
  const def = ITEMS[key], goods = new Kit(false), heard: string[] = []
  const piece = goods.of(key, b => def.build(b, [1, 2]), [0, 0, 0])
  const parts = def.parts!.map((build, i) => goods.of(key + i, b => build(b, [1, 2]), [0, 0, 0]))
  const thing = { knocked: false }
  await goods.finish(new THREE.Scene())
  const scene = new Displays({ goods, sound: { play: (id: string) => heard.push(id) } } as unknown as Site,
    [{ goods: [{ piece, parts, put: { key }, thing }] }] as unknown as Suite[])
  const eye = new THREE.Vector3(.33, 1, 1.15)
  const visible = (id: number, pose = new THREE.Matrix4()) => goods.attachment(id, eye, Infinity, pose)
  function pose(i: number) {
    const frame = new THREE.Matrix4()
    assert.ok(visible(parts[i]!, frame))
    return frame
  }
  return { goods, piece, parts, thing, scene, heard, eye, visible, pose }
}

test('the mask hinge stays attached through a fall, hiding the room and starting over', async () => {
  const { goods, piece, parts, scene, thing, heard, eye, pose, visible } = await exhibit('mummy')
  const fixed = new THREE.Vector3(0, .854, .214), p = new THREE.Vector3(1, -.8, .4)
  scene.draw(0, eye, false)
  thing.knocked = true
  for (let i = 0; i < 45; i++) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(.036 * i, -.5, .2))
    goods.place(piece, p, q)
    scene.draw(1 / 30, eye, false)
    assert.ok(fixed.clone().applyMatrix4(pose(0)).distanceTo(fixed.clone().applyQuaternion(q).add(p)) < 1e-6)
  }
  assert.deepEqual(heard, ['meow'])
  goods.hide(piece, true)
  scene.draw(1 / 60, eye, false)
  for (const id of parts) assert.ok(!visible(id))
  goods.hide(piece, false)
  goods.home(piece)
  thing.knocked = false
  scene.reset()
  scene.draw(1 / 60, eye, true)
  for (const i of [0, 1]) assert.ok(pose(i).equals(new THREE.Matrix4()))
  thing.knocked = true
  scene.draw(0, eye, true)
  scene.draw(.4, eye, true)
  assert.ok(pose(0).elements[6]! < -.9)
  assert.deepEqual(heard, ['meow', 'meow'])
})

test('the tailor forms drop in order, clink once each and spring back up', async () => {
  const { scene, thing, heard, eye, pose } = await exhibit('mannequins')
  thing.knocked = true
  scene.draw(0, eye, true)
  for (let i = 0; i < 3; i++) {
    scene.draw(i ? .16 : .18, eye, true)
    for (let j = 0; j < 3; j++) assert.equal(pose(j).elements[13]! < -.4, j <= i)
    assert.ok(pose(1).equals(pose(3)))
  }
  scene.draw(1.4, eye, true)
  assert.deepEqual(heard, ['clink', 'twang', 'clink'])
  for (const i of [0, 1, 2]) assert.ok(pose(i).equals(new THREE.Matrix4()))
})

test('the lobster stays inside the tank while snapping and holds still in Calm', async () => {
  const { scene, thing, heard, eye, pose } = await exhibit('lobster')
  const meshes = ITEMS.lobster.parts!.map(build => {
    const b = new Batch()
    build(b, [1, 2])
    return b.bake()
  })
  const v = new THREE.Vector3(), limits = new THREE.Box3()
  for (let i = 0; i < 194; i++) {
    if (i === 53) thing.knocked = true
    scene.draw(1 / 30, eye, false)
    meshes.forEach((mesh, j) => {
      const p = mesh.getAttribute('position'), m = pose(j)
      for (let k = 0; k < p.count; k++) limits.expandByPoint(v.fromBufferAttribute(p, k).applyMatrix4(m))
    })
  }
  const tank = new THREE.Box3(new THREE.Vector3(-.56, .001, -.32), new THREE.Vector3(.56, .527, .325))
  assert.ok(tank.containsBox(limits), JSON.stringify(limits))
  assert.deepEqual(heard, ['snap'])
  scene.draw(.1, eye, true)
  const frozen = meshes.map((_, i) => pose(i))
  scene.draw(.8, eye, true)
  frozen.forEach((m, i) => assert.ok(m.equals(pose(i))))
})
