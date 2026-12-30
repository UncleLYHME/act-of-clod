import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'
import { cabinView } from '../src/game/cabin-view.ts'
import { Shoulder } from '../src/game/shoulder.ts'
import { Rig } from '../src/game/camera.ts'

await RAPIER.init()
Object.assign(globalThis, { innerWidth: 1280, innerHeight: 800 })

test('a car passing behind a door handle draws the camera in before its roof cuts across the shot', () => {
  for (const hz of [30, 60, 120]) {
    const physics = new Physics(), { world } = physics, shoulder = new Shoulder(physics)
    const car = new Thing(physics, {
      name: 'Company car', nature: 'moved', cover: 'motor', value: 0,
      at: [2.16, 1.36, -2.73], shapes: [{ kind: 'box', half: [.92, .4, .76] }],
    })
    physics.add(car)
    world.timestep = 1 / hz
    world.step()
    const at = new Vector3(0, 1.02, 0), to = new Vector3(.72, 1.92, -2.4), lens = to.clone()
    shoulder.approach(lens, at, to, 1 / hz, true)
    assert.ok(lens.equals(to), 'drew in for a parked car')
    car.before.x = -10.4
    for (let i = 1; i <= hz / 5; i++) {
      car.body.setNextKinematicTranslation(car.home.p.clone().addScaledVector(car.before, i / hz))
      world.step()
      const from = lens.clone()
      shoulder.approach(lens, at, to, 1 / hz, true)
      shoulder.clip(at, lens)
      assert.ok(lens.distanceTo(from) * hz < 16.8, 'camera jumped at ' + hz + ' Hz')
    }
    assert.ok(lens.z > -1.8, 'looked through the car')
    world.free()
  }
})

test('getting up beside a post clear of the chase camera keeps the same sight line', () => {
  const physics = new Physics(), { world } = physics
  world.createCollider(RAPIER.ColliderDesc.cuboid(.1, 2, .1).setTranslation(.45, 2, 1))
  world.step()
  const at = new Vector3(0, .88, 0)
  for (const hz of [30, 60, 120]) {
    const cam = new PerspectiveCamera(58, 1.6), rig = new Rig(cam, physics)
    rig.onFoot(at, 0)
    const start = cam.position.clone()
    assert.ok(start.z > 4)
    for (let i = 0; i < hz; ++i) {
      rig.follow(at, new Vector3(), { x: 0, y: 0 }, 1 / hz, null, null, { at, slope: null, recovering: i < .55 * hz })
      assert.ok(start.distanceTo(cam.position) < .01, 'pulled in at ' + hz + ' Hz')
    }
  }
  world.free()
})

test('turning during a rise does not store up a jump for the first upright frame', () => {
  const physics = new Physics(), at = new Vector3(0, .88, 0), still = new Vector3()
  for (const hz of [30, 60, 120]) {
    const cam = new PerspectiveCamera(58, 1.6), rig = new Rig(cam, physics)
    rig.onFoot(at, 0)
    const goal = cam.position.clone().setZ(-cam.position.z)
    for (let i = 0; i < hz; ++i) {
      const from = cam.position.clone(), q = cam.quaternion.clone()
      rig.follow(at, still, { x: i === .3 * hz ? Math.PI : 0, y: 0 }, 1 / hz, null, null, { at, slope: null, recovering: i < .55 * hz })
      if (i >= .5 * hz) {
        assert.ok(goal.distanceTo(cam.position) < .16, 'late turn at ' + hz + ' Hz')
        assert.ok(from.distanceTo(cam.position) < 4 / hz && q.angleTo(cam.quaternion) < 1 / hz)
      }
    }
  }
  physics.world.free()
})

test('a dive from the boarding ramp keeps a clear view through the open door until recovery', () => {
  const floor = new Vector3(0, .74, 153)
  for (const hz of [30, 60, 120]) {
    const eye = floor.clone().add(new Vector3(.2, 2, -6.3))
    for (let i = 0; i < hz; ++i) {
      const prev = eye.clone()
      cabinView(eye, floor, Math.PI, 1 / hz, true)
      assert.ok(eye.distanceTo(prev) <= 13 / hz)
      assert.ok(eye.z < floor.z - 2.5, 'passed through the lintel')
    }
    assert.ok(Math.abs(eye.x) < .01 && eye.z > floor.z - 3)
    assert.ok(eye.y < floor.y + 1.8 && eye.y > floor.y + 1.4)
  }
})

test('a slow manual turn always takes over from the displayed horn angle, even at the end of the return', () => {
  const world = new Physics()
  const horn = { at: new Vector3(), slope: null, sidestep: -.763 }
  const road = { at: new Vector3(), slope: null }
  for (const hz of [30, 60, 120]) {
    const dt = 1 / hz, s = new Shoulder(world)
    for (let tap = 1; tap < hz * 2; tap++) {
      s.reset()
      for (let i = 0; i < hz; i++) s.glance(horn, 0, 0, 1, false, dt, 1.6)
      assert.ok(s.offset < -.74)
      s.glance(horn, 0, 0, 0, false, dt, 1.6)
      for (let i = 1; i < tap; i++) s.glance(road, 0, 0, i * dt, false, dt, 1.6)
      const seen = s.offset
      const bearing = s.glance(road, -.14 * dt, 0, 0, false, dt, 1.6) + s.offset
      assert.ok(Math.abs(bearing - seen + .14 * dt) < .0001, 'lost a slow turn at ' + tap + '/' + hz)
      for (let i = 1; i <= 4 * hz; i++) s.glance(road, 0, 0, i * dt, false, dt, 1.6)
      assert.ok(Math.abs(s.offset) < .001)
    }
  }
  world.world.free()
})
