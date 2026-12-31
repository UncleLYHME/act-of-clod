import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Directions } from '../src/game/directions.ts'
import { Itinerary } from '../src/game/itinerary.ts'
import { cell, Survey } from '../src/game/survey.ts'
import type { Thing } from '../src/physics/thing.ts'
import { NORTH, SOUTH, shallows } from '../src/world/harbour/chart.ts'

const street = { x: 6, z: 38 }, garden = { x: 38, z: 36 }
const plan = new Survey([])
const shop = {
  name: 'Suits You', number: 18, front: { x: 9.15, y: 1.6, z: 40.5 }, rear: { x: 22.85, y: 1.6, z: 40.5 },
  open: () => true,
}

test('a shortcut uses the right entrance, in either direction, until the hall is destroyed', () => {
  let standing = true
  const d = new Directions(plan, [{ ...shop, open: () => standing }])
  const there = d.follow(street, garden, 'walk', true)!
  assert.equal(there.via?.entry, shop.front)
  assert.equal(there.via?.exit, shop.rear)
  assert.ok(there.metres < 40)
  assert.equal(d.follow(street, garden, 'walk', true), there)
  const back = d.follow(garden, street, 'walk', true)!
  assert.equal(back.via?.entry, shop.rear)
  assert.equal(back.via?.exit, shop.front)
  standing = false
  const around = d.follow(garden, street, 'walk', true)!
  assert.equal(around.via, undefined)
  assert.ok(around.metres > 90)
  assert.ok(around.legs.some(p => p.z < -3))
})

test('the compass keeps pointing into the lobby while the walker crosses the sill', () => {
  const d = new Directions(plan, [shop])
  d.follow(street, garden, 'walk', true)
  for (let x = 8; x < 9.7; x += .05) {
    const p = { x, z: 40.5 }
    assert.ok(d.follow(p, garden, 'walk', true)!.aim.x > x)
  }
})

test('previewing another trip leaves the active shortcut and compass alone', () => {
  const d = new Directions(plan, [shop])
  const pinned = d.follow(street, garden, 'walk', true)!
  const aim = { ...pinned.aim }
  for (const by of ['walk', 'park'] as const) {
    const end = { x: 0, z: NORTH - 6 }
    const trip = d.preview().follow(street, end, by, true)
    const actual = new Directions(plan, [shop]).follow(street, end, by, true)
    assert.ok(trip?.legs.some(l => l.by === 'ferry'))
    assert.deepEqual(trip, actual)
    assert.equal(d.via?.entry, shop.front)
    assert.equal(d.follow(street, garden, 'walk', true), pinned)
    assert.deepEqual(pinned.aim, aim)
  }
})

test('the ferry only joins the two landings, and sinking it reroutes along dry ground', () => {
  const d = new Directions(plan)
  const p = { x: 0, z: SOUTH + 12 }, q = { x: 0, z: NORTH - 6 }
  const ride = d.follow(p, q, 'walk', true)!
  assert.deepEqual(ride.legs.filter(p => p.by === 'ferry'), [{ x: 0, z: NORTH - 1, by: 'ferry' }])
  const detour = d.follow(p, q, 'walk', false)!
  assert.ok(detour.metres > ride.metres + 40)
  let a = p
  for (const b of detour.legs) {
    assert.equal(b.by, 'walk')
    for (let t = 0; t <= 1; t += .01) {
      assert.ok(!shallows(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t))
    }
    a = b
  }
  assert.equal(d.follow({ x: -11, z: -174 }, q, 'walk', false), null)
})

test('a driver can park once, walk through a shop or board the ferry, never drive through one', () => {
  const computer = new Itinerary(plan, [shop])
  const across = computer.find(street, { x: 0, z: -207 }, 'park', true)
  const leave = across.findIndex(l => l.by === 'walk')
  assert.ok(leave > 0)
  assert.ok(across.slice(leave).every(l => l.by !== 'drive'))
  assert.ok(across.some(l => l.by === 'ferry'))
  assert.ok(computer.find(street, garden, 'drive', true).every(l => l.by === 'drive'))
  assert.deepEqual(computer.find(street, { x: 0, z: -207 }, 'drive', true), [])
  assert.equal(new Directions(plan, [shop]).follow(street, garden, 'park', true)?.park, true)
})

test('a slight shift in the bay still points into the lane and rejoins it before the next block', () => {
  const parked = { spec: { nature: 'loose', at: [4, .68, 38], shapes: [{ kind: 'box', half: [.89, .42, 1.75] }] } } as unknown as Thing
  const plan = new Survey([parked])
  assert.equal(plan.road[cell(4, 38)], 0)
  const d = new Directions(plan, [shop])
  for (const x of [3.9999, 4.0001]) {
    d.reset()
    const { aim } = d.follow({ x, z: 38 }, { x: 0, z: -88 }, 'park', true)!
    assert.ok(aim.x < 2 && aim.z < 36 && aim.z > 28)
    assert.ok(d.follow({ x, z: 38 }, garden, 'park', true)?.park)
  }
})

test('a missed turn starts a new route from the current side of the block', () => {
  const d = new Directions(plan)
  const stop = { x: 38, z: 36 }
  assert.ok(d.follow(street, stop, 'walk', false)!.metres > 90)
  const around = d.follow({ x: 31, z: 36 }, stop, 'walk', false)!
  assert.equal(around.metres, 7)
  assert.ok(around.aim.x > 31)
  assert.equal(d.follow({ x: 31, z: 36 }, { x: 41, z: 36 }, 'walk', false)?.metres, 10)
})

test('a walker behind a wall takes the nearest clear way back to the street grid', () => {
  const at = { x: 350, y: .94, z: 13 }, to = { x: 381, z: 13 }
  let checks = 0
  const map = new Survey([], (origin, p) => {
    ++checks
    assert.equal(origin, at)
    return p.x < origin.x
  })
  // Leave an unmapped gap around the player. The pavement over the
  // wall is two metres east, but the alley leads three metres west.
  for (let x = 348; x <= 351; ++x) for (let z = 8; z <= 18; ++z) map.foot[cell(x, z)] = 0
  const nav = new Directions(map)
  assert.deepEqual(nav.preview().follow(at, to, 'walk', false)?.aim, { x: 347, z: 13, by: 'walk' })
  assert.ok(checks > 0)
  checks = 0
  assert.ok(nav.follow(at, to, 'drive', false))
  assert.ok(nav.follow({ x: 353, z: 13 }, to, 'walk', false))
  assert.equal(checks, 0, 'only a walk from outside the grid needs clearance probes')
})

test('directions clear the feet of sloping supports and pass beneath the high ends', () => {
  // A timber rises six metres and leans four. Turn one at the body
  // and the other at the fixture, with their feet pointing outwards.
  const brace = (x: number, ry: number, local: number, side: number) => ({
    spec: { nature: 'bolted', at: [x, 3, 95], ry, shapes: [
      { kind: 'box', half: [.07, Math.hypot(3, 2), .07], rx: side * Math.atan2(2, 3), ry: local },
    ] },
  }) as unknown as Thing
  const survey = new Survey([brace(18, Math.PI / 2, 0, 1), brace(28, 0, Math.PI / 2, -1)])
  for (const [foot, head] of [[16, 20], [30, 26]] as const) {
    assert.equal(survey.foot[cell(foot, 95)], 0)
    assert.equal(survey.road[cell(foot, 95)], 0)
    assert.ok(survey.foot[cell(head, 95)] && survey.road[cell(head, 95)])
  }
})
