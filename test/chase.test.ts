import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { surfaceUniforms } from '../src/gfx/surface.ts'
import { Rig } from '../src/game/camera.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'

await RAPIER.init()

function street(bottom: number, sensor = false) {
  const physics = new Physics()
  const body = physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
  physics.world.createCollider(RAPIER.ColliderDesc.cuboid(2.2, .65, .43).setTranslation(0, bottom + .65, 0).setSensor(sensor), body)
  physics.world.createCollider(RAPIER.ColliderDesc.cuboid(30, .2, 30).setTranslation(0, -.2, 0), body)
  physics.world.step()
  const camera = new THREE.PerspectiveCamera(58, 1.6)
  const rig = new Rig(camera, physics)
  const target = new THREE.Vector3(0, 1.05, -11)
  rig.onFoot(target, Math.PI)
  rig.cutToDriver = true
  return { physics, rig, target, camera }
}

test('driving through an arch or hitting the lintel keeps the camera clear of the roof', () => {
  for (const hz of [30, 60, 120]) for (const stop of [true, false]) for (const bottom of [1.97, 2.56, 2.93]) {
    const { physics, rig, target, camera } = street(bottom)
    const vel = new THREE.Vector3(0, 0, 0)
    const last = camera.position.clone()
    const aim = camera.quaternion.clone()
    const why = () => JSON.stringify({ hz, stop, bottom, at: target.z, lens: camera.position.toArray() })
    for (let n = 0; n < hz * 3; n++) {
      vel.z = n < hz / 3 || stop && target.z >= -.47 ? 0 : 12
      target.z += vel.z / hz
      last.copy(camera.position)
      aim.copy(camera.quaternion)
      rig.follow(target, vel, { x: 0, y: 0 }, 1 / hz, null, 0)
      if (n < 2) continue
      assert.ok(target.z - camera.position.z > 4.5, 'roof filled the frame ' + why())
      assert.ok(last.distanceTo(camera.position) * hz < 27, 'lens jumped ' + why())
      assert.ok(aim.angleTo(camera.quaternion) * hz < 4.5, 'view snapped ' + why())
      const ray = new RAPIER.Ray(target, camera.position.clone().sub(target))
      assert.equal(physics.world.castRay(ray, 1, true), null, 'blocked by the arch ' + why())
    }
    if (!stop) assert.ok(camera.position.y > 3.8, 'stayed low on open road ' + why())
    physics.world.free()
  }
})

test('an overhead sensor leaves the normal driving view alone', () => {
  const { physics, rig, target, camera } = street(2.4, true)
  target.z = 3
  for (let n = 0; n < 60; n++) rig.follow(target, new THREE.Vector3(), { x: 0, y: 0 }, 1 / 60, null, 0)
  assert.ok(camera.position.y > 3.9 && camera.position.z < -3.3)
  physics.world.free()
})

test('a sign beyond a steep camera angle leaves the driver free to look down', () => {
  const { physics, rig, target, camera } = street(2.56)
  const still = new THREE.Vector3()
  target.z = 5
  rig.follow(target, still, { x: 0, y: 0 }, 1 / 60, null, 0)
  for (let n = 0; n < 120; n++) {
    rig.follow(target, still, { x: 0, y: .024 }, 1 / 60, null, 0)
    let blocked = false
    physics.world.intersectionsWithPoint(camera.position, () => !(blocked = true))
    assert.ok(!blocked, 'lens crossed the sign while looking down')
  }
  assert.ok(camera.position.y > 7.8 && camera.position.z > 2.6, 'sign outside the view forced the camera down')
  physics.world.free()
})

test('a sign stays clear while backing up and checking the rear view', () => {
  for (const rear of [false, true]) {
    const { physics, rig, target, camera } = street(2.56)
    const vel = new THREE.Vector3(0, 0, -7)
    target.z = 15
    for (let n = 0; n < 230; n++) {
      target.z -= 7 / 60
      rig.follow(target, vel, { x: 0, y: 0, rear }, 1 / 60, null, 0)
      assert.ok((camera.position.z - target.z) * (rear ? 1 : -1) > 4.5)
      const ray = new RAPIER.Ray(target, camera.position.clone().sub(target))
      assert.equal(physics.world.castRay(ray, 1, true), null)
    }
    physics.world.free()
  }
})

test('an opening above a solid shop sill is not a drive-through', () => {
  for (const rear of [false, true]) for (const van of [false, true]) for (const awning of [false, true]) {
    const { physics, rig, target, camera } = street(3.1)
    const wall = physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(2.2, .4, .15).setTranslation(0, .4, 0), wall)
    if (awning) {
      // The striped canvas and hanging trim in joinery.awning.
      const side = rear ? 1 : -1
      const angle = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), side * .36)
      physics.world.createCollider(RAPIER.ColliderDesc.cuboid(3, .05, 1.05).setTranslation(0, 3.18, side * 1.35).setRotation(angle), wall)
      physics.world.createCollider(RAPIER.ColliderDesc.cuboid(3, .15, .04).setTranslation(0, 2.685, side * 2.32), wall)
    }
    physics.world.step()
    const vel = new THREE.Vector3(0, 0, rear ? -6 : 20)
    target.set(0, van ? 1.54 : 1.05, rear ? 6 : -14)
    for (let n = 0; n < 90; n++) {
      target.z += vel.z / 60
      if (Math.abs(target.z) < (rear ? 5.6 : 2.7)) vel.z = 0
      rig.follow(target, vel, { x: 0, y: 0 }, 1 / 60, null, 0)
      if (n < 12) continue
      if (rear) assert.ok(camera.position.z > .43, 'camera backed into the shop')
      else assert.ok(camera.position.y > target.y + 2.85, 'view sank at a shop window')
    }
    physics.world.free()
  }
})

