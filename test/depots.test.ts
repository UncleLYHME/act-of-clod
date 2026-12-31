import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { forecourt, besidePump } from '../src/game/fuel-stop.ts'
import { RAPIER } from '../src/physics/physics.ts'
import { STREETS } from '../src/world/city/avenues.ts'
import { lots, overlaps, pavement, yard } from '../src/world/city/blocks.ts'
import { depots } from '../src/world/fuel/locations.ts'
import { Station } from '../src/world/fuel/station.ts'
import { room, signs } from './city-site.ts'

await RAPIER.init()
signs()

test('each east bank station keeps two street approaches clear of doors and gardens', () => {
  for (const place of depots) {
    const pad = { ...place, w: 19.1, d: 19.4, cos: 1, sin: 0 }
    const lane = { ...pad, w: 4.46, d: 35 }
    assert.ok(!lots.some(l => overlaps(pad, yard(l)) || overlaps(lane, yard(l))), place.name)
    assert.ok(!STREETS.some(s => overlaps(pad, pavement(s))), place.name)
    const streets = STREETS.filter(s => s.dz === 0 && s.x < pad.x && pad.x < s.u && Math.abs(s.z - pad.z) <= 18)
    assert.ok(streets.some(s => s.z < pad.z) && streets.some(s => s.z > pad.z), place.name)
  }
})

test('the station owns its own wet pavement, flames, sale and canopy even when pump numbers match', t => {
  const { s, w, world, pos } = room(t)
  Object.assign(s, { board: () => {} })
  const first = new Station(s)
  const stations = [first, ...depots.map(d => new Station(s, d, first.pocket))]
  Object.assign(w.town, { stations, parked: [], life: { traffic: { drivers: [] } } })
  world.step()
  for (const [i, station] of stations.entries()) {
    const { place, trail } = station
    const ground = i === 0 ? .14 : 0
    pos.set(place.x, .88 + ground, place.z)
    assert.equal(forecourt(w), station)
    assert.ok(station.underCover(pos))
    const patch = new Vector3(place.x, 0, place.z)
    assert.ok(trail.pour(pos, patch, .3))
    assert.equal(trail.near(pos)?.at.y, ground + .027)
    for (const other of stations) if (station !== other) assert.ok(!other.trail.near(pos))
    trail.draw()
    for (const p of station.pumps) {
      pos.copy(p.rack)
      pos.x += p.side * .61
      pos.y = .88 + ground
      assert.ok(p.trail === trail && besidePump(w, -p.side * Math.PI / 2) === p)
      p.take()
      p.dispense(i + .5)
      p.hang()
    }
    const point = trail.fuel.patches[0]!
    assert.ok(trail.light(point, new Vector3(place.x, .88 + ground, place.z)))
    trail.reset()
    assert.ok(!trail.fuel.patches.length)
  }
  assert.equal(new Set(stations.map(s => s.pumps[0]!.sold)).size, 4)
  pos.set(344, .88, 0)
  assert.ok(!forecourt(w))
})

test('losing a canopy or all four pumps affects only that bay or that station', t => {
  const { s, pos } = room(t)
  Object.assign(s, { board: () => {} })
  const first = new Station(s), east = new Station(s, depots[1]!, first.pocket)
  const { x, z } = east.place
  const roof = s.physics.things.find(t => t.name === 'Forecourt roof' && t.home.p.x > x)!
  pos.set(x + 3.6, 1, z)
  assert.ok(east.underCover(pos))
  roof.loosen()
  assert.ok(!east.underCover(pos))
  pos.x = x - 3.6
  assert.ok(east.underCover(pos))
  for (const pump of east.pumps) pump.thing.remove()
  assert.ok(!east.open && first.open)
  roof.reset()
  for (const pump of east.pumps) pump.thing.reset()
  pos.x = x + 3.6
  assert.ok(east.open && east.underCover(pos))
})
