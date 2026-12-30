import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Batch } from '../src/gfx/batch.ts'
import { Particles, type Bit } from '../src/gfx/particles.ts'
import { LOOK } from '../src/gfx/surface.ts'
import { panel, WALL } from '../src/world/facade.ts'
import { plain } from '../src/world/rooms/decor.ts'

test('a burst stays small as it crosses the camera and keeps its size in the world', t => {
  const scene = new THREE.Scene(), particles = new Particles(scene)
  const at = new THREE.Vector3(3, 4, 5), eye = new THREE.Vector3(), target = at.clone().setZ(0)
  const matrix = new THREE.Matrix4()
  let roll = 0
  t.mock.method(Math, 'random', () => roll)
  for (const bit of ['star', 'shard', 'paper', 'leaf', 'cash', 'cube'] satisfies Bit[]) for (roll of [0, .5, .95, .999999]) {
    particles.clear()
    particles.burst(bit, at, { n: 1, size: .22, speed: 0, spread: 0, life: 1, color: 0xffffff })
    const scale = (distance?: number) => {
      if (distance === undefined) particles.update(0)
      else particles.update(0, eye.copy(at).setZ(at.z + distance), target)
      const mesh = scene.children.find(o => o.visible) as THREE.InstancedMesh
      mesh.getMatrixAt(0, matrix)
      return matrix.getMaxScaleOnAxis()
    }
    // Glass varies in length along Z. Compare the full transform with
    // the same particle outside the camera effect, including long shards.
    const far = scale(), natural = matrix.clone()
    const { x, y, z } = new THREE.Vector3().setFromMatrixScale(matrix)
    assert.ok(x > .12 && x < .32 && Math.abs(y - x) < 1e-6, bit)
    assert.ok(bit === 'shard' ? z / x >= .35 - 1e-6 && z / x <= 1.25 + 1e-6 : Math.abs(z - x) < 1e-6, bit)
    if (bit === 'shard' && roll === .95) assert.ok(far > .32, 'exercise a long shard')
    scale(8)
    assert.deepEqual(matrix, natural, bit)
    assert.equal(scale(.15), 0, bit)
    assert.ok(scale(.5) > 0 && scale(.5) < scale(1))
    assert.ok(scale(1) < .08 && scale(1) < scale(2))
    assert.equal(scale(8), far)
  }
})

test('glass tumbles down and comes to rest on its broad face, even after a bounce', () => {
  const scene = new THREE.Scene(), particles = new Particles(scene)
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3()
  const surfaces = [[1, 3, .02], [12, -8, .021], [6, 3, .14], [0, -62, .19], [86.2, 14, .018]] as const
  for (const [x, z, surface] of surfaces) for (const hz of [30, 60, 120]) {
    particles.clear()
    particles.burst('shard', { x, y: 1.3, z }, { n: 24, size: .17, speed: 0, spread: 0, life: 3, color: 0xbfe3ea })
    for (let i = 0; i < hz; ++i) particles.update(1 / hz)
    const glass = scene.children.find(o => o.visible)
    assert.ok(glass instanceof THREE.InstancedMesh && glass.count === 24)
    const vertices = glass.geometry.getAttribute('position')
    for (let i = 0; i < glass.count; ++i) {
      glass.getMatrixAt(i, matrix)
      for (let j = 0; j < vertices.count; ++j) {
        point.fromBufferAttribute(vertices, j).applyMatrix4(matrix)
        assert.ok(point.y > surface && point.y < surface + .03, `glass at ${point.y} m above ${surface}, ${hz} Hz`)
      }
    }
  }
})

test('the outer finish covers the edges of floor slabs and stair landings without burying the brass plates', () => {
  for (const hole of [null, { w: 1.9, h: 2.9, lo: .15 }, { w: 2.3, h: 2, lo: .72 }]) {
    const b = new Batch()
    panel(b, { x: 0, w: 4, y0: 0, y1: 4.6 }, hole, { color: 0xc77f5f, look: LOOK.brick, decor: plain(0xf2ddba) })
    const mesh = b.bake(), pos = mesh.getAttribute('position'), normal = mesh.getAttribute('normal')
    let exterior = 0
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i)
      if (normal.getZ(i) < .9 || z < -WALL / 2) continue
      assert.ok(z > .01 && z < .04, 'exterior depth ' + z)
      exterior++
    }
    assert.ok(exterior >= 4)
    mesh.dispose()
  }
})
