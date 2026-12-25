import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Rig } from '../src/game/camera.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'

await RAPIER.init()

/** A street with these boxes in it, as [half size, middle], and somebody with a camera behind them. */
function scene(...boxes: readonly (readonly [readonly [number, number, number], readonly [number, number, number]])[]) {
  const physics = new Physics(), { world } = physics, cam = new THREE.PerspectiveCamera(56, 1.6), rig = new Rig(cam, physics)
  for (const [half, at] of [[[60, 1, 60], [0, -1, 0]] as const, ...boxes]) world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setTranslation(...at), world.createRigidBody(RAPIER.RigidBodyDesc.fixed()))
  world.step()
  return {
    /** One frame, with them here. Says whether the lens is inside something, and how far off it is. */
    film(at: THREE.Vector3, vel: THREE.Vector3): { buried: boolean; far: number } {
      rig.follow(at, vel, { x: 0, y: 0 }, 1 / 60)
      let buried = false
      world.intersectionsWithPoint(cam.position, () => !(buried = true))
      return { buried, far: cam.position.distanceTo(at) }
    },
    cam, rig,
  }
}

test('the camera does not go through a wall that somebody passes behind', () => {
  const { film, cam } = scene([[1.5, 6, 0.6], [0, 6, 4]]), vel = new THREE.Vector3(25, 0, 0)
  cam.position.set(-20, 3, 6)
  let buried = 0
  for (let x = -20; x < 20; x += 25 / 60) if (film(new THREE.Vector3(x, 1.5, 0), vel).buried) buried++
  assert.equal(buried, 0)
})

test('turning round with a wall behind and a ceiling above does not end in the wall', () => {
  const { film, cam, rig } = scene([[8, 3, 0.15], [0, 3, 0.65]], [[8, 0.15, 8], [0, 3.6, 0]]), who = new THREE.Vector3(0, 1, 0)
  rig.walking = true
  rig.yaw = Math.PI
  cam.position.set(0, 1.5, -3)
  for (let i = 0; i < 30; i++) film(who, new THREE.Vector3())
  rig.yaw = 0
  const ahead = new THREE.Vector3()
  for (let i = 0; i < 90; i++) {
    const { buried } = film(who, new THREE.Vector3())
    assert.ok(!buried, `frame ${i}: in the wall`)
    // and forwards is still forwards in the picture
    cam.getWorldDirection(ahead).setY(0)
    if (ahead.length() < 0.3) continue
    const off = ahead.normalize().dot(new THREE.Vector3(Math.sin(rig.heading), 0, -Math.cos(rig.heading)))
    assert.ok(off > 0.85, `frame ${i}: forwards is ${(Math.acos(off) * 57.3).toFixed(0)} degrees off`)
  }
})

test('somebody under a low roof is filmed from outside it', () => {
  const { film, cam } = scene([[2, 1, 2], [0, 1.36, 0]]), who = new THREE.Vector3(0, 0.17, 0)
  cam.position.set(0, 1.2, 1)
  for (let i = 0; i < 90; i++) {
    const { buried, far } = film(who, new THREE.Vector3())
    assert.ok(!buried && far > 1, `frame ${i}: ${buried ? 'in the roof' : 'inside their head'}`)
  }
})
