import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { reflect } from '../src/life/looking-glass.ts'
import { fitting, GLASS } from '../src/world/rooms/dressing.ts'

const { width, height } = GLASS

test('the four corners of the silver stay pinned while the visitor moves and the mirror falls', () => {
  const camera = new THREE.PerspectiveCamera()
  for (const angle of [0, -.52, Math.PI / 2, Math.PI, -2.97]) for (const tip of [0, -.24, -1.12, -1.57]) {
    const pane = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tip, angle, .13, 'YXZ')).setPosition(19, 3, -95)
    const there = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(pane)
    for (const [x, y, d] of [[0, 0, .9], [.12, .73, 1.42], [-1.46, -.47, 3.8], [1.52, .1, .098]] as const) {
      const eye = there(x, y, d)
      assert.ok(reflect(camera, pane, eye))
      assert.ok(camera.position.distanceTo(there(x, y, -d)) < 1e-9)
      assert.ok(eye.distanceTo(there(x, y, d)) < 1e-9)
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const p = there(a * width / 2, b * height / 2, 0).project(camera)
        assert.ok(p.distanceTo(new THREE.Vector3(-a, b, -1)) < 1e-9)
      }
      assert.ok(there(0, 0, -.01).project(camera).z < -1)
      assert.ok(there(0, 0, .025).project(camera).z > -1)
    }
    for (const d of [-.35, 0, .01]) assert.equal(reflect(camera, pane, there(0, 0, d)), false)
  }
})

test('the face takes a smack on the silver while the feet keep their own footprint', () => {
  const [pane, base] = fitting.shapes
  assert.equal(pane.half[2] + pane.at[2], GLASS.z)
  assert.ok(base.half[2] > pane.half[2] * 3)
  assert.ok(base.at[1] + base.half[1] < GLASS.y - height / 2)
  assert.ok(Math.abs(base.at[1] - base.half[1] + fitting.half[1]) < 1e-8)
})
