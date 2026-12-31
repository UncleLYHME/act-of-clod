import assert from 'node:assert/strict'
import test from 'node:test'
import { Ragdoll } from '../src/actor/ragdoll.ts'
import { makeRng } from '../src/core/math.ts'
import { Itinerary } from '../src/game/itinerary.ts'
import { cell, Survey } from '../src/game/survey.ts'
import { Walker } from '../src/game/walker.ts'
import { groundAt } from '../src/life/pavement.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'
import type { Fuses } from '../src/world/bangs.ts'
import { reach } from '../src/world/city/extent.ts'
import { plantings } from '../src/world/city/greenway.ts'
import { hills } from '../src/world/city/range.ts'
import { ascent, fromPath, summit, terrain } from '../src/world/city/terrain.ts'
import { footing } from '../src/world/ground.ts'
import { STUDIO } from '../src/world/layout.ts'

await RAPIER.init()

test('footsteps and ground shadows agree with the welded mountain surfaces on both sides of each diagonal', () => {
  const geo = hills(), physics = new Physics()
  const { world } = physics
  new Thing(physics, { nature: 'fixed', at: [0, 0, 0], name: 'Range', cover: 'street', value: 1,
    shapes: [{ kind: 'mesh', geometry: geo, smooth: true }] })
  world.step()
  let n = 0
  const check = (x: number, z: number) => {
    const y = terrain(x, z)
    if (reach(x, z) >= .996 || y < .001) return
    const ray = new RAPIER.Ray({ x, y: 80, z }, { x: 0, y: -1, z: 0 })
    const contact = world.castRay(ray, 81, false)
    assert.ok(contact && Math.abs(80 - contact.timeOfImpact - y) < .001, 'height at ' + [x, z])
    assert.equal(footing(x, z), y)
    assert.equal(groundAt(x, z), y)
    const ceiling = STUDIO.wall + (STUDIO.top - STUDIO.wall) * Math.sqrt(1 - reach(x, z) ** 2)
    assert.ok(y < ceiling - 5)
    n++
  }
  const r = makeRng(415)
  for (let i = 0; i < 7200; i++) check(r.range(200, 1327), r.range(-484, 444))
  for (const [x, z] of ascent) check(x, z)
  assert.ok(n > 2000)
  for (const [x, z] of [[1098, -108], [968, 270], [200, 14], [552, -331], [0, 0]] as const)
    assert.equal(terrain(x, z), 0)
  world.free()
  geo.dispose()
})

test('the first steps back to town can climb an open hillside outside the street grid', t => {
  const geo = hills(), physics = new Physics()
  t.after(() => { physics.world.free(); geo.dispose() })
  new Thing(physics, { nature: 'fixed', at: [0, 0, 0], name: 'Range', cover: 'street', value: 1,
    shapes: [{ kind: 'mesh', geometry: geo, smooth: true }] })
  const walker = new Walker(physics, new Ragdoll(physics), () => 'gary', {} as Fuses)
  physics.world.step()
  const route = new Itinerary(new Survey([], walker.walkOut))
  // At these grades the centre of the upright capsule sits higher above
  // the ground than on a level street. Both nearest paths go uphill.
  for (const [x, z, u, v, east, south] of [
    [1290, -319, 1064, -114, 1288, -319],
    [1237, 207, 400, 13, 1236, 204],
  ] as const) {
    const at = { x, y: terrain(x, z) + 1.06, z }
    const first = route.find(at, { x: u, z: v }, 'walk', false)[0]
    assert.deepEqual(first, { x: east, z: south, by: 'walk' })
  }
})

test('the walking route winds through the forest and climbs to a level summit without any steps', () => {
  assert.equal(terrain(summit.x, summit.z), summit.top)
  assert.equal(terrain(summit.x + 2, summit.z - 2), summit.top)
  const survey = new Survey([]), itinerary = new Itinerary(survey)
  const trip = itinerary.find({ x: 1064, z: -114 }, summit, 'walk', false)
  assert.ok(trip.length > 0)
  assert.ok(trip.every(p => p.by === 'walk' && (p.x <= 1108 || fromPath(p.x, p.z) <= 2.3)))
  assert.equal(trip.at(-1)?.x, summit.x)
  assert.equal(trip.at(-1)?.z, summit.z)
  for (let i = 1; i < ascent.length; i++) {
    const [a, b] = ascent[i - 1]!, [x, z] = ascent[i]!
    const steps = Math.ceil(8 * Math.hypot(x - a, z - b))
    let h = terrain(a, b)
    for (let j = 1; j <= steps; j++) {
      const u = a + j / steps * (x - a), v = b + j / steps * (z - b)
      const level = terrain(u, v)
      assert.ok(level >= h - .005 && level - h < .05, 'grade at ' + [u, v])
      assert.ok(survey.foot[cell(Math.round(u), Math.round(v))])
      h = level
    }
  }
})

test('dense lower forests leave the trail and the snow line clear', () => {
  const plans = plantings()
  let north = 0, south = 0, east = 0
  for (const p of plans) {
    assert.ok(fromPath(p.x, p.z) >= 4.3)
    const y = terrain(p.x, p.z)
    if (!y) continue
    assert.ok(y < 39)
    const ceiling = STUDIO.wall + (STUDIO.top - STUDIO.wall) * Math.sqrt(1 - reach(p.x, p.z) ** 2)
    assert.ok(y + (y > 25 ? 9 : 17) < ceiling)
    if (p.x > 1108) east++
    else if (p.z < -336) north++
    else south++
  }
  assert.ok(east > 300 && north > 300 && south > 300)
})
