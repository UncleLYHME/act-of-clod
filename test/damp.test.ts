import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Damp } from '../src/actor/damp.ts'
import { LOOK, looks, tints } from '../src/gfx/surface.ts'
import { Particles } from '../src/gfx/particles.ts'

function shirt() {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, .01, 0, .5, .45, 0, 0, .8, 0, 0, .03, 0, 0, 0, 0,
  ], 3))
  const colours = tints(new Float32Array(15).fill(.86))
  const finish = looks(new Float32Array([...LOOK.matte, ...LOOK.matte, ...LOOK.matte, ...LOOK.metal, ...LOOK.matte]))
  g.setAttribute('color', colours).setAttribute('aLook', finish)
  const dry = [colours.array.slice(), finish.array.slice()]
  const mesh = new THREE.Mesh(g), root = new THREE.Group()
  root.add(mesh)
  root.position.set(12, .4, -3)
  const damp = new Damp()
  // The last corner belongs to the bare arm.
  damp.add(mesh, 'sleeve', .8)
  return { root, damp, colours, finish, dry, particles: new Particles(new THREE.Scene()) }
}

test('wetness stays on the fabric it hit as the sleeve moves and the water drains', () => {
  const { root, damp, colours, finish, particles, dry } = shirt()
  damp.step(.01, .68, 0, 0, null, particles)
  assert.equal(damp.level, 1)
  assert.ok(colours.getX(0) < .42 && finish.getX(0) < 600)
  for (let k = 1; k < 5; ++k) assert.equal(colours.getX(k), colours.getX(4))
  assert.equal(finish.getX(3), 340)
  root.position.y += 4
  const wet = colours.getX(0)
  damp.step(.12, .68, 0, 0, new THREE.Vector3(12, 5.2, -3), particles)
  assert.ok(colours.getX(0) > wet && colours.getX(0) < .47)
  assert.ok(colours.getX(2) < .46)
  assert.equal(colours.getX(1), colours.getX(4))
  for (let i = 0; i < 60 * 30; i++) damp.step(1 / 60, 0, 0, 0, null, particles)
  assert.equal(damp.level, 0)
  assert.deepEqual([colours.array, finish.array], dry)
})

test('rain accumulates over seconds, jets soak quickly, and retries return the exact packed finish', () => {
  for (const hz of [30, 60, 120]) {
    const { damp, colours, finish, particles, dry } = shirt()
    for (let i = 0; i < hz; i++) damp.step(1 / hz, 0, 0, 1, null, particles)
    assert.ok(damp.level > .19 && damp.level < .23)
    for (let i = 0; i < hz / 5; i++) damp.step(1 / hz, 0, 1, 0, null, particles)
    assert.ok(damp.level > .97 && colours.getX(1) < .42)
    assert.equal(colours.getX(3), colours.getX(4))
    damp.clear()
    assert.deepEqual([colours.array, finish.array], dry)
  }
})

test('drops in a crowded burst stay finite at the top of their arc and retire', () => {
  const scene = new THREE.Scene(), cloud = new Particles(scene)
  cloud.burst('drop', { x: 1, y: 3, z: 1 }, {
    n: 370, size: .02, speed: 0, color: 0x71d2ff, life: .5, push: { x: 0, y: 1.4, z: 0 },
  })
  cloud.update(.1)
  const pool = scene.children.find(m => m.visible) as THREE.InstancedMesh
  assert.ok(pool.count > 0 && pool.count <= pool.instanceMatrix.count)
  assert.ok(pool.instanceMatrix.array.every(Number.isFinite))
  cloud.update(1)
  assert.equal(pool.count, 0)
  assert.equal(pool.visible, false)
})
