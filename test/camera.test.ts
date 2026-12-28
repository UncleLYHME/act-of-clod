import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Rig } from '../src/game/camera.ts'
import { surfaceUniforms } from '../src/gfx/surface.ts'
import { Physics, RAPIER, UNDERFOOT } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'
import { carSpec, vanSpec } from '../src/world/vehicles.ts'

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
    cam, rig, physics,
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

test('rising after a dive in a confined space fades from the last visible pose', () => {
  for (const hz of [30, 60, 120]) for (const slope of [null, 0]) {
    const { cam, rig } = scene([[3, 3, .1], [0, 3, 1.6]])
    const at = new THREE.Vector3(0, .88, 0), still = new THREE.Vector3()
    const chest = new THREE.Vector3(0, .35, 0)
    rig.onFoot(at, 0)
    rig.reveal = 1
    cam.position.set(0, 1.05, 1.11)
    let last = 1
    for (let i = 0; i < hz; i++) {
      chest.y = .35 + .74 * Math.min(1, i / (.55 * hz))
      rig.follow(chest, still, { x: 0, y: 0 }, 1 / hz, null, null, { at, slope, recovering: i < .55 * hz })
      assert.ok(rig.reveal <= last && last - rig.reveal <= 6.01 / hz, 'fade at ' + hz + ' Hz, frame ' + i)
      if (cam.position.distanceTo(chest) < .61) assert.equal(rig.reveal, 0)
      last = rig.reveal
    }
    assert.equal(last, 0)
  }
})

