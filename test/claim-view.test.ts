import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { ClaimView } from '../src/game/claim-view.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'
import { carSpec } from '../src/world/vehicles.ts'
import { STUDIO } from '../src/world/layout.ts'
import { LENGTH, reach } from '../src/world/city/extent.ts'

await RAPIER.init()

test('the receipt leaves room for a claimant against a shop under an awning', () => {
  const physics = new Physics(), { world } = physics
  world.createCollider(RAPIER.ColliderDesc.cuboid(8, 4, .15).setTranslation(0, 3, .75))
  world.createCollider(RAPIER.ColliderDesc.cuboid(8, .15, 8).setTranslation(0, 3.2, 0))
  world.step()
  const at = new Vector3(0, 1, 0)
  for (const hz of [30, 60, 120]) {
    const view = new ClaimView(physics), lens = new Vector3(0, 1.6, .36)
    for (let i = 0; i < hz * 8; i++) {
      view.frame(at, lens, 1 / hz, false)
      if (i) assert.ok(view.eye.distanceTo(lens) < .04, 'cut during the pan')
      lens.copy(view.eye)
      assert.ok(lens.distanceTo(at) > 4 && lens.z < .4 && lens.y < 3)
    }
  }
})

test('a shop pillar that misses the centre of the shot cannot hide a shoulder beside the bill', () => {
  const physics = new Physics(), { world } = physics
  // The middle ray is clear. A person lying across the pavement is wider than that.
  world.createCollider(RAPIER.ColliderDesc.cuboid(.11, 2, .15).setTranslation(.48, 2, 1.3))
  world.step()
  const at = new Vector3(0, .32, 0), lens = new Vector3(0, 2, 6), view = new ClaimView(physics)
  const shoulder = new Vector3(.59, .32, 0)
  for (let i = 0; i < 180; ++i) {
    view.frame(at, lens, 1 / 60, false)
    lens.copy(view.eye)
    const ray = new RAPIER.Ray(shoulder, lens.clone().sub(shoulder))
    assert.equal(world.castRay(ray, 1, true), null, 'a pillar crossed the portrait')
    assert.ok(lens.distanceTo(at) > 4)
  }
})

test('choose a shot around fallen props without cutting when one rolls past', () => {
  const physics = new Physics(), { world } = physics
  const pin = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, .9, 1.3))
  world.createCollider(RAPIER.ColliderDesc.cuboid(.27, .78, .27), pin)
  world.step()
  const view = new ClaimView(physics), at = new Vector3(0, .32, 0), lens = new Vector3(0, 3, 6)
  view.frame(at, lens, 1 / 60, true)
  const ray = new RAPIER.Ray(at, view.eye.clone().sub(at))
  assert.equal(world.castRay(ray, 1, true), null, 'pin in the opening shot')
  lens.copy(view.eye)
  pin.setTranslation(at.clone().lerp(lens, .35), true)
  world.step()
  view.frame(at, lens, 1 / 60, true)
  assert.ok(lens.equals(view.eye))
})

test('a loose table above the claimant cannot mask a wall on the incoming side', () => {
  const physics = new Physics(), { world } = physics
  const table = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, .85, 0))
  world.createCollider(RAPIER.ColliderDesc.cuboid(1, .05, 1), table)
  world.createCollider(RAPIER.ColliderDesc.cuboid(6, 4, .12).setTranslation(0, 2, 1))
  world.step()
  const view = new ClaimView(physics), at = new Vector3(0, .32, 0)
  view.frame(at, new Vector3(0, 2, 6), 1 / 60, true)
  assert.ok(view.eye.distanceTo(at) > 4 && view.eye.z < 1)
})

test('sliding alongside a kerb does not cut away from a clear shot', () => {
  const physics = new Physics(), { world } = physics
  world.createCollider(RAPIER.ColliderDesc.cuboid(6, .07, 1).setTranslation(0, .07, 1))
  world.step()
  const view = new ClaimView(physics), at = new Vector3(0, .3, -1.5)
  view.frame(at, new Vector3(0, 2, 6), 1 / 60, true)
  const bearing = view.eye.clone().sub(view.focus)
  for (let i = 0; i < 60; ++i) {
    at.z += .01
    view.frame(at, view.eye, 1 / 60, true)
    assert.ok(view.eye.clone().sub(view.focus).distanceTo(bearing) < .001)
  }
})

test('filing while still airborne keeps the claimant in view even at full speed', () => {
  const physics = new Physics()
  for (const hz of [30, 60, 120]) {
    const view = new ClaimView(physics), lens = new Vector3(-20, 18, 5), at = new Vector3(-20, 16, 0)
    for (let i = 0; i < hz; i++) {
      at.x += 45 / hz
      view.frame(at, lens, 1 / hz, false)
      assert.ok(view.focus.distanceTo(at) < .25, 'the camera lost the claimant')
      lens.copy(view.eye)
    }
  }
})

test('a cramped spot uses the cutaway without hunting for another shot every frame', () => {
  const physics = new Physics(), { world } = physics
  for (const sign of [-1, 1]) {
    world.createCollider(RAPIER.ColliderDesc.cuboid(3, 3, .12).setTranslation(0, 2, sign))
    world.createCollider(RAPIER.ColliderDesc.cuboid(.12, 3, 3).setTranslation(sign, 2, 0))
  }
  world.createCollider(RAPIER.ColliderDesc.cuboid(4, .1, 4).setTranslation(0, 2.1, 0))
  world.step()
  const at = new Vector3(0, 1, 0), lens = new Vector3(0, 1.5, .6), view = new ClaimView(physics)
  view.frame(at, lens, 1 / 60, false)
  lens.copy(view.eye)
  let casts = 0
  const cast = world.castShape.bind(world)
  world.castShape = (...args) => { casts++; return cast(...args) }
  for (let i = 0; i < 90; i++) {
    view.frame(at, lens, 1 / 60, false)
    assert.ok(lens.distanceTo(view.eye) < .001)
  }
  assert.ok(casts <= 180, casts + ' probes while stationary')
})

test('calm keeps a stationary view of the driver side, inside the studio', () => {
  const physics = new Physics(), car = new Thing(physics, carSpec([0, 0, 0], 0, 0xb08088))
  physics.add(car)
  car.sync()
  physics.world.step()
  const at = new Vector3(0, 1, 0), lens = new Vector3(0, 3, -7), view = new ClaimView(physics, car)
  view.frame(at, lens, 1 / 60, true)
  assert.ok(view.eye.z > 2 && view.eye.x < -3)
  lens.copy(view.eye)
  for (let i = 0; i < 180; i++) view.frame(at, lens, 1 / 60, true)
  assert.ok(lens.equals(view.eye))
  at.set(LENGTH + STUDIO.rx - 1, 1, STUDIO.z)
  lens.copy(at).setX(LENGTH + STUDIO.rx)
  const edge = new ClaimView(physics)
  edge.frame(at, lens, 1 / 60, true)
  assert.ok(reach(edge.eye.x, edge.eye.z) <= .965)
  assert.ok(edge.eye.distanceTo(at) > 4)
})
