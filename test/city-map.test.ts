import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSave } from '../src/core/save.ts'
import { directory, sectionOf, subheading } from '../src/game/city-index.ts'
import { buildings, garages, highlights, nearestFuel, nearestGarage, platforms, stations } from '../src/game/city-stops.ts'
import { trainAdvice } from '../src/game/rail-guide.ts'
import { Directions } from '../src/game/directions.ts'
import { Guide } from '../src/game/guide.ts'
import { cell, Survey } from '../src/game/survey.ts'
import { hitPin, pins } from '../src/ui/city-pins.ts'
import { gap, lots, tradeName } from '../src/world/city/blocks.ts'
import { venues } from '../src/world/city/venues.ts'
import { originalGarage, workshops } from '../src/world/garage/locations.ts'
import { Garages } from '../src/world/garage/network.ts'
import { lines } from '../src/world/transit/lines.ts'
import type { Town } from '../src/world/town.ts'

function book() {
  const pumps = Array.from({ length: 12 }, () => ({ open: true }))
  const bays = [originalGarage, ...workshops].map(place => ({ place }))
  const job = { destinationFor: () => ({ x: 1, z: 1 }) }
  const town = { station: pumps[0], stations: pumps, garages: { bays, nearest: Garages.prototype.nearest },
    districts: { post: job, ices: job, taxi: job } }
  const g = new Guide(town as unknown as Town, parseSave('{}'))
  return { g, pumps }
}

test('one address per ground floor, searchable by its sign, with a door in front of the building', () => {
  const { g } = book()
  const all = directory(g, 'Buildings')
  assert.equal(all.length, lots.length + venues.length)
  assert.equal(all.length, 674)
  assert.equal(new Set(all.map(subheading)).size, all.length)
  assert.equal(new Set(buildings.map(b => b.listing?.room)).size, all.length)
  for (const b of buildings) {
    const l = b.listing!, { x, z } = b.front
    const offset = gap(l.room, x, z)
    assert.ok(offset > .39 && offset < .66)
    assert.ok((x - l.room.x) * l.room.sin + (z - l.room.z) * l.room.cos > l.room.d / 2)
    assert.equal(b.name, 'variant' in l.room ? tradeName(l.room as typeof lots[number]) : l.name)
    assert.equal(directory(g, 'Explore', l.address)[0], b, l.address)
  }
})

test('search crosses the tabs, tolerates punctuation and sorts exact matches first', () => {
  const { g } = book()
  const find = (s: string) => directory(g, 'Jobs', s)
  const library = find('632 ALDER')[0]!
  assert.equal(library.name, 'Alder Street Library')
  assert.equal(find('alder STReET library')[0], library)
  assert.deepEqual(find('2 2nd').map(subheading), ['2 2nd'])
  assert.ok(find('books').includes(library))
  assert.equal(find('bookstore').length, lots.filter(l => l.use === 'shop' && l.variant === 2).length)
  assert.ok(find('café').length > 4)
  assert.deepEqual(find('Ladds gardens'), find('Ladd’s gardens'))
  assert.equal(find('gas').length, 12)
  assert.equal(find('mechanic').length, 11)
  assert.equal(find('train').filter(s => 'platform' in s).length, 20)
  assert.equal(find('garden halt')[0], g.places.find(p => p.symbol === 'train'))
  assert.equal(find('clock tower')[0], g.lookout)
  assert.deepEqual(find('not-a-real-address'), [])
  assert.equal(sectionOf(library), 'Explore')
  assert.equal(sectionOf(find('bookstore')[0]!), 'Buildings')
  assert.deepEqual(directory(g, 'Jobs').map(p => !p.building && p.symbol).sort(), ['ices', 'post', 'taxi'])
})

test('the two interchanges connect every platform in both directions without phantom changes', () => {
  assert.equal(platforms.length, 20)
  assert.equal(new Set(platforms.map(p => p.name)).size, 18)
  for (const line of lines) for (const stop of line.stops) {
    const a = platforms.find(p => p.platform?.stop === stop)!
    assert.equal(a.platform!.line, line)
    assert.equal(sectionOf(a), 'Trains')
    assert.ok(Math.abs(Math.hypot(a.front.x - stop.lift.x, a.front.z - stop.lift.z) - 1.96) < .001)
    for (const b of platforms) {
      const text = trainAdvice(b, a)
      if (a === b) assert.equal(text, undefined)
      else if (a.name === b.name) assert.match(text!, /stairs/)
      else assert.ok(text?.includes(b.name), a.name + ' → ' + b.name + ' ' + text)
    }
  }
  const stop = (name: string, line?: string) => platforms.find(s => s.name === name && (!line || s.platform!.line.name === line))!
  assert.equal(trainAdvice(stop('Grand Square', 'Grand'), stop('Old Town')), 'Morrison toward East Woods → Grand Square')
  assert.equal(trainAdvice(stop('Port Excess'), stop('Grand Square', 'Morrison')), 'Grand toward Division → Port Excess')
  assert.equal(trainAdvice(stop('North Quay'), stop('Grant Street')),
    'Twentieth toward Flanders Heights → Pine Park · Morrison toward Old Town → Grand Square · Grand toward North Quay')
})

