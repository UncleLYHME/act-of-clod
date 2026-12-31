import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { platforms, type CityStop } from '../src/game/city-stops.ts'
import type { Directions, Trail } from '../src/game/directions.ts'
import type { Guide } from '../src/game/guide.ts'
import { reachedPlatform, rides, trainRoute } from '../src/game/rail-guide.ts'
import { Headway } from '../src/world/transit/headway.ts'
import { BACK, CALL_OFFSET, grand, HIGH, lines, LOW, morrison, OFFSET, STAIR_INSET, STAIR_RUN, stationAt, twentieth, type Line } from '../src/world/transit/lines.ts'

const stop = (name: string, line?: Line) => platforms.find(p => p.name === name && (!line || p.platform!.line === line))!
const ankeny = stop('Ankeny')
const oldTown = stop('Old Town')
const eastMarket = stop('East Market')
const grandSquare = stop('Grand Square', morrison)
const pine = stop('Pine Park', twentieth)

function rider() {
  const at = new Vector3()
  let car: Line | undefined
  const trains = lines.map(line => ({ run: new Headway(line), aboard: () => line === car }))
  const run = (line: Line) => trains.find(t => t.run.line === line)!.run
  const town = { east: { transit: { trains } }, harbour: { ferry: { boat: { state: 'home' } } } }
  const g = { at, town } as unknown as Guide
  let walks = 0
  const nav = {
    follow(_at: Vector3, aim: Vector3): Trail {
      ++walks
      return { legs: [{ x: aim.x, z: aim.z, by: 'walk' }], aim, park: false, metres: 11 }
    },
  } as unknown as Directions
  const platform = (p: CityStop, offset = 0, lateral = 3) => {
    const { line, stop } = p.platform!
    const { x, z } = stationAt(line, stop, lateral, offset)
    car = undefined
    at.set(x, line.floor + .88, z)
  }
  const board = (p: CityStop, direction: -1 | 1, offset = 0) => {
    const { line, stop } = p.platform!
    platform(p, offset, 0)
    car = line
    const t = run(line)
    t.index = line.stops.indexOf(stop)
    t.position = stop.at
    t.direction = direction
    t.phase = 'boarding'
    return t
  }
  const leave = (p: CityStop, direction: -1 | 1) => {
    const train = board(p, direction)
    train.goal = train.index + direction
    train.phase = 'running'
    train.position += direction * 20
    if (train.line.across) at.x = train.position
    else at.z = train.position
    return train
  }
  return { at, run, platform, board, leave, trail: (to: CityStop) => trainRoute(g, to, nav), get walks() { return walks } }
}

test('all platform pairs use real termini and only change where the two lines meet', () => {
  const r = rider()
  for (const a of platforms) {
    r.platform(a)
    for (const b of platforms) {
      let here = a.platform!.stop
      const legs = rides(a, b)
      assert.ok(legs.length <= 3)
      for (const { line, start, end, board } of legs) {
        assert.equal(here.name, start.name)
        if (here !== start) assert.equal(here.change, line.name)
        assert.notEqual(start, end)
        assert.equal(board, line.stops.at(start.at > end.at ? 0 : -1))
        here = end
      }
      assert.equal(here.name, b.name)
      if (a === b) continue
      const trail = r.trail(b)!
      assert.ok(trail.metres > 0 && trail.rail?.hint, a.name + ' → ' + b.name)
      assert.equal(trail.rail?.tracks.length, legs.length)
      if (a.name === b.name) assert.match(trail.rail!.hint, /stairs/)
    }
  }
  assert.equal(r.walks, 0)
})

test('walk only to the correct first lift, including at an interchange', () => {
  const r = rider()
  r.at.set(20, .88, 14)
  const trip = r.trail(ankeny)!
  assert.equal(trip.aim, oldTown.front)
  assert.equal(trip.rail!.lift, oldTown)
  assert.deepEqual(trip.rail!.changes, ['Grand Square'])
  assert.match(trip.rail!.summary, /^From Old Town · Morrison toward East Woods → Grand Square · Grand toward North Quay → Ankeny$/)
  r.at.copy(grandSquare.front)
  assert.equal(r.trail(ankeny)!.rail!.lift, stop('Grand Square', grand))
  assert.equal(r.trail(grandSquare), null)
  assert.equal(r.trail(stop('Grand Square', grand)), null)
  assert.equal(r.walks, 2)
})

test('an arrival needs a step onto the correct platform, never the street, gate or a passing seat', () => {
  const r = rider()
  for (const p of platforms) {
    r.at.copy(p.front)
    assert.ok(!reachedPlatform(r.at, p))
    r.platform(p, 0, 1.19)
    assert.ok(!reachedPlatform(r.at, p))
    r.platform(p)
    for (const other of platforms) assert.equal(reachedPlatform(r.at, other), p === other)
    r.at.y += 1
    assert.ok(!reachedPlatform(r.at, p))
  }
})

test('wait for an already requested direction, board only through an open gate', () => {
  const r = rider(), train = r.run(grand)
  const square = stop('Grand Square', grand)
  r.platform(square)
  const start = r.trail(ankeny)!
  assert.match(start.rail!.hint, /Call the train to North Quay/)
  assert.equal(start.aim.z, square.platform!.stop.at - CALL_OFFSET)
  train.call(3, -1)
  assert.equal(r.trail(ankeny)!.rail!.hint, 'Wait for North Quay')
  for (let i = 0; i < 60 * 25 && train.phase !== 'opening'; ++i) train.step(1 / 60, 3, false, false)
  assert.equal(train.phase, 'opening')
  assert.equal(r.trail(ankeny)!.rail!.hint, 'Wait for North Quay')
  for (let i = 0; i < 60; ++i) train.step(1 / 60, 3, false, false)
  assert.equal(r.trail(ankeny)!.rail!.hint, 'Board for North Quay')
  train.call(3, 1)
  assert.match(r.trail(ankeny)!.rail!.hint, /Call the train to North Quay/)
})

