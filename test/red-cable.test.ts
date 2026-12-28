import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { RedCable } from '../src/world/red-cable.ts'
import { footing } from '../src/world/ground.ts'

function lay() {
  const scene = new THREE.Scene()
  const cable = new RedCable(scene, [[-7.2, 11.6], [-7.6, 2], [-8.4, -3], [-11, -12.8], [-24, -12.6]])
  const [wire, tip, sparks] = scene.children as [THREE.Mesh<THREE.TubeGeometry>, THREE.Mesh, THREE.InstancedMesh]
  return { cable, wire, tip, sparks }
}

test('the spark and the cable take the same bend over the edge of the kerb', () => {
  const { cable, wire, tip } = lay()
  const { tubularSegments: rings, radialSegments: sides } = wire.geometry.parameters
  const position = wire.geometry.getAttribute('position'), centre = new THREE.Vector3(), vertex = new THREE.Vector3()
  let rise = 0, slack = 0
  for (let i = 0; i <= rings; ++i) {
    centre.setScalar(0)
    for (let j = 0; j < sides; ++j) centre.add(vertex.fromBufferAttribute(position, i * (sides + 1) + j))
    centre.divideScalar(sides)
    const d = cable.length * i / rings
    assert.ok(centre.distanceTo(cable.at(d)) < .00001)
    assert.ok(Math.abs(centre.y - footing(centre.x, centre.z) - .047) < .013, 'floating off the road')
    if (i % 13 === 0 && i < rings) {
      cable.burn(d, 15)
      assert.ok(tip.position.distanceTo(centre) < .037)
    }
    rise = Math.max(rise, .187 - centre.y)
    if (Math.abs(centre.z - 6.8) < .16) slack = Math.max(slack, Math.abs(centre.x + 7.4))
  }
  assert.ok(rise > .11 && slack > .2)
})

test('a scorched cable cools, sheds its last sparks and can be reset during or after a burn', () => {
  const { cable, wire, tip, sparks } = lay()
  const paint = wire.geometry.getAttribute('color'), heat = wire.geometry.getAttribute('aLook')
  const { tubularSegments: rings, radialSegments: sides } = wire.geometry.parameters
  const middle = Math.floor(rings / 2) * (sides + 1)
  const reset = () => {
    cable.reset()
    assert.ok(!tip.visible && !sparks.visible)
    for (let i = 0; i < paint.count; i++) {
      assert.ok(paint.getX(i) > .5)
      assert.equal(heat.getZ(i), 0)
    }
  }
  for (let i = 0; i < 2; i++) {
    cable.burn(cable.length / 2, 15)
    assert.ok(tip.visible && sparks.visible && sparks.count > 0)
    assert.ok(paint.getX(0) < .08 && paint.getX(paint.count - 1) > .5)
    assert.ok(heat.getZ(middle) > 2800)
    if (i) {
      cable.burn(cable.length, 15)
      assert.ok(!tip.visible && sparks.visible && sparks.count > 0)
      for (let k = 0; k < 37; ++k) cable.cool(1 / 120, 15)
      assert.ok(!sparks.visible)
      for (let j = 0; j < heat.count; ++j) {
        assert.equal(heat.getZ(j), 0)
        assert.ok(paint.getX(j) < .08)
      }
    }
    reset()
  }
})