test('fuel and repair shortcuts match each physical location, skip closed pumps and respect the river', () => {
  const { g, pumps } = book()
  assert.equal(directory(g, 'Services').length, 24)
  for (const a of stations) {
    g.at.copy(a.front)
    assert.equal(nearestFuel(g), a)
    assert.equal(sectionOf(a), 'Services')
    assert.ok(g.available(a))
    pumps[a.pumpIndex!]!.open = false
    assert.ok(!g.available(a))
    assert.notEqual(nearestFuel(g), a)
    pumps[a.pumpIndex!]!.open = true
  }
  for (const a of garages) {
    g.at.copy(a.front)
    assert.equal(nearestGarage(g), a)
    g.pin(a)
    assert.equal(g.driveUp, true)
  }
  g.at.set(105, 1, -221)
  assert.equal(nearestGarage(g), g.garage)
  assert.equal(nearestFuel(g), g.fuel)
  assert.ok(g.available(g.fuel))
  pumps[0]!.open = false
  assert.equal(g.available(g.fuel), false)
})

test('a pin stays put without searching the street grid below a moving train', () => {
  const { g } = book()
  const train = { aboard: () => aboard }
  let aboard = false, searches = 0
  Object.assign(g.town, { east: { transit: { trains: [train] } }, harbour: { ferry: { boat: { state: 'home' } } } })
  Object.assign(g, { directions: { reset() {}, follow() { ++searches; return null } } })
  const library = directory(g, 'Buildings', '632 Alder')[0]!
  g.pin(library)
  g.at.set(102, .88, 19)
  void g.trail
  aboard = true
  for (let x = 102; x < 239; x += 2) {
    g.at.set(x, 9.33, 14)
    void g.trail
  }
  aboard = false
  g.at.set(239, .88, 8)
  void g.trail
  assert.equal(g.target, library)
  assert.equal(searches, 2)
})

test('a service pin paints just its own driveway, including the half-metre sites', () => {
  const survey = new Survey([]), directions = new Directions(survey)
  const start = { x: 70, z: 14 }
  const first = directions.follow(start, stations[0]!.front, 'drive', true)!
  const saved = structuredClone(first)
  const all = [...stations, ...garages]
  for (const stop of all) {
    const { x, z } = stop.front
    const costs = survey.roadTo(stop.front)
    const i = cell(x, Math.round(z))
    assert.equal(survey.road[i], 45)
    assert.equal(costs[i], 10)
    for (const b of all) if (b !== stop) assert.equal(costs[cell(b.front.x, Math.round(b.front.z))], 45)
    const trip = directions.preview().follow(start, stop.front, 'drive', true)!
    assert.ok(trip.legs.every(p => p.by === 'drive'))
    const end = trip.legs.at(-1)!
    assert.ok(Math.hypot(end.x - x, end.z - z) <= .51)
  }
  assert.equal(survey.roadTo(start), survey.road)
  assert.deepEqual(directions.follow(start, stations[0]!.front, 'drive', true), saved)
})

test('each service, platform and attraction can be picked where the map draws it, even on a small screen', () => {
  const { g } = book()
  for (const [w, h] of [[700, 440], [270, 110], [183, 160], [300, 170], [500, 210]] as const) {
    for (const tab of ['Explore', 'Trains', 'Services'] as const) {
      const train = tab === 'Trains'
      const f = { w, h, x: train ? 568 : 600, z: train ? -14 : -20, scale: Math.min(w / 1535, h / 982) * (train ? 1.37 : 1) }
      const all = directory(g, tab), marks = pins(f, g, all, tab, false)
      assert.equal(marks.length, all.length)
      for (const m of marks) assert.equal(hitPin(marks, f, m.x, m.y), m.stop)
    }
  }
  assert.equal(highlights.length, 19)
  const f = { w: 310, h: 180, x: 0, z: 0, scale: 2.65 }
  for (const b of buildings) {
    const { x, z } = b.listing!.room
    f.x = x
    f.z = z
    const marks = pins(f, g, buildings, 'Buildings', false)
    assert.equal(hitPin(marks, f, f.w / 2, f.h / 2), b)
    f.x = b.front.x
    f.z = b.front.z
    const single = pins(f, g, [b], 'Explore', true)
    assert.equal(hitPin(single, f, f.w / 2, f.h / 2), b)
    assert.equal(hitPin(single, f, f.w / 2 + (x - f.x) * f.scale, f.h / 2 + (z - f.z) * f.scale), b)
  }
})
