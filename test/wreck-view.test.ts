import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WreckView } from '../src/game/wreck-view.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'
import { carSpec } from '../src/world/vehicles.ts'

await RAPIER.init()

function crash(hz = 60, front = true, speed = 22) {
  const physics = new Physics(), view = new WreckView()
  const car = new Thing(physics, carSpec([0, 0, 0], 0, 0xb08088))
  const { wear } = car.spec.axles!
  physics.add(car)
  car.sync()
  physics.world.step()
  const intent: Parameters<WreckView['frame']>[2] = { lookX: 0, lookY: 0, x: 0, y: 0, changeView: false, grab: false, file: false }
  const frame = (cab = false) => view.frame(physics, car, intent, cab, 1.6, 1 / hz)
  assert.equal(frame(), false)
  wear.strike(1, speed, -.9, front ? 1 : -1)
  return { car, physics, view, frame, intent, wear }
}

test('pressing the handle returns control of the view immediately', () => {
  const { frame, intent } = crash()
  for (let i = 0; i < 36; i++) frame()
  assert.ok(frame())
  intent.use = 'KeyE'
  assert.equal(frame(), false)
  intent.use = undefined
  assert.equal(frame(), false)
})

test('the lens shows the damaged wheel, gives control back immediately and never cuts twice', () => {
  for (const hz of [30, 60, 120]) for (const front of [true, false]) {
    const { view, frame, intent } = crash(hz, front)
    for (let i = 0; i < hz * .25; i++) assert.equal(frame(), false)
    for (let i = 0; i < hz; i++) frame()
    assert.ok(frame())
    assert.ok(view.eye.x < -3 && view.eye.z * (front ? 1 : -1) > 2)
    intent.y = 1
    assert.equal(frame(), false)
    intent.y = 0
    for (let i = 0; i < hz * 3; i++) assert.equal(frame(), false)
  }
})

test('wait for the spin, keep a blocked quarter view on the street side of the wall', () => {
  const { view, physics, frame, car } = crash()
  physics.world.createCollider(RAPIER.ColliderDesc.cuboid(9, 3, .3).setTranslation(0, 2, 2.4))
  physics.world.step()
  car.body.setAngvel({ x: 0, y: 3, z: 0 }, true)
  for (let i = 0; i < 55; i++) assert.equal(frame(), false)
  car.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  for (let i = 0; i < 95; i++) {
    assert.ok(frame())
    assert.ok(view.eye.z < 2 && view.eye.x < -3)
  }
  for (let i = 0; i < 20; i++) frame()
  assert.equal(frame(), false)
})

test('stay in the cab with one lost wheel, show the second break until the driver looks around', () => {
  const { frame, intent, view, wear } = crash()
  for (let i = 0; i < 80; i++) assert.equal(frame(true), false)
  wear.strike(3, 23, .9, -1)
  assert.equal(wear.missing, 2)
  intent.y = 1
  for (let i = 0; i < 162; i++) frame(true)
  assert.ok(frame(true) && view.eye.z < -2 && view.eye.x > 3)
  intent.lookX = .02
  assert.equal(frame(true), false)
  intent.lookX = 0
  assert.equal(frame(true), false)
})

test('show the most recent corner and a later rear impact even after the entire nose has folded', () => {
  const { frame, view, wear } = crash(60, true, 14)
  for (let i = 0; i < 60; i++) assert.equal(frame(), false)
  wear.strike(2, 13, .9, 1)
  assert.ok(wear.front.bias < 0 && !wear.missing)
  for (let i = 0; i < 80; i++) frame()
  assert.ok(frame() && view.eye.x > 3 && view.eye.z > 2)
  for (let i = 0; i < 80; i++) frame()
  assert.equal(frame(), false)
  wear.strike(5, 18, 0, -1)
  for (let i = 0; i < 80; i++) frame()
  assert.ok(frame() && view.eye.z < -2)
})

test('a disabled car can coast a long way and a passing body cannot cancel its shot', () => {
  const { frame, view, wear, car, physics } = crash()
  frame()
  wear.strike(2, 22, .9, 1)
  car.body.setLinvel({ x: 0, y: 0, z: 10 }, true)
  for (let i = 0; i < 200; i++) assert.equal(frame(), false)
  car.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
  assert.ok(frame())
  const p = view.eye.clone().lerp(view.at, .42)
  const passing = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, p.z))
  physics.world.createCollider(RAPIER.ColliderDesc.ball(.5), passing)
  physics.world.step()
  assert.ok(frame())
  passing.setEnabled(false)
  for (let i = 0; i < 160; i++) assert.ok(frame())
})

test('a lamp between two clear endpoints never makes the wreck shot flash on and off', () => {
  const { frame, view, wear, physics } = crash()
  frame()
  wear.strike(2, 22, .9, 1)
  physics.world.createCollider(RAPIER.ColliderDesc.cylinder(2, .11).setTranslation(4, 2, 2.1), physics.world.createRigidBody(RAPIER.RigidBodyDesc.fixed()))
  physics.world.step()
  for (let i = 0; i < 21; i++) frame()
  const eye = view.eye.clone()
  for (let i = 0; i < 210; i++) {
    assert.ok(frame(), 'cut away from the disabled car')
    assert.ok(eye.distanceTo(view.eye) < .16, 'jumped across the lamp')
    eye.copy(view.eye)
  }
})
