import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { ClaimView } from '../src/game/claim-view.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'
import { carSpec } from '../src/world/vehicles.ts'
import { reach, STUDIO } from '../src/world/layout.ts'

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
  at.set(STUDIO.rx - 1, 1, STUDIO.z)
  lens.copy(at).setX(STUDIO.rx)
  const edge = new ClaimView(physics)
  edge.frame(at, lens, 1 / 60, true)
  assert.ok(reach(edge.eye.x, edge.eye.z) <= .965)
  assert.ok(edge.eye.distanceTo(at) > 4)
})
