import assert from 'node:assert/strict'
import test from 'node:test'
import { makeRng } from '../src/core/math.ts'
import { Directions } from '../src/game/directions.ts'
import { Survey } from '../src/game/survey.ts'
import { kerb, RIVER } from '../src/world/city/avenues.ts'
import { gap, lots, overlaps, sites, yard } from '../src/world/city/blocks.ts'
import { laybys, streetLights } from '../src/world/city/boulevards.ts'
import { aprons, collections } from '../src/world/city/calls.ts'
import { STANDS } from '../src/world/ices/bays.ts'
import { progress } from '../src/world/shifts.ts'
import { Fare } from '../src/world/taxi/fare.ts'
import { bookings, nearest } from '../src/world/taxi/dispatch.ts'
import { PICKUPS, Rank } from '../src/world/taxi/ranks.ts'
import { journey } from '../src/world/taxi/journey.ts'
import { piers } from '../src/world/transit/viaduct.ts'
import { shafts } from '../src/world/transit/lines.ts'

test('kerbside work fits beside the road and leaves every building and pavement entrance accessible', () => {
  const posts = streetLights().flatMap(p => p.bin ? [p, p.bin] : [p])
  const plots = [...lots.map(yard), ...Object.values(sites), ...laybys, ...shafts]
  assert.equal(aprons.length, 16)
  for (const bay of aprons) {
    assert.ok(![...aprons, ...plots].some(o => o !== bay && overlaps(o, bay)))
    assert.ok(!posts.some(p => gap(bay, p.x, p.z) < .5))
  }
  for (const [name, x, z, yaw, d] of collections) {
    assert.ok(kerb(x, z) > .5, name)
    assert.ok(d >= 3, 'too close to the ironwork at ' + name)
    assert.ok(kerb(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d) < -1.4, name)
    assert.ok(posts.every(p => Math.hypot(p.x - x, p.z - z) > 1.5))
  }
})

test('a whole cab or van can swing through the painted approach without hitting the street furniture', () => {
  const hardware = [...piers, ...streetLights().flatMap(p => p.bin ? [p, p.bin] : [p]),
    ...collections.map(([, x, z]) => ({ x, z }))]
  const conflicts = new Set<string>()
  function sweep(bay: Rank | typeof STANDS[number], path: { x: number; z: number }[]) {
    const near = hardware.filter(o => Math.hypot(o.x - bay.x, o.z - bay.z) < 16)
    for (let i = 1; i < path.length; ++i) {
      const a = path[i - 1]!, b = path[i]!
      const length = Math.hypot(b.x - a.x, b.z - a.z)
      const sin = (b.x - a.x) / length, cos = (b.z - a.z) / length
      // Sweeping a rectangle down a straight segment extends it by
      // the length of the car, including the overhang at each end.
      const swept = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, cos, sin, w: 2, d: length + 4.1 }
      for (const p of near) if (gap(swept, p.x, p.z) < .54)
        conflicts.add(bay.name + ' at ' + [p.x, p.z])
    }
  }
  for (const bay of STANDS) if (bay.street) {
    for (const d of [-1, 1]) sweep(bay, [...bay.approach(bay.point(0, d * 51)), bay.aim])
  }
  for (const [from, to] of bookings(makeRng(111))) {
    const way = journey(from, to)
    if (from.street) sweep(from, [from.aim, way![0]!])
    if (to.street) {
      sweep(to, [...way!.slice(-2), to.aim])
      sweep(to, [...to.approach(to.point(0, -51)), to.aim])
    }
  }
  assert.deepEqual([...conflicts], [])
})

test('city pull-ins use the traffic lane, with the correct door on the kerb', () => {
  for (const bay of [...PICKUPS, ...STANDS]) {
    if (!bay.street) continue
    assert.ok(kerb(bay.x, bay.z) > 1.9)
    assert.deepEqual(bay.approach(bay.aim), [])
    for (const d of [-1, 1]) {
      const path = bay.approach(bay.point(0, d * 54))
      const lane = path[0], ready = path.at(-1)
      assert.ok(lane && ready)
      assert.ok(kerb(lane.x, lane.z) < -1.4)
      const facing = Math.atan2(bay.x - ready.x, bay.z - ready.z)
      assert.equal(bay.window(bay.aim, facing), bay instanceof Rank ? 1 : -d)
      if (bay instanceof Rank) assert.equal(bay.quay, false)
    }
  }
})