test('a short chase view brings a diving body back gradually, even after a second dive', () => {
  for (const hz of [30, 60, 120]) {
    const { rig } = scene([[5, 5, .083], [0, 5, 1.87]])
    const at = new THREE.Vector3(0, .88, 0), still = new THREE.Vector3(), look = { x: 0, y: 0 }
    const chest = new THREE.Vector3(0, .35, 0)
    rig.onFoot(at, 0)
    for (let i = 0; i < hz; i++) rig.follow(at, still, look, 1 / hz, null, null, { at, slope: 0 })
    let last = rig.reveal
    assert.equal(last, 0)
    for (let i = 0; i < 3 * hz; i++) {
      const rise = i >= 1.5 * hz && i < 1.6 * hz
      rig.follow(chest, still, look, 1 / hz, null, null, rise ? { at, slope: 0, recovering: true } : undefined)
      assert.ok(Math.abs(rig.reveal - last) <= 6.01 / hz, 'dive at ' + hz + ' Hz, frame ' + i)
      last = rig.reveal
    }
    assert.equal(last, 1)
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

test('a portrait glance into a tight alley keeps the lever in shot and the walk heading straight', () => {
  for (const hz of [30, 60, 120]) for (const side of [-1, 1]) {
    const { cam, rig, physics } = scene([[3, 3, .1], [0, 3, 1.1]])
    const at = new THREE.Vector3(0, .92, 0), still = new THREE.Vector3()
    const hand = new THREE.Vector3(side * .34, 1.14, -.38)
    cam.aspect = 390 / 844
    rig.onFoot(at, 0)
    const frame = (reach: boolean) => {
      const before = cam.quaternion.clone()
      rig.follow(at, still, { x: 0, y: 0 }, 1 / hz, null, null, { at, slope: null, hand: reach ? hand : undefined })
      assert.equal(rig.heading, 0)
      assert.ok(before.angleTo(cam.quaternion) * hz < 6)
    }
    for (let i = 0; i < hz; i++) frame(false)
    for (let i = 0; i < .34 * hz; i++) frame(true)
    cam.updateMatrixWorld()
    const p = hand.clone().project(cam)
    assert.ok(p.z < 1 && Math.max(Math.abs(p.x), Math.abs(p.y)) < .85)
    for (let i = 0; i < hz; i++) frame(false)
    assert.ok(Math.abs(cam.getWorldDirection(new THREE.Vector3()).x) < .005)
    rig.calm = true
    for (let i = 0; i < hz; i++) frame(true)
    assert.ok(Math.abs(cam.getWorldDirection(new THREE.Vector3()).x) < .005)
    physics.world.free()
  }
})

test('a portrait glance unwinds without looking back when the lens clears the jamb', () => {
  for (const hz of [30, 60, 120]) {
    const { rig, cam, physics } = scene()
    const gate = new Thing(physics, { name: 'Back door', value: 10, cover: 'building', nature: 'fixed',
      at: [0, 1.6, 0], shapes: [{ kind: 'box', half: [.91, 1.36, .05] }] })
    const at = new THREE.Vector3(.35, 1, -.53), vel = new THREE.Vector3(), view = new THREE.Vector3()
    const hand = new THREE.Vector3(.69, 1.24, -.15)
    cam.aspect = 390 / 844
    rig.onFoot(at, Math.PI)
    const frame = (reach: boolean) => {
      rig.follow(at, vel, { x: 0, y: 0 }, 1 / hz, null, null,
        { at, slope: at.z < 0 ? 0 : null, hand: reach ? hand : undefined, gate })
      return Math.abs(cam.getWorldDirection(view).x)
    }
    for (let i = 0; i < hz; i++) frame(false)
    for (let i = 0; i < .4 * hz; i++) frame(true)
    let across = frame(true)
    assert.ok(across > .15)
    vel.z = 3.7
    while (at.z < .68) {
      const before = cam.quaternion.clone()
      at.addScaledVector(vel, 1 / hz)
      const next = frame(false)
      assert.ok(next <= across + .002, 'turned back to the latch at ' + hz + ' Hz')
      assert.ok(before.angleTo(cam.quaternion) * hz < 5.5, 'flick on the way out')
      across = next
    }
    physics.world.free()
  }
})

test('looking back at a latch eases into the turn and carries the tilt out onto the street', () => {
  for (const hz of [30, 60, 120]) {
    const { cam, rig } = scene(), at = new THREE.Vector3(0, .9, 0), vel = new THREE.Vector3()
    const hand = new THREE.Vector3(.15, 1.08, .58)
    const look = { at, slope: 0, hand, turnTo: 2.68, workingHand: 'R' as const }
    rig.onFoot(at, 0)
    const frame = (view: Parameters<Rig['follow']>[6], x = 0) => {
      const from = cam.quaternion.clone()
      rig.follow(at, vel, { x, y: 0 }, 1 / hz, null, null, view)
      return from.angleTo(cam.quaternion) * hz
    }
    for (let i = 0; i < hz; i++) frame({ at, slope: 0 })
    assert.ok(frame(look) < 1, 'snapped into a turn')
    for (let i = 1; i < hz; i++) assert.ok(frame(look) < 6, 'whip pan')
    assert.ok(Math.abs(rig.heading - look.turnTo) < .05)
    for (let i = 0; i < hz; i++) assert.ok(frame({ at, slope: null }) < 6, 'lost the downward tilt')
    frame(look)
    frame(look, -.4)
    const chosen = rig.yaw
    for (let i = 0; i < hz; i++) frame(look)
    assert.equal(rig.yaw, chosen, 'the latch took the camera back from the player')
  }
})

test('backing into thin scenery keeps the lens on the same side and the controls facing forward', () => {
  for (const hz of [30, 60, 120]) {
    const { cam, rig } = scene([[5, 4, .08], [0, 4, 0]])
    const at = new THREE.Vector3(0, .88, -.42), vel = new THREE.Vector3()
    rig.onFoot(at, 0)
    assert.ok(cam.position.z < -.08, 'started on the far side of the panel')
    const frame = (vz: number): void => {
      const before = cam.position.clone()
      vel.z = vz
      at.addScaledVector(vel, 1 / hz)
      rig.follow(at, vel, { x: 0, y: 0 }, 1 / hz, null, null, { at, slope: null })
      assert.ok(cam.position.z < -.08, 'crossed the panel while moving')
      assert.ok(cam.position.distanceTo(before) * hz < 12, 'camera snapped past the player')
      assert.ok(Math.abs(rig.heading) < .01 && cam.getWorldDirection(new THREE.Vector3()).z < -.85)
    }
    for (let i = 0; i < hz; i++) frame(0)
    assert.equal(rig.reveal, 0)
    assert.ok(Math.abs(cam.position.y - 1.56) < .03)
    for (let i = 0; i < 2 * hz; i++) frame(-3.7)
    assert.equal(rig.reveal, 1)
    assert.ok(at.distanceTo(cam.position) > 4)
    for (let i = 0; i < 2 * hz; i++) frame(3.7)
    assert.equal(rig.reveal, 0)
  }
})

test('turning past the launcher closes the boom once without passing through either pencil', () => {
  for (const hz of [30, 60, 120]) {
    const { cam, rig, physics } = scene(), { world } = physics
    const at = new THREE.Vector3(0, .9, 0), still = new THREE.Vector3()
    for (const x of [-1.15, -4.25]) world.createCollider(RAPIER.ColliderDesc.cylinder(1.9, .24)
      .setCollisionGroups(UNDERFOOT).setTranslation(x, 1.95, 0), world.createRigidBody(RAPIER.RigidBodyDesc.fixed()))
    world.step()
    rig.onFoot(at, 0)
    let close = false, cuts = 0
    for (let n = 0; n < 3 * hz; n++) {
      const last = cam.position.clone()
      rig.follow(at, still, { x: Math.PI * 2 / (3 * hz), y: 0 }, 1 / hz, null, null, { at, slope: null })
      assert.ok(cam.position.distanceTo(last) * hz < 20, 'abrupt zoom on frame ' + n + ' at ' + hz)
      if ((rig.reveal < .5) !== close) {
        close = !close
        cuts++
      }
      if (Math.abs(rig.yaw - Math.PI / 2) < .1) assert.equal(rig.reveal, 0)
    }
    assert.equal(cuts, 2)
    assert.equal(rig.reveal, 1)
  }
})

test('a parked car raises the view above its roof without hiding the player or changing where forward is', () => {
  for (const van of [false, true]) {
    const { cam, rig, physics } = scene()
    const spec = van ? vanSpec([0, 0, 2.35], Math.PI / 2, { name: 'Van', color: 0xffffff, band: 0, value: 0 })
      : carSpec([0, 0, 2.35], Math.PI / 2, 0xffffff)
    physics.add(new Thing(physics, spec))
    physics.world.step()
    const at = new THREE.Vector3(0, .88, 0), still = new THREE.Vector3(), chest = at.clone().setY(1.25)
    rig.onFoot(at, -.9)
    const pan = (x: number) => rig.follow(at, still, { x, y: 0 }, 1 / 60, null, null, { at, slope: null })
    for (let i = 0; i < 36; i++) pan(.025)
    for (let i = 0; i < 90; i++) {
      pan(0)
      const ray = new RAPIER.Ray(chest, cam.position.clone().sub(chest))
      assert.equal(physics.world.castRay(ray, 1, true), null, 'a vehicle blocked the player')
      assert.equal(rig.reveal, 1)
      assert.ok(Math.abs(rig.heading) < .01)
    }
    for (let i = 0; i < 72; i++) pan(.025)
    for (let i = 0; i < 90; i++) pan(0)
    assert.ok(cam.position.y < 1.8 && cam.position.distanceTo(at) > 4)
  }
})

test('boarding with a wall at your back keeps looking ahead while the camera is inside your head', () => {
  for (const hz of [30, 60, 120]) {
    const { cam, rig, physics } = scene([[1.2, 2.1, .18], [0, 2, 1.63]])
    const at = new THREE.Vector3(0, .88, 0), eye = at.clone().setY(1.56), latch = new THREE.Vector3(.31, 1.05, -.53)
    rig.onFoot(at, 0)
    assert.equal(rig.reveal, 0)
    for (let i = 0; i < hz * 2; i++) {
      const before = cam.quaternion.clone()
      rig.boarding(latch, Math.PI, -1.54, 0, 0, 1 / hz, at)
      assert.ok(before.angleTo(cam.quaternion) * hz < 7.5, 'boarding turn at ' + hz + ' Hz on frame ' + i)
      if (cam.position.distanceTo(eye) < .9) assert.equal(rig.reveal, 0, 'inside a visible head')
    }
    assert.equal(rig.reveal, 1)
    physics.world.free()
  }
})

test('getting out of a car brings the view past a post and under an awning in one continuous move', () => {
  for (const hz of [30, 60, 120]) {
    const { cam, rig, physics } = scene([[.14, 1.6, .14], [2.7, 1.6, 2.6]], [[1.3, .16, 4], [3.72, 3.04, 1]])
    const seat = new THREE.Vector3(0, .75, 0), driver = new THREE.Vector3(1, 1.06, 0), still = new THREE.Vector3()
    rig.onFoot(seat, 0)
    for (let i = 0; i < hz * 2; i++) rig.follow(seat, still, { x: 0, y: 0 }, 1 / hz, null, Math.PI)
    assert.ok(cam.position.z > 6, 'did not reach the chase view')
    for (let i = 0; i < hz * 2; i++) {
      const last = cam.position.clone(), aim = cam.quaternion.clone()
      rig.boarding(driver, Math.PI, -1.07, 0, 0, 1 / hz, driver)
      const when = ' at ' + hz + ' Hz on frame ' + i
      if (!i) assert.ok(last.distanceTo(cam.position) * hz < 1, 'lunged towards the car' + when)
      assert.ok(last.distanceTo(cam.position) * hz < 18.01, 'camera jumped' + when)
      assert.ok(aim.angleTo(cam.quaternion) * hz < 7.5, 'view spun' + when)
      const ray = new RAPIER.Ray(driver, cam.position.clone().sub(driver))
      assert.equal(physics.world.castRay(ray, 1, true), null, 'lost sight of the driver' + when)
    }
    assert.ok(cam.position.x > 3.7 && cam.position.y < 2.8, 'stuck behind the post')
    physics.world.free()
  }
})

test('the widest car door view eases back behind the wheel without delaying a rear check', () => {
  for (const hz of [30, 60, 120]) {
    const { cam, rig, physics } = scene()
    const seat = new THREE.Vector3(0, .75, 0), driver = new THREE.Vector3(1, 1.06, 0), still = new THREE.Vector3()
    const chase = (rear = false) => rig.follow(seat, still, { x: 0, y: 0, rear }, 1 / hz, null, Math.PI)
    const board = () => rig.boarding(driver, Math.PI, -2.1, 0, 0, 1 / hz, driver)
    rig.onFoot(driver, -Math.PI / 2)
    for (let i = 0; i < 2 * hz; i++) board()
    for (let i = 0; i < hz; i++) {
      const last = cam.position.clone(), aim = cam.quaternion.clone()
      chase()
      if (!i) assert.ok(last.distanceTo(cam.position) * hz < 1, 'abrupt start after latching')
      assert.ok(aim.angleTo(cam.quaternion) * hz < 5, 'whipped around to the chase view')
    }
    assert.ok(cam.position.z > 6 && Math.abs(cam.position.x) < .4, 'never lined up behind the car')
    for (let i = 0; i < 2 * hz; i++) board()
    chase(true)
    assert.ok(cam.position.z < -6, 'the rear view had to wait')
    physics.world.free()
  }
})

test('walking out keeps the camera on the street side as the door closes behind you', () => {
  for (const hz of [30, 60, 120]) for (const wall of [-.55, .15]) {
    const { rig, cam, physics } = scene()
    const gate = new Thing(physics, { name: 'Front door', value: 10, cover: 'building', nature: 'fixed',
      at: [0, 1.6, 0], shapes: [{ kind: 'box', half: [.91, 1.36, .05] }] })
    physics.add(gate)
    gate.body.setEnabled(false)
    physics.world.step()
    const at = new THREE.Vector3(0, 1, -1.05), vel = new THREE.Vector3(0, 0, 3.7), hand = new THREE.Vector3(.67, 1.24, -.15)
    rig.onFoot(at, Math.PI)
    for (let i = 0; i < 2 * hz; i++) {
      const before = cam.position.clone(), aim = cam.quaternion.clone()
      at.z = Math.min(2.29, at.z + vel.z / hz)
      if (i === hz) {
        gate.body.setEnabled(true)
        physics.world.step()
        vel.z = 0
      }
      rig.follow(at, vel, { x: 0, y: 0 }, 1 / hz, null, null,
        { at, slope: at.z < wall ? 0 : null, hand: at.z < -.23 ? hand : undefined, gate })
      assert.ok(before.distanceTo(cam.position) * hz < 16, 'sudden change in distance at ' + hz + ' Hz')
      assert.ok(aim.angleTo(cam.quaternion) * hz < 7, 'sudden change in pitch at ' + hz + ' Hz')
      if (i >= hz) assert.ok(cam.position.z > .1, 'looking out through a shut door')
    }
  }
})

test('the street camera respects intact display windows and ignores invisible triggers', () => {
  const { cam, rig, physics } = scene(), at = new THREE.Vector3(0, .9, 0)
  physics.addZone({ name: 'Trigger', onEnter: () => {} }, [0, 1, .8], [2, 2, .15])
  const pane = new Thing(physics, { name: 'Display', value: 10, cover: 'glass', nature: 'glass', at: [0, 1.5, 3.5], shapes: [{ kind: 'box', half: [2, 1.4, .04] }] })
  physics.add(pane)
  physics.world.step()
  rig.onFoot(at, 0)
  assert.ok(cam.position.z > 2.5 && cam.position.z < 3.45)
  pane.body.setEnabled(false)
  physics.world.step()
  for (let i = 0; i < 90; i++) rig.follow(at, new THREE.Vector3(), { x: 0, y: 0 }, 1 / 60, null, null, { at, slope: null })
  assert.ok(cam.position.z > 4)
})

test('jumping beside a shop keeps the head in shot below the awning, even when landing on the car', () => {
  for (const hz of [30, 60, 120]) for (const landing of [1.02, 1.82]) for (const [speed, gravity] of [[6.12, 14], [7.2, 11.2]] as const) {
    const { rig, physics, cam } = scene([[7.5, .15, .04], [0, 2.685, 1.35]], [[7.5, 3, .08], [0, 3, 3.68]])
    const at = new THREE.Vector3(0, 1.02, 0), vel = new THREE.Vector3(), aim = new THREE.Quaternion()
    const frame = (airborne: boolean) => rig.follow(at, vel, { x: 0, y: 0 }, 1 / hz, null, null, { at, slope: null, airborne })
    rig.onFoot(at, 0)
    rig.pitch = -.166
    for (let i = 0; i < hz; i++) frame(false)
    const head = new THREE.Vector3(), last = new THREE.Vector3(), ray = new RAPIER.Ray(head, new THREE.Vector3())
    for (let i = 1; i <= 3 * hz; i++) {
      const t = i / hz
      last.copy(cam.position)
      aim.copy(cam.quaternion)
      vel.y = speed - t * gravity
      at.y = 1.02 + t * (speed - gravity * t / 2)
      const air = vel.y > 0 || at.y > landing
      if (!air) { at.y = landing; vel.y = -1.5 }
      if (t > 1.65) { vel.z = -3.7; at.z += vel.z / hz }
      frame(air)
      assert.ok(last.distanceTo(cam.position) * hz < 18, 'lens snapped at ' + t)
      assert.ok(aim.angleTo(cam.quaternion) * hz < 7, 'whip pan at ' + t)
      assert.equal(rig.reveal, 1, 'lost the player at ' + t)
      head.copy(at).y += .82
      ray.dir = cam.position.clone().sub(head)
      assert.equal(physics.world.castRay(ray, 1, true), null, 'head behind the awning at ' + t)
    }
    assert.ok(cam.position.distanceTo(at) > 4 && cam.position.y > at.y + .5, 'no recovery in the street')
    physics.world.free()
  }
})

test('the camera stays inside a moving cabin and shows a fallen rider at the door', () => {
  for (const hz of [30, 60, 120]) {
    const { rig, cam, physics } = scene(), look = { x: 0, y: 0 }, vel = new THREE.Vector3(3, 0, 0)
    const cabin = new THREE.Vector3(0, 25, 0), at = cabin.clone().add(new THREE.Vector3(0, .88, .4))
    rig.onFoot(at, 0)
    for (let i = 0; i < hz; i++) rig.follow(at, vel, look, 1 / hz, null, null, { at, slope: 0 })
    assert.equal(rig.reveal, 0)
    for (let i = 0; i < hz; i++) {
      const last: number = rig.reveal
      cabin.x += vel.x / hz
      at.copy(cabin).add(new THREE.Vector3(.6, .29, -.68))
      rig.follow(at, vel, look, 1 / hz, { cabin })
      const p = cam.position.clone().sub(cabin)
      assert.ok(Math.abs(p.x) < 1.11 && Math.abs(p.z) < .78 && p.y > 1.29 && p.y < 2)
      assert.ok(Math.abs(rig.reveal - last) < 6.01 / hz)
    }
    assert.equal(rig.reveal, 1)
    physics.world.free()
  }
})
