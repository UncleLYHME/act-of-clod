import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { closestFixture } from '../src/game/sitting.ts'
import { RAPIER, STEP, WALKABLE } from '../src/physics/physics.ts'
import { kerb } from '../src/world/city/avenues.ts'
import { POND } from '../src/world/city/duckpond.ts'
import { PAD } from '../src/world/city/waterworks.ts'
import { Parks } from '../src/world/city/parks.ts'
import { room } from './city-site.ts'

await RAPIER.init()

function walk(t: TestContext) {
  const site = room(t)
  const { s, fixtures, world } = site
  const park = new Parks(s)
  world.timestep = STEP
  world.step()
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / STEP); ++i) {
      fixtures.step(STEP)
      park.step(STEP)
      world.step()
    }
  }
  const action = (tip: string) => fixtures.all.find(f => f.machine?.tip === tip)!.machine!
  return { ...site, park, run, action }
}

test('all park furniture is out of the road and can be approached on foot', t => {
  const { fixtures, s, w, pos, world, park } = walk(t)
  const upright = new Quaternion(), body = new RAPIER.Capsule(.55, .312)
  for (const o of s.physics.things) {
    const p = o.home.p
    assert.ok(kerb(p.x, p.z) > 2.1, o.name + ' in the road at ' + JSON.stringify(p))
  }
  const misses: string[] = []
  for (const f of fixtures.all) {
    const yaw = f.entryYaw ?? f.yaw
    if (f.thing.name === 'Picnic table') assert.ok(Math.cos(f.yaw - yaw) < -.999)
    const dx = Math.sin(yaw), dz = Math.cos(yaw)
    let reached = false
    for (const shift of [0, .23, -.23, .46, -.46]) {
      pos.set(f.at.x + 1.08 * dx + shift * dz, .919, f.at.z + 1.08 * dz - shift * dx)
      if (park.covered(pos)) pos.y += .07
      if (world.intersectionWithShape(pos, upright, body, undefined, WALKABLE)) continue
      if (closestFixture(w, Math.atan2(f.at.x - pos.x, pos.z - f.at.z)) === f) { reached = true; break }
    }
    if (!reached) misses.push(f.thing.name + ' ' + JSON.stringify(f.at))
  }
  assert.deepEqual(misses, [])
  assert.equal(fixtures.all.filter(f => f.entryYaw != null).length, 60)
})

test('the frog is a walk-through arch with solid legs and a tap independent of the fountain', t => {
  const { action, world, park: { water }, guest, run } = walk(t)
  const { x, z } = PAD, p = new Vector3(x, .88, z)
  const body = new RAPIER.Capsule(.55, .315), hit = () => !!world.intersectionWithShape(p, new Quaternion(), body)
  assert.ok(!hit())
  p.x -= 1.82
  assert.ok(hit())
  p.set(x, .015, z)
  const m = action('Splash pad')
  assert.ok(water.spray(p, 1))
  m.use(guest)
  run(.55)
  assert.ok(!water.spray(p, 1) && !water.frog.jets.visible && water.rose.jets.visible)
  m.use(guest)
  run(.55)
  assert.ok(water.spray(p, 1))
  m.thing.loosen()
  run(.017)
  assert.ok(!water.spray(p, 1) && !water.frog.jets.visible)
  m.thing.reset()
  assert.ok(water.spray(p, 1) && water.frog.jets.visible)
  assert.ok(!water.spray(p.setY(2), 1))
})

test('the feeder brings the same birds round the island, leaves a dislodged duck alone, and resets', t => {
  const { action, run, guest, park: { lake }, eye, items, s } = walk(t)
  const m = action('Duck pond')
  eye.copy(m.at)
  const ducks = lake.birds.map(b => b.body)
  const distance = () => ducks.slice(1).map(b => {
    const p = b.body.translation()
    assert.ok(Math.hypot(p.x - POND.x, p.z - POND.z) > 5.25)
    return Math.hypot(p.x - POND.x, p.z - POND.z - 7.1)
  })
  run(3)
  ducks[0]!.loosen()
  m.use(guest)
  run(.6)
  assert.equal(items.filter(i => i.key === 'control-oats' && i.shown).length, 6)
  for (let i = 0; i < 32 && distance().some(d => d > 3.35); i++) run(.5)
  assert.ok(distance().every(d => d < 3.35))
  assert.equal(ducks[0]!.state, 'loose')
  run(4.1)
  assert.equal(m.verb, 'Feed ducks')
  assert.ok(items.every(i => i.key !== 'control-oats' || !i.shown))
  for (const o of s.physics.things) o.reset()
  assert.ok(ducks.every(b => !b.displaced && b.home.p.distanceTo(b.body.translation() as Vector3) < .001))
})