test('a long van joins the street before the last turn into Ankeny', () => {
  const ankeny = STANDS.find(b => b.name === 'Ankeny')!
  const start = STANDS.find(b => b.name === 'Splash Park')!
  const path = ankeny.approach(start)
  assert.ok(path[0]!.x > 744 + 4 && path[1]!.x < 744 - 4)
  assert.equal(path[0]!.z, path[1]!.z)
  assert.ok(path[2]!.z > path[1]!.z)
  assert.ok(ankeny.approach(ankeny.point(0, -15)).every(p => p.x < ankeny.x + 15))

  const nav = new Directions(new Survey([]))
  const drive = (at: { x: number; z: number }) => nav.preview().follow(at, ankeny.aim, 'drive', false, undefined, ankeny)!.legs
  assert.ok(drive(start).some(p => p.x === path[0]!.x && Math.abs(p.z - path[0]!.z) < 1))
  // Joining from 18th must not double back on itself for the longer run-up.
  for (const at of [{ x: 760, z: -80 }, { x: 760, z: -148 }, { x: 765, z: -48 }, { x: 900, z: -292 }]) {
    const turns = drive(at).slice(-5)
    for (let i = 1; i < turns.length; ++i) assert.ok(turns[i]!.x <= turns[i - 1]!.x, JSON.stringify(turns))
    assert.equal(turns.at(-1)!.x, ankeny.x)
  }
  const rejoin = (x: number, z: number) => nav.follow({ x, z }, ankeny.aim, 'drive', false, undefined, ankeny)!
  rejoin(745, -60)
  const early = rejoin(743, -105.5)
  assert.ok(early.aim.x < 738 && early.legs[0]!.x > 740, 'steer before reaching the corner')
  assert.deepEqual(rejoin(743, -107).aim, early.aim, 'keep steering through the turn')
  nav.reset()
  const stark = rejoin(724, -48)
  assert.ok(stark.legs.slice(-4).every(p => p.x >= ankeny.x), 'use the near side of the bay coming up 18th')
  const { aim } = rejoin(743, -105)
  assert.ok(aim.x >= 735 && aim.x <= 743, 'do not aim through the corner block')
})

test('a new shift can start from either bank and sends every passenger somewhere different', () => {
  const variants = new Set<string>()
  for (let seed = 0; seed < 48; seed++) {
    const route = bookings(makeRng(seed))
    const paid = new Set<Rank>()
    let rank = PICKUPS[0]!
    let crossings = 0
    for (let i = 0; i < 12; i++) {
      assert.equal(PICKUPS[nearest(rank, paid)], rank)
      paid.add(rank)
      const next = route.get(rank)!
      assert.ok(next && rank !== next)
      if ((rank.x < RIVER.x) !== (next.x < RIVER.x)) crossings++
      rank = next
    }
    assert.equal(crossings, 2)
    assert.equal(paid.size, PICKUPS.length)
    assert.equal(nearest(rank, paid), PICKUPS.length)
    variants.add([...paid].map(p => p.name).join('/'))
  }
  assert.ok(variants.size > 8)
})

test('finishing a round holds its tally until the next successful job', () => {
  assert.equal(progress(0, 5), '0/5')
  assert.equal(progress(4, 4), '4/4')
  assert.equal(progress(6, 5), 'Round 2 · 1/5')
  assert.equal(progress(12, 4), 'Round 3 · 4/4')
  assert.equal(progress(15, 5), 'Round 3 · 5/5')
})

test('all booking orders point along the lane at both kerbs without asking for a U-turn', () => {
  const nav = new Directions(new Survey([]))
  const seen = new Set<string>()
  for (let mask = 0; mask < 16; mask++) {
    let n = 0
    const rng = makeRng(717)
    rng.chance = () => !!(mask & (1 << n++))
    for (const [from, to] of bookings(rng)) {
      const id = from.name + ' to ' + to.name
      if (seen.has(id)) continue
      seen.add(id)
      const trail = nav.preview().follow(from.aim, to.aim, 'drive', false, undefined, to)
      assert.ok(trail && !trail.park && trail.metres > 90, id)
      if (from.street || to.street) {
        const fare = new Fare(from, to, from.aim)
        assert.ok(Math.abs(fare.limit - trail.metres) < 1, id + ' meter stopped before the bay')
      }
      let yaw = from.yaw, x = from.x, z = from.z
      for (const p of trail.legs) {
        assert.equal(p.by, 'drive')
        const next = Math.atan2(p.x - x, p.z - z)
        assert.ok(Math.cos(yaw - next) > -.01, id + ' near ' + [x, z])
        yaw = next
        x = p.x
        z = p.z
      }
      assert.equal(to.window({ x, y: .78, z }, yaw), 1, id)
    }
  }
  assert.equal(seen.size, 27)
})
