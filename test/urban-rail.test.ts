import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lots, overlaps, yard } from '../src/world/city/blocks.ts'
import { STREETS, RIVER } from '../src/world/city/avenues.ts'
import { Headway } from '../src/world/transit/headway.ts'
import { lines, morrison, shafts, stationAt } from '../src/world/transit/lines.ts'

test('stations meet their named streets and transfers, clearing every front garden', () => {
  const plots = lots.map(yard)
  for (const shaft of shafts)
    assert.ok(!plots.some(l => overlaps(shaft, l)), [shaft.x, shaft.z].join(' '))
  assert.ok(morrison.start < RIVER.x - 64 && morrison.end > 1032)
  for (const line of lines) {
    assert.ok(line.stops.length >= 5)
    for (const stop of line.stops) {
      const { x, z } = stationAt(line, stop, 0)
      assert.ok(STREETS.some(s => x >= s.x && x <= s.u && z >= s.z && z <= s.v), stop.name)
      if (stop.change) {
        const other = lines.find(l => l.name === stop.change)!
        const twin = other.stops.find(t => t.name === stop.name && t.change === line.name)!
        assert.ok(Math.hypot(stop.lift.x - twin.lift.x, stop.lift.z - twin.lift.z) < 15)
      }
    }
    if (!line.across) assert.ok(line.start < -270 && line.end >= 250)
  }
})

for (const hz of [30, 60, 120]) test('each train stops, opens, serves every platform both ways at ' + hz + ' Hz', () => {
  for (const line of lines) {
    const train = new Headway(line)
    const total = line.stops.length - 1, visits: number[] = []
    let last = 0
    for (let step = 0; step < 300 * hz && visits.length < 2 * total; step++) {
      const p = train.position, v = train.speed
      const event = train.step(1 / hz, -1, true, false)
      assert.ok(Math.abs(p - train.position) <= 25.001 / hz)
      assert.ok(Math.abs(train.speed - v) <= 7.51 / hz)
      if (train.door > 0) assert.equal(train.speed, 0)
      if (event !== 'arrive') continue
      visits.push(train.index)
      assert.equal(Math.abs(last - train.index), 1)
      assert.equal(train.position, train.here.at)
      assert.equal(train.speed, 0)
      assert.ok(train.next)
      last = train.index
    }
    assert.equal(visits.length, total * 2)
    assert.equal(visits.at(-1), 0)
  }
})

test('a request for an empty car behind it brakes, reverses and holds for a passenger', () => {
  for (const line of lines) {
    const train = new Headway(line)
    for (let i = 0; i < 600; i++) train.step(1 / 60, -1, false, false)
    assert.ok(train.speed > 0)
    const start = train.speed
    train.step(1 / 60, 0, false, false)
    assert.ok(train.speed >= start - .126)
    for (let i = 0; i < 30 * 60; i++) train.step(1 / 60, 0, false, false)
    assert.equal(train.phase, 'boarding')
    assert.equal(train.index, 0)
    assert.equal(train.door, 1)
    for (let i = 0; i < 800; i++) train.step(1 / 60, 0, false, true)
    assert.equal(train.door, 1)
    for (let i = 0; i < 800 && train.door > .65; i++) train.step(1 / 60, -1, true, false)
    assert.equal(train.phase, 'closing')
    for (let i = 0; i < 60; i++) train.step(1 / 60, 0, false, true)
    assert.equal(train.door, 1)
    train.reset()
    assert.equal(train.index, 0)
  }
})

test('direction button at a middle stop changes the next departure, never a moving or occupied train', () => {
  const train = new Headway(morrison)
  train.call(3, -1)
  for (let i = 0; i < 30 * 60; i++) train.step(1 / 60, 3, false, false)
  assert.equal(train.index, 3)
  assert.equal(train.direction, -1)
  train.call(3, 1)
  assert.equal(train.next, morrison.stops[4])
  for (let i = 0; i < 7 * 60; i++) train.step(1 / 60, -1, true, false)
  train.call(1)
  assert.equal(train.next, morrison.stops[4])
})

test('returning during the closing chime reopens both gates, even with no rider yet', () => {
  const t = new Headway(morrison)
  for (let i = 0; i < 342; i++) t.step(1 / 60, -1, false, false)
  assert.equal(t.phase, 'closing')
  assert.ok(t.door > 0 && t.door < 1)
  for (let i = 0; i < 400; i++) t.step(1 / 60, 0, false, false)
  assert.equal(t.phase, 'boarding')
  assert.equal(t.door, 1)
  assert.equal(t.position, morrison.stops[0]!.at)
  t.call(0, -1)
  assert.equal(t.direction, 1)
})

test('a changed request near an end stop never runs an express past the buffers', () => {
  for (const line of lines) for (const hz of [30, 60, 120]) {
    const t = new Headway(line), end = line.stops.length - 1
    t.call(end)
    let diverted = false
    for (let n = 0; n < hz * 65; n++) {
      if (!diverted && t.position > line.stops[end]!.at - 36) {
        t.call(end - 1, -1)
        diverted = true
      }
      t.step(1 / hz, diverted ? end - 1 : end, false, false)
      assert.ok(t.position >= line.start + 10.39 && t.position <= line.end - 10.39)
    }
    assert.equal(t.index, end - 1)
    assert.equal(t.door, 1)
    assert.equal(t.direction, -1)
  }
})
