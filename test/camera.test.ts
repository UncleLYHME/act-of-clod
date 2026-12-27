import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Rig } from '../src/game/camera.ts'
import { surfaceUniforms } from '../src/gfx/surface.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'

await RAPIER.init()
// it asks how wide the picture is before it picks a spot
Object.assign(globalThis, { innerWidth: 1280, innerHeight: 800 })

/** A street with these boxes in it, as [half size, middle], and somebody with a camera behind them. */
function scene(...boxes: readonly (readonly [readonly [number, number, number], readonly [number, number, number]])[]) {
  const physics = new Physics(), { world } = physics, cam = new THREE.PerspectiveCamera(56, 1.6), rig = new Rig(cam, physics)
  for (const [half, at] of [[[60, 1, 60], [0, -1, 0]] as const, ...boxes]) world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setTranslation(...at), world.createRigidBody(RAPIER.RigidBodyDesc.fixed()))
  world.step()
  return {
    /** One frame, with them here. Says whether the lens is inside something, and how far off it is. */
    film(at: THREE.Vector3, vel: THREE.Vector3, inside: { out: THREE.Vector3; depth: number } | null = null): { buried: boolean; far: number } {
      rig.follow(at, vel, { x: 0, y: 0 }, 1 / 60, inside)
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

test('from one side of a building to the other is one cut, not a trip round it', () => {
  // floor, ceiling and the walls at the ends: the two long sides are windows
  const { film, cam } = scene([[8, 0.2, 5], [0, 4, 0]], [[8, 0.2, 5], [0, 8, 0]], [[0.2, 2, 5], [-8, 6, 0]], [[0.2, 2, 5], [8, 6, 0]]), vel = new THREE.Vector3(0, 0, -6), was = new THREE.Vector3()
  cam.position.set(0, 6, 12)
  let cuts = 0
  for (let z = 4.5; z > -4.5; z -= 0.1) {
    const front = z > -1.5
    film(new THREE.Vector3(0, 5.5, z), vel, { out: new THREE.Vector3(0, 0, front ? 1 : -1), depth: front ? 5 - z : 5 + z })
    const far = cam.position.distanceTo(was)
    was.copy(cam.position)
    if (z > 3) continue
    if (far > 5) cuts++
    else assert.ok(far < 0.7, `rushed ${far.toFixed(1)} m in one frame at ${z.toFixed(1)}`)
  }
  assert.equal(cuts, 1)
})

test('the wall is open on the very frame that the camera cuts to the other side of it', () => {
  const { film, cam } = scene([[8, 0.2, 5], [0, 4, 0]], [[8, 0.2, 5], [0, 8, 0]], [[8, 2, 0.2], [0, 6, 5]], [[8, 2, 0.2], [0, 6, -5]]), vel = new THREE.Vector3(0, 0, -6)
  cam.position.set(0, 6, 12)
  for (let z = 4; z > -4; z -= 0.1) {
    const front = z > -1.5
    film(new THREE.Vector3(0, 5.5, z), vel, { out: new THREE.Vector3(0, 0, front ? 1 : -1), depth: front ? 5 - z : 5 + z })
    if (z > 2) continue
    const { x, y, z: wide, w: deep } = surfaceUniforms.uPeep.value
    assert.ok(wide > 0 && deep > 0 && Math.hypot(x - 0.5, y - 0.5) < 0.3, `nothing to see at ${z.toFixed(1)}: ${[x, y, wide, deep].map((v) => v.toFixed(2)).join()}`)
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

test('a pause does not use up the shot it interrupts', () => {
  const { film, cam, rig } = scene(), who = new THREE.Vector3(0, 1, 0), still = new THREE.Vector3(), tower = new THREE.Vector3(20, 8, 0)
  cam.position.set(0, 5, 10)
  rig.glance(() => tower, 5.5, new THREE.Vector3(0, 0, 1), 30)
  for (let i = 0; i < 90; i++) film(who, still)
  const was = cam.position.clone(), lens = cam.fov, direction = cam.quaternion.clone(), back = rig.bookmark()
  // somebody indoors is filmed the usual way while they wait
  for (let i = 0; i < 360; i++) film(who, still, { out: new THREE.Vector3(0, 0, 1), depth: 3 })
  assert.ok(cam.position.distanceTo(was) > 5, 'a pause is not the moment to look at something else')
  back()
  assert.deepEqual(cam.position, was)
  assert.ok(cam.quaternion.equals(direction))
  assert.equal(cam.fov, lens)
  for (let i = 0; i < 60; i++) film(who, still)
  assert.ok(cam.position.distanceTo(was) < 3, `${cam.position.distanceTo(was).toFixed(1)} m from where it was`)
})

test('calm camera changes to eye level in one frame and holds the chosen look angle', () => {
  for (const hz of [30, 60, 120]) {
    const { cam, rig } = scene(), at = new THREE.Vector3(0, 1, 0), still = new THREE.Vector3()
    rig.calm = true
    rig.onFoot(at, 0.6)
    rig.pitch = -0.34
    const eye = at.clone().setY(at.y + 0.68)
    for (let i = 0; i < hz * 2.5; i++) {
      rig.follow(at, still, { x: 0, y: 0 }, 1 / hz, null, null, { at, slope: 1, panorama: true })
      assert.ok(cam.position.distanceTo(eye) < 0.0001, 'unexpected travel on frame ' + i)
      assert.ok(Math.abs(cam.getWorldDirection(new THREE.Vector3()).y - Math.sin(-0.34)) < 0.0001)
      assert.equal(rig.reveal, 0)
      assert.equal(rig.heading, 0.6)
    }
    rig.follow(at, still, { x: 0, y: 0 }, 1 / hz)
    assert.ok(cam.position.distanceTo(at) > 4 && rig.reveal === 1, 'still inside after exit')
  }
})

test('entering at walking speed keeps the doorway in view during a single smooth approach', () => {
  for (const hz of [30, 60, 120]) {
    const { cam, rig } = scene(), at = new THREE.Vector3(0, 1, 0), vel = new THREE.Vector3(0, 0, -3.7)
    rig.onFoot(at, 0)
    let last = 1
    for (let i = 0; i < hz; i++) {
      const from = cam.position.clone()
      at.addScaledVector(vel, 1 / hz)
      rig.follow(at, vel, { x: 0, y: 0 }, 1 / hz, null, null, { at, slope: 0 })
      assert.ok(from.distanceTo(cam.position) * hz < 16, 'camera raced through the door at ' + hz + ' Hz')
      assert.ok(rig.reveal <= last && cam.position.z >= at.z - 0.0001)
      last = rig.reveal
    }
    assert.equal(last, 0)
  }
})
