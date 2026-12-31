import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { closestFixture } from '../src/game/sitting.ts'
import { RAPIER, WALKABLE } from '../src/physics/physics.ts'
import { farmersMarket, underCanvas } from '../src/world/city/farmers.ts'
import { room, signs } from './city-site.ts'

await RAPIER.init()
signs()

test('both cross aisles, the tent entries and the benches are clear', t => {
  const { s, fixtures, world, w, pos } = room(t)
  farmersMarket(s)
  world.step()
  const body = new RAPIER.Capsule(.55, .312), q = new Quaternion()
  const free = () => !world.intersectionWithShape(pos, q, body, undefined, WALKABLE)
  for (const z of [-35.25, -28.75]) for (let x = 237; x <= 259; x += .15) {
    pos.set(x, .89, z)
    assert.ok(free(), 'cross aisle at ' + JSON.stringify(pos))
  }
  assert.equal(fixtures.all.length, 15)
  for (const f of fixtures.all) {
    const yaw = f.entryYaw ?? f.yaw
    pos.set(f.at.x + Math.sin(yaw), .89, f.at.z + Math.cos(yaw))
    assert.ok(free(), 'no approach to ' + f.thing.name)
    assert.ok(closestFixture(w, -yaw) === f, 'no use prompt on ' + f.thing.name)
  }
  for (const x of [242.25, 253.75]) for (const z of [-38.5, -32, -25.5]) {
    assert.ok(underCanvas(new Vector3(x, 1.5, z)))
    assert.ok(!underCanvas(new Vector3(x, 4, z)))
    assert.ok(!underCanvas(new Vector3(x + 2.1, 3, z)))
  }
  assert.ok(!underCanvas(new Vector3(248, .88, -32)))
})
