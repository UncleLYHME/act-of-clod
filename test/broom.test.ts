import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { makeRng } from '../src/core/math.ts'
import { perform } from '../src/life/acts.ts'
import { somebody } from '../src/life/looks.ts'
import { Batch } from '../src/gfx/batch.ts'
import { broom, carryBroom, sweep } from '../src/life/broom.ts'
import { Crowd, still, type Limbs } from '../src/life/crowd.ts'

// Transform actual brush vertices through the two joint pivots in
// clodPose, independently of how the handle was laid out.
function bent(l: Limbs, v: THREE.Vector3, left = false, belly = .15): THREE.Vector3 {
  const sign = left ? 1 : -1
  const elbow = new THREE.Vector3(sign * .27, -.04, 0), shoulder = new THREE.Vector3(sign * .215, .2, 0)
  v.x += sign * .045 * belly
  v.sub(elbow).applyAxisAngle(new THREE.Vector3(1, 0, 0), -(left ? l.elbowL : l.elbowR)).add(elbow)
  v.sub(shoulder).applyAxisAngle(new THREE.Vector3(1, 0, 0), -(left ? l.armL : l.armR))
    .applyAxisAngle(new THREE.Vector3(0, 0, 1), sign * (left ? l.outL : l.outR)).add(shoulder)
  return v
}

test('both palms close around the broom, bristles at ground level on the stroke and clear on the way back', () => {
  const b = new Batch()
  broom(b)
  const g = b.bake(), v = g.getAttribute('position')
  const pose = still()
  sweep(pose, 0)
  const vertices = (belly: number) => Array.from({ length: v.count }, (_, j) =>
    bent(pose, new THREE.Vector3().fromBufferAttribute(v, j), false, belly))
  for (const belly of [.05, .15, .3, .65, 1]) {
    const points = vertices(belly)
    const lowest = Math.min(...points.map(p => p.y + .86))
    assert.ok(lowest >= -.022 && lowest < .024, 'floor gap ' + lowest)
    const grip = bent(pose, new THREE.Vector3(-.272, -.29, 0), false, belly)
    const hand = bent(pose, new THREE.Vector3(.272, -.29, 0), true, belly)
    const top = points.reduce((a, b) => a.y > b.y ? a : b)
    const gap = new THREE.Line3(grip, top).closestPointToPoint(hand, true, new THREE.Vector3()).distanceTo(hand)
    assert.ok(gap < .069, 'top hand gap ' + gap)
  }
  carryBroom(pose)
  assert.ok(Math.min(...vertices(.15).map(p => p.y + .86)) > .092)
})

test('the allotment holder keeps a sack below the chin while looking around', () => {
  const pose = still(), { gait } = somebody(makeRng(58))
  for (const act of ['lookout', 'scratch', 'peer', 'walk'] as const) {
    for (let i = 0; i < 90; ++i) {
      perform(pose, act, i / 20, gait, 'sack', 16, 1 / 30)
      const sack = bent(pose, new THREE.Vector3(-.272, -.49, -.05))
      assert.ok(sack.y + .264 < .26, act + ' lifted the sack to ' + sack.y)
    }
  }
})

test('a robber slings the sack over a shoulder and can still raise both hands when caught', () => {
  const pose = still(), { gait } = somebody(makeRng(124))
  for (const act of ['rob', 'cower'] as const) {
    perform(pose, act, .44, gait, 'sack', 60, 1)
    const sack = bent(pose, new THREE.Vector3(-.272, -.49, -.05))
    assert.ok(sack.z < -.1 && pose.armR > 2, act + ' dropped the sack')
  }
})

test('sweeper turns at the waist without spinning either shoe when starting or stopping', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera()
  const crowd = new Crowd(scene, 2, { shadow: true, far: 30 })
  const { gait, look } = somebody(makeRng(72), { build: 3 })
  const f = crowd.add(look), m = new THREE.Matrix4()
  f.p.z = -3
  f.shown = true
  f.prop = 'broom'
  let previous = 0, peak = 0
  for (let i = 0; i < 168; ++i) {
    const walking = i >= 32 && i < 116
    f.plant = walking ? 1 : 0
    perform(f.limbs, walking ? 'walk' : 'sweep', i / 60, gait, 'broom', 16, 1 / 60)
    crowd.draw(camera)
    const layer = scene.children.find(o => o.visible && o instanceof THREE.InstancedMesh)
    assert.ok(layer instanceof THREE.InstancedMesh)
    layer.getMatrixAt(0, m)
    const v = layer.geometry.getAttribute('iMade').getW(0)
    const turn = v < 0 ? (-v % 1 - .5) * 4 : 0
    const build = v < 0 ? Math.floor(-v) / 1024 : v
    const yaw = Math.atan2(m.elements[8], m.elements[10])
    peak = Math.max(peak, yaw)
    assert.ok(Math.abs(build - look.belly) < .0006)
    assert.ok(Math.abs(yaw - turn - previous) < .047, 'foot jumped on frame ' + i)
    previous = yaw - turn
  }
  assert.ok(peak > .73)
})
