import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Rig } from '../src/game/camera.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'

await RAPIER.init()
Object.assign(globalThis, { innerWidth: 1280, innerHeight: 800 })
const dt = 1 / 60, still = new THREE.Vector3(), look = { x: 0, y: 0 }

function flying(physics: Physics) {
  const cam = new THREE.PerspectiveCamera(56, 1.6), rig = new Rig(cam, physics)
  const at = new THREE.Vector3(0, 16, 54), velocity = new THREE.Vector3(0, 0, -46)
  rig.cut(new THREE.Vector3(1, 17, 59), at)
  rig.launch(at, 0)
  for (let i = 0; i < 30; i++) rig.follow(at.addScaledVector(velocity, dt), velocity, look, dt)
  assert.ok(cam.position.x > 1, 'expected a side view at speed')
  return { rig, cam, at }
}

test('resuming inside a window continues the interrupted flight on the very next frame', () => {
  const physics = new Physics()
  try {
    const room = { out: new THREE.Vector3(0, 0, 1), depth: .1 }
    const uninterrupted = flying(physics), paused = flying(physics)
    const back = paused.rig.bookmark()
    for (let i = 0; i < 120; i++) paused.rig.follow(paused.at, still, look, dt, room)
    back()
    for (const { rig, at } of [uninterrupted, paused]) rig.follow(at, still, look, dt, room)
    assert.deepEqual(paused.cam.position, uninterrupted.cam.position)
    assert.ok(paused.cam.quaternion.equals(uninterrupted.cam.quaternion))
    assert.equal(paused.cam.fov, uninterrupted.cam.fov)
  } finally { physics.world.free() }
})

test('a cut back to a stationary passenger drops the old sideways chase', () => {
  const physics = new Physics()
  try {
    const { rig, cam, at } = flying(physics)
    const event = new THREE.Vector3(58, 9, -30)
    rig.glance(() => event, 1, null, 16)
    rig.follow(at, still, look, dt)
    assert.ok(cam.position.distanceTo(at) > 26, 'expected a cut back from the crane')
    for (let i = 0; i < 65 && rig.filming; i++) rig.follow(at, still, look, dt)
    assert.ok(!rig.filming)
    assert.ok(Math.abs(cam.position.x - at.x) < .01, 'swung out after the cut')
  } finally { physics.world.free() }
})