test('a bumper against a board leaves room for the camera under the arch behind it', () => {
  for (const rear of [false, true]) for (const van of [false, true]) for (const ground of [0, 1.02]) {
    const { physics, rig, target, camera } = street(3.3 + ground)
    const side = rear ? -1 : 1
    const board = physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(.6, .6, .2).setTranslation(0, ground + .6, side * 7.95), board)
    if (ground) physics.world.createCollider(RAPIER.ColliderDesc.cuboid(30, ground / 2, 30).setTranslation(0, ground / 2, 0), board)
    physics.world.step()
    target.set(0, ground + (van ? 1.54 : 1.05), side * 5.42)
    const look = { x: 0, y: 0, rear, bumper: ground + (van ? .83 : .68) }
    for (let n = 0; n < 90; n++) {
      rig.follow(target, new THREE.Vector3(), look, 1 / 60, null, 0)
      const distance = side * (target.z - camera.position.z)
      assert.ok(distance > 6.3, JSON.stringify({ rear, van, ground, distance }))
      const ray = new RAPIER.Ray(target, camera.position.clone().sub(target))
      assert.equal(physics.world.castRay(ray, 1, true), null)
    }
    physics.world.free()
  }
})

test('an awning above a parked car stays out of the shot when the bumper touches the sill', () => {
  for (const rear of [false, true]) {
    const { physics, rig, target, camera } = street(3.1)
    const wall = physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
    const side = rear ? 1 : -1
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(2.2, .4, .15).setTranslation(0, .4, 0), wall)
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(3, .15, .04).setTranslation(0, 2.685, side * 2.32), wall)
    physics.world.step()
    target.z = side * 1.96
    for (let n = 0; n < 60; n++) {
      rig.follow(target, new THREE.Vector3(), { x: 0, y: 0, rear, bumper: .68 }, 1 / 60, null, 0)
      assert.ok(camera.position.y > (rear ? 3.48 : 3.9), JSON.stringify({ rear, height: camera.position.y }))
    }
    physics.world.free()
  }
})

test('the actual boom still fits under a close overhang when the driver looks straight down', () => {
  for (const bottom of [1.97, 2.535]) {
    const { physics, rig, target, camera } = street(bottom)
    const board = physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(2.2, .4, .15).setTranslation(0, .4, 2.32), board)
    physics.world.step()
    target.z = .36
    const last = camera.position.clone()
    for (let n = 0; n < 80; n++) {
      last.copy(camera.position)
      rig.follow(target, new THREE.Vector3(), { x: 0, y: .03, bumper: .68 }, 1 / 60, null, 0)
      const detail = JSON.stringify({ bottom, n, at: camera.position.toArray(), boom: camera.position.distanceTo(target) })
      assert.ok(camera.position.distanceTo(target) > 6.3, detail)
      if (n > 1) assert.ok(last.distanceTo(camera.position) < .24, detail)
      const ray = new RAPIER.Ray(target, camera.position.clone().sub(target))
      assert.equal(physics.world.castRay(ray, 1, true), null)
    }
    physics.world.free()
  }
})

test('the chase camera stays behind the taxi as a passenger approaches, but clears a passing vehicle', () => {
  for (const rear of [false, true]) for (const cover of ['people', 'motor'] as const) {
    const { physics, rig, target, camera } = street(7)
    target.y = .81
    const still = new THREE.Vector3()
    const follow = () => rig.follow(target, still, { x: 0, y: 0, wash: .58, rear }, 1 / 60, null, 0)
    for (let n = 0; n < 90; n++) follow()
    const before = camera.position.clone()
    const walker = new Thing(physics, { name: cover, cover, nature: 'moved', value: 0, mass: 24,
      at: [1.85, 1.18, target.z + (rear ? 1.65 : -1.65)], shapes: [{ kind: 'post', r: .27, h: 1.45 }] })
    for (let n = 0; n < 60; n++) {
      walker.body.setNextKinematicTranslation({ ...walker.body.translation(), x: Math.max(0, 1.85 - n / 14) })
      physics.world.step()
      follow()
      if (cover === 'people') assert.equal(surfaceUniforms.uPeep.value.z, 0, 'passer-by cut a hole in the taxi')
    }
    const drift = camera.position.distanceTo(before)
    if (cover === 'people') assert.ok(drift < .01, 'camera dodged a passenger by ' + drift)
    else assert.ok(drift > .5, 'camera ignored a vehicle')
    physics.world.free()
  }
})
