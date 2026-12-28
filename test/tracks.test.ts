import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { WEATHER } from '../src/rules/conditions.ts'
import { Axles } from '../src/world/axles.ts'
import { WASH } from '../src/world/layout.ts'
import { Tracks } from '../src/world/tracks.ts'

function rig(truck = false) {
  const scene = new THREE.Scene(), tracks = new Tracks(scene)
  const axles = new Axles(new THREE.Group(), truck)
  const mesh = scene.children[0] as THREE.Mesh, { geometry } = mesh
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const trace = geometry.getAttribute('trace') as THREE.BufferAttribute
  const q = new THREE.Quaternion(), p = new THREE.Vector3(0, truck ? 0.83 : 0.68, 0)
  function move(slip = 4, grip = 1, speed = 10) {
    tracks.roll(axles, p, q, speed, slip, grip)
    tracks.age(1 / 30)
    p.add(new THREE.Vector3(0, 0, 0.4).applyQuaternion(q))
  }
  const strips = () => geometry.drawRange.count / 6
  return { axles, mesh, p, q, position, trace, strips, move, tracks }
}

test('the ribbons follow both rear contact patches around a corner, over the crossing paint and below the rails', () => {
  for (const van of [true, false]) {
    const { axles, p, q, position, trace, strips, move } = rig(van)
    p.z = 32
    const rear = axles.tyres.filter(t => t.position.z < 0)
    const footprint = () => rear.map(t => t.position.clone().applyQuaternion(q).add(p))
    const from = footprint()
    move()
    assert.equal(strips(), 0)
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.12)
    const to = footprint()
    move()
    assert.equal(strips(), 2)
    for (const [i, centre] of [from[0]!, to[0]!, from[1]!, to[1]!].entries()) {
      const l = new THREE.Vector3().fromBufferAttribute(position, 2 * i)
      const r = new THREE.Vector3().fromBufferAttribute(position, 2 * i + 1)
      assert.ok(l.y > 0.041 && l.y < 0.047)
      assert.ok(Math.abs(l.distanceTo(r) - 0.21) < 1e-5)
      assert.ok(l.lerp(r, 0.5).setY(centre.y).distanceTo(centre) < 1e-5)
      assert.equal(trace.getZ(2 * i) > 0, i % 2 === 1)
    }
  }
})

test('no rubber from gentle stops, puddles clear, and snow compresses even when coasting', () => {
  for (const [weather, ink] of [[WEATHER.clear, 0], [WEATHER.rain, 0.12], [WEATHER.snow, 0.31]] as const) {
    const { tracks, trace, mesh, move, strips } = rig()
    for (let i = 0; i < 4; i++) move(1, weather.grip, 1)
    assert.equal(strips(), 0)
    for (let i = 0; i < 4; i++) move(1, weather.grip)
    assert.equal(strips(), ink ? 6 : 0)
    assert.ok(Math.abs(trace.getZ(2) - ink) < 0.001)
    move(4, weather.grip)
    move(4, weather.grip)
    assert.ok(mesh.visible && trace.getZ(strips() * 4 - 1) > ink)
    tracks.age(8.1)
    assert.ok(!mesh.visible && !strips())
    move()
    assert.equal(strips(), 0)
  }
})

test('air, a kerb, leaving the car and a teleport all interrupt a skid', () => {
  const { p, move, strips, tracks } = rig()
  move()
  move()
  p.y += 0.12
  move()
  p.y -= 0.12
  move()
  assert.equal(strips(), 2)
  tracks.leave()
  move()
  p.z += 3
  move()
  assert.equal(strips(), 2)
  p.x = 4.45
  move()
  move()
  assert.equal(strips(), 3, 'one tyre is on the pavement')
  p.x = 6.75
  move()
  move()
  assert.equal(strips(), 3)
  tracks.reset()
  assert.equal(strips(), 0)
})

test('even with no render, wrapping the track buffer stops growing the upload list', () => {
  const { position, trace, move, p, strips, tracks } = rig()
  const capacity = position.count / 4
  for (let i = 0; i < 2 * capacity; i++) {
    if (p.z > 40) p.z -= 68
    move()
    if (i === 80) { position.clearUpdateRanges(); trace.clearUpdateRanges() }
    assert.ok(position.updateRanges.length <= 2 && trace.updateRanges.length <= 2)
  }
  assert.equal(strips(), capacity)
  for (const attr of [position, trace]) assert.deepEqual(attr.updateRanges, [{ start: 0, count: attr.array.length }])
  tracks.reset()
  assert.equal(position.updateRanges.length + trace.updateRanges.length, 0)
})

test('wet tyres start printing beyond the guide rails and stop when dry, on a dry road', () => {
  const { p, q, axles, move, strips } = rig()
  p.set(WASH.x, .68, WASH.z - 1.4)
  q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
  axles.wet = 2
  for (let i = 0; i < 14; i++) move(0)
  assert.equal(strips(), 0)
  for (let i = 0; i < 16; i++) move(0)
  const printed = strips()
  assert.ok(printed >= 4 && printed <= 22)
  axles.wet = 0
  for (let i = 0; i < 5; i++) move(0)
  assert.equal(strips(), printed)
})