// Bare feet, Spring Boots, and Nana's slippers and umbrella.
const jumps = [1, 1.85, 3.63, 4.46]

test('a jump above the platform keeps the next instruction without counting as an arrival', () => {
  const r = rider()
  for (const p of platforms) {
    for (const goal of [oldTown, pine, ankeny, grandSquare]) {
      if (goal === p) continue
      r.platform(p)
      const before = r.trail(goal)!
      for (const height of jumps) {
        r.at.y = p.platform!.line.floor + .88 + height
        assert.ok(!reachedPlatform(r.at, p))
        assert.deepEqual(r.trail(goal), before)
      }
    }
  }
  assert.equal(r.walks, 0)
})

test('a jump near either top landing keeps directions on the stairs in both directions', () => {
  const r = rider()
  for (const high of [stop('Grand Square', grand), pine]) {
    const low = stop(high.name, morrison)
    const along = STAIR_RUN - .86
    const y = LOW + (HIGH - LOW) * along / STAIR_RUN + .88
    const z = morrison.axis + low.platform!.stop.side * (BACK + along)
    for (const goal of [high, low]) {
      r.at.set(high.platform!.line.axis - STAIR_INSET, y, z)
      const before = r.trail(goal)!
      assert.match(before.rail!.hint, goal === high ? /^Up the stairs/ : /^Down the stairs/)
      for (const height of jumps) {
        r.at.y = y + height
        assert.deepEqual(r.trail(goal), before)
      }
    }
  }
  assert.equal(r.walks, 0)
})

test('crossing the last sill or landing over the pinned platform never routes to the street', () => {
  const r = rider()
  for (const goal of platforms) {
    const { line, stop } = goal.platform!
    for (const [offset, lateral, rise] of [[0, 1.19, 0], [0, 2, 3.63], [6.5, BACK - .4, 4.46]] as const) {
      r.platform(goal, offset, lateral)
      r.at.y += rise
      assert.ok(!reachedPlatform(r.at, goal))
      const trail = r.trail(goal)!
      assert.deepEqual(trail.aim, stationAt(line, stop, 2.96))
      assert.equal(trail.rail!.hint, 'Step onto the platform at ' + goal.name)
      assert.deepEqual(trail.rail!.tracks, [])
    }
    // Browsing the station you just stepped onto should give no new walk.
    r.platform(goal, 4)
    const preview = r.trail(goal)!
    assert.equal(preview.rail!.summary, 'You are at ' + goal.name)
    assert.equal(preview.metres, 0)
  }
  assert.equal(r.walks, 0)
})

test('riding, changing, and missing a stop recalculate the next instruction without street searches', () => {
  const r = rider()
  const a = r.leave(oldTown, 1)
  const trip = r.trail(ankeny)!
  assert.equal(trip.rail!.tracks[0]!.from, a.position)
  assert.equal(trip.rail!.hint, 'Ride to Grand Square')
  r.leave(eastMarket, 1)
  assert.equal(r.trail(ankeny)!.rail!.hint, 'Get off at Grand Square')
  r.board(grandSquare, 1)
  assert.match(r.trail(ankeny)!.rail!.hint, /Change for Grand/)
  r.leave(grandSquare, 1)
  assert.equal(r.trail(ankeny)!.rail!.hint, 'Get off at Sandy Exchange')
  r.board(stop('Sandy Exchange'), 1)
  assert.match(r.trail(ankeny)!.rail!.hint, /Step out · Call the train to Old Town/)
  r.leave(stop('Ladd’s Gardens'), 1)
  assert.equal(r.trail(pine)!.rail!.hint, 'Stay aboard · Return toward Flanders Heights')
  r.board(stop('Grant Street'), -1)
  assert.equal(r.trail(pine)!.rail!.hint, 'Ride to Pine Park')
  assert.equal(r.walks, 0)
})

test('arrows line up with a gate before crossing from a window seat or a call post', () => {
  const r = rider()
  r.board(eastMarket, 1, 1.69)
  assert.deepEqual(r.trail(eastMarket)!.aim, stationAt(morrison, eastMarket.platform!.stop, 0))
  r.board(eastMarket, 1)
  assert.deepEqual(r.trail(eastMarket)!.aim, stationAt(morrison, eastMarket.platform!.stop, 2.96))
  r.platform(eastMarket, -CALL_OFFSET)
  assert.deepEqual(r.trail(grandSquare)!.aim, stationAt(morrison, eastMarket.platform!.stop, 2.75))
  r.platform(eastMarket)
  assert.deepEqual(r.trail(grandSquare)!.aim, stationAt(morrison, eastMarket.platform!.stop, 0))
})

test('leave every lift through the opening before turning toward the departure posts or stairs', () => {
  const r = rider()
  for (const p of platforms) {
    const { line, stop } = p.platform!
    const offset = (line.across ? stop.lift.x : stop.lift.z) - stop.at
    for (const goal of [oldTown, ankeny, pine]) {
      if (p === goal) continue
      r.platform(p, offset, OFFSET)
      const route = r.trail(goal)!
      assert.equal(route.rail!.hint, 'Walk out onto the platform')
      assert.deepEqual(route.aim, stationAt(line, stop, 3, offset))
      r.platform(p, offset, 5)
      assert.deepEqual(r.trail(goal)!.aim, route.aim)
      r.platform(p, offset, 3)
      assert.notEqual(r.trail(goal)!.rail!.hint, route.rail!.hint)
    }
  }
  assert.equal(r.walks, 0)
})
