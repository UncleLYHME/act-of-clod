import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { forecourt, besidePump } from '../src/game/fuel-stop.ts'
import { RAPIER } from '../src/physics/physics.ts'
import { STREETS } from '../src/world/city/avenues.ts'
import { ceiling } from '../src/world/city/buildings.ts'
import { Flatbed } from '../src/world/garage/flatbed.ts'
import { gap, lots, overlaps, pavement, yard } from '../src/world/city/blocks.ts'
import { depots, original } from '../src/world/fuel/locations.ts'
import { workshops, originalGarage } from '../src/world/garage/locations.ts'
import { laybys, streetLights } from '../src/world/city/boulevards.ts'
import { trail } from '../src/world/city/paths.ts'
import { Station } from '../src/world/fuel/station.ts'
import { room, signs } from './city-site.ts'

await RAPIER.init()
signs()

test('each service lane has two street approaches clear of doors, gardens, parked cars and lamps', () => {
  const lights = streetLights().flatMap(l => l.bin ? [l, l.bin] : [l])
  const reserved = [...lots.map(yard), ...laybys, ...trail]
  for (const place of [...depots, ...workshops]) {
    const size = 'compact' in place && place.compact ? { w: 15, d: 16.5 } :
      'floor' in place ? { w: 19.1, d: 19.4 } : { w: 13.76, d: 11.6 }
    const pad = { ...place, ...size, cos: 1, sin: 0 }
    const length = place.drive ?? 18
    const lane = { ...pad, w: 5, d: 2 * length }
    assert.ok(!reserved.some(r => overlaps(pad, r) || overlaps(lane, r)), place.name)
    assert.ok(!lights.some(l => Math.abs(l.x - pad.x) < 4 && Math.abs(l.z - pad.z) < length), place.name)
    assert.ok(!STREETS.some(s => overlaps(pad, pavement(s))), place.name)
    const streets = STREETS.filter(s => s.dz === 0 && s.x < pad.x && pad.x < s.u && Math.abs(s.z - pad.z) <= length)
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
  assert.equal(new Set(stations.map(s => s.pumps[0]!.sold)).size, stations.length)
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

test('every street has both fuel and a lift in reach, without overlapping stops', () => {
  const pumps = [original, ...depots], lifts = [originalGarage, ...workshops]
  const all = [...pumps, ...lifts]
  for (const p of all) {
    assert.ok(all.every(q => p === q || Math.hypot(p.x - q.x, p.z - q.z) > 24))
  }
  for (const r of STREETS) for (let step = 0; step < r.length; step += 3) {
    const x = r.x + r.dx * step, z = r.z + r.dz * step
    for (const sites of [pumps, lifts])
      assert.ok(sites.some(p => Math.hypot(p.x - x, p.z - z) < 255), [r.name, x, z].join(' '))
  }
})

test('the tow camera stays clear of neighbouring shopfronts, including portrait and calm shots', () => {
  const camera = new PerspectiveCamera(), truck = new Flatbed()
  for (const { x, z, name } of workshops) {
    truck.root.position.set(x, 0, z)
    const near = lots.filter(l => Math.abs(l.x - x) < 32 && Math.abs(l.z - z) < 32)
    for (const aspect of [.42, .5625, .67, .78, 1, 1.78]) {
      camera.aspect = aspect
      for (let frame = 0; frame <= 21; frame++) {
        truck.view(camera, frame === 21, frame / 20)
        const p = camera.position
        for (const l of near) {
          assert.ok(gap(l, p.x, p.z) > .5 || p.y > l.floors * ceiling(l) + .5,
            [name, aspect, frame, p.toArray()].join(' '))
        }
      }
    }
  }
})
