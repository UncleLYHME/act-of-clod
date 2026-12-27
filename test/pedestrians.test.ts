import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { makeRng } from '../src/core/math.ts'
import { Actor } from '../src/life/actor.ts'
import { Crowd } from '../src/life/crowd.ts'
import { Walker } from '../src/life/walker.ts'
import { Physics, RAPIER, STEP } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import type { Site } from '../src/world/context.ts'
import { vanSpec } from '../src/world/vehicles.ts'

await RAPIER.init()

function street(distance: number, x = .4) {
  const physics = new Physics()
  const add = (spec: ThingSpec) => {
    const t = new Thing(physics, spec)
    physics.add(t)
    return t
  }
  const site = { physics, eye: new THREE.Vector3(0, 2, distance), rng: makeRng(4), add } as unknown as Site
  const actor = new Actor(site, new Crowd(new THREE.Scene(), 1, { shadow: false, far: 130 }), { indoors: false })
  actor.cast(actor.who, new THREE.Vector3(x, .88, -2.42), 0, 'Commuter')
  return { physics, actor, feet: new Walker(site, actor), add }
}

test('a distant runner moves at the same speed in the physics world as on screen', () => {
  const { physics, actor } = street(60)
  physics.world.timestep = STEP
  for (let i = 0; i < 16; i++) {
    const before = actor.thing.body.translation().z
    actor.stride(6 * STEP)
    actor.place(STEP)
    physics.world.step()
    const speed = (actor.thing.body.translation().z - before) / STEP
    assert.ok(Math.abs(speed - 6) < .001, `runner moved at ${speed} m/s`)
  }
})

test('a pedestrian trying to reach a point behind a bumper cannot push the van along the road', () => {
  for (const distance of [5, 60]) for (const x of [.4, 1.1]) {
    const { physics, feet, actor, add } = street(distance, x)
    add({ name: 'Road', cover: 'street', nature: 'fixed', value: 0, at: [0, -1, 0], shapes: [{ kind: 'box', half: [10, 1, 10] }] })
    const spec = vanSpec([0, 0, 0], 0, { name: 'Van', color: 0x4f8f9f, band: 0xf0e2c0, value: 1500 })
    spec.axles!.parked = true
    const van = add({ ...spec, shapes: [...spec.shapes, ...spec.axles!.contacts] })
    physics.meet()
    let fastest = 0
    for (let i = 0; i < 80; i++) {
      physics.step(STEP, 1, { steps: 1, tidy: false }, h => { feet.go(x, -1.82, 6, 'flee', h) }, () => {})
      fastest = Math.max(fastest, Math.abs(van.body.linvel().z))
    }
    assert.ok(fastest < .1, `van reached ${fastest} m/s`)
    const gap = Math.hypot(Math.max(0, x - .97), Math.max(0, -actor.at.z - 1.9))
    assert.ok(actor.at.z > -2.4 && gap >= .27, `missed the bumper at ${actor.at.z} m`)
    for (let i = 0; i < 120; i++) {
      physics.step(STEP, 1, { steps: 1, tidy: false }, h => { feet.go(x, -5, 4, 'walk', h) }, () => {})
    }
    assert.ok(actor.at.z < -4, 'stuck against the van')
  }
})
