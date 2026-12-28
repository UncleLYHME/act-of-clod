import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Brolly } from '../src/actor/brolly.ts'
import { Damp } from '../src/actor/damp.ts'
import { Particles } from '../src/gfx/particles.ts'
import { LOOK, looks, tints } from '../src/gfx/surface.ts'

test('rain runs off the rim and through a tipped umbrella, never out of a packed one', () => {
  const b = new Brolly({}, 0)
  const particles = new Particles(new THREE.Scene())
  const drops: THREE.Vector3[] = []
  particles.burst = (kind, p) => {
    assert.equal(kind, 'drop')
    drops.push(new THREE.Vector3(p.x, p.y, p.z))
  }
  const pos = new THREE.Vector3(.1, .15, 0)
  assert.ok(b.rain(.15, .7, particles) && b.covers(pos))
  assert.equal(b.covers(new THREE.Vector3(0, 1.26, 0)), false)
  assert.equal(b.covers(new THREE.Vector3(.85, .23, .1)), false)
  for (let i = 0; i < 20; ++i) b.rain(.1, .7, particles)
  assert.ok(drops.length > 6)
  const top = b.shade!.position
  for (const d of drops) {
    assert.ok(Math.abs(Math.hypot(d.x, d.z - top.z) - .766) < .001)
    assert.ok(Math.abs(d.y - top.y + .295) < .001)
  }
  b.mesh.rotation.z = 1.05
  assert.ok(b.rain(.15, .7, particles))
  assert.equal(b.covers(pos), false)
  b.mesh.rotation.z = Math.PI
  assert.equal(b.rain(.15, .7, particles), false)
  b.mesh.rotation.z = 0
  const n = drops.length
  b.stow = true
  b.move(.4)
  assert.ok(!b.shade && b.span === 0 && !b.rain(1, 1, particles))
  assert.equal(drops.length, n)
})

test('stepping through small gaps in a roof keeps the ribs folded until clear', () => {
  for (const hz of [30, 60, 120]) {
    const b = new Brolly({ hair: 'beehive', hat: 'chicken' }, .07)
    const mesh = b.shade!, fabric = mesh.geometry.getAttribute('position')
    const open = fabric.array.slice()
    const move = (seconds: number, stow: boolean) => {
      b.stow = stow
      for (let i = 0; i < seconds * hz; i++) b.move(1 / hz)
    }
    move(.32, true)
    assert.ok(!b.shade && mesh.position.y < .3)
    const folded = fabric.array.slice()
    for (let i = 0; i < 3; ++i) {
      move(.12, false)
      assert.deepEqual(fabric.array, folded)
      move(.04, true)
    }
    move(.7, false)
    assert.ok(b.shade && mesh.position.y > 1.75)
    assert.deepEqual(fabric.array, open)
  }
})

test('only the exposed part of the wool darkens, but spray can still hit underneath', () => {
  const d = new Damp(), particles = new Particles(new THREE.Scene())
  const b = d.brolly = new Brolly({}, 0)
  const root = new THREE.Group()
  root.position.set(12, .4, -3)
  const cloth = new THREE.BufferGeometry()
  cloth.setAttribute('position', new THREE.Float32BufferAttribute([0, .05, 0, .45, .12, .06, .95, .07, 0], 3))
  const color = tints(new Float32Array(9).fill(.82))
  const finish = looks(new Float32Array([...LOOK.matte, ...LOOK.matte, ...LOOK.matte]))
  cloth.setAttribute('color', color).setAttribute('aLook', finish)
  const mesh = new THREE.Mesh(cloth), dry = color.array.slice(), rough = finish.array.slice()
  root.add(b.mesh, mesh)
  d.add(mesh, 'wool')
  for (let k = 0; k < 26; ++k) d.step(.1, 0, 0, .7, null, particles)
  assert.deepEqual(color.array.slice(0, 8), dry.slice(0, 8))
  assert.ok(color.getX(2) < color.getX(1) * .87 && finish.getX(2) < finish.getX(0))
  d.step(.1, 0, 0, .7, new THREE.Vector3(12, .45, -3), particles)
  assert.ok(color.getX(0) < color.getX(1) * .52)
  d.clear()
  assert.deepEqual(color.array, dry)
  assert.deepEqual(finish.array, rough)
})

test('the top of the shaft and its arm slide under the fabric instead of poking through it', () => {
  const p = new THREE.Vector3(), ray = new THREE.Raycaster()
  for (const hair of [undefined, 'beehive']) {
    const b = new Brolly({ hair }, 0)
    const arm = b.mesh.children[2]!
    const down = new THREE.Vector3(0, -1, 0)
    let samples = 0
    for (let i = 0; i < 16; i++) {
      b.mesh.updateMatrixWorld(true)
      if (b.shade) for (const u of [0, .25, .5, .75]) {
        p.set(0, u, 0).applyMatrix4(arm.matrixWorld)
        if (Math.abs(p.z - b.shade.position.z) < .046) continue
        ray.set(new THREE.Vector3(p.x, 3.5, p.z), down)
        const cloth: THREE.Intersection | undefined = ray.intersectObject(b.shade, false)[0]
        assert.ok(cloth && cloth.point.y > p.y + .015)
        samples++
      }
      b.stow = true
      b.move(1 / 180)
    }
    assert.ok(samples > 20)
  }
})
