import assert from 'node:assert/strict'
import test from 'node:test'
import { makeRng } from '../src/core/math.ts'
import { bend, onward, OVERLAP } from '../src/life/turns.ts'
import { kerb } from '../src/world/city/avenues.ts'
import { gap, lots, point, yard } from '../src/world/city/blocks.ts'
import { laybys, streetLights } from '../src/world/city/boulevards.ts'
import { aprons, collections, pullIns } from '../src/world/city/calls.ts'
import { junctions, lanes } from '../src/world/city/lanes.ts'
import { walks } from '../src/world/city/pavements.ts'
import { AMBER, GREEN, RED, School, aspect, pole, signalled, stopLine } from '../src/world/city/signals.ts'
import { shafts } from '../src/world/transit/lines.ts'
import { piers } from '../src/world/transit/viaduct.ts'

test('every through lane connects to the city and leads to another block without a U-turn', () => {
  const seen = new Set([junctions[0]!])
  for (const p of seen) {
    assert.ok(p.exits.length >= 2)
    for (const e of p.exits) {
      assert.ok(e.to.exits.some(back => back.to === p))
      assert.ok(e.length / 2 > stopLine(e) + 6)
      seen.add(e.to)
    }
  }
  assert.equal(seen.size, junctions.length)
  assert.ok(lanes.length > 1200)
})

test('every turn signals the correct side, stays on the road and joins the next block without a jump', () => {
  const r = makeRng(48)
  for (const e of lanes) {
    assert.notEqual(onward(e, r).to, e.from)
    for (const out of e.to.exits) {
      if (out.to === e.from) continue
      const road = bend(e, out), next = bend(out, onward(out, r))
      const end = road.length - OVERLAP
      const side = Math.sign(e.dz * out.dx - e.dx * out.dz) || 0
      assert.equal(road.signal(e.length / 2 - stopLine(e) - 2.55), side)
      for (const t of [0, .46, OVERLAP]) {
        const a = road.at(end + t), b = next.at(t)
        assert.ok(Math.hypot(a.x - b.x, a.z - b.z, a.yaw - b.yaw) < .0001)
      }
      for (let t = e.length / 2 - 7; t < e.length / 2 + 7; t += .21) {
        const p = road.at(t)
        assert.ok(kerb(p.x, p.z) <= -.91, 'cut the kerb at ' + [p.x, p.z])
      }
    }
  }
})

test('walkers pass behind the taxi and ice cream queues instead of walking through the vehicles', () => {
  for (const bay of aprons) {
    const parking = { ...bay, ...point(bay, -2, 0), w: 4, d: 9.38 }
    for (const p of walks.corners) {
      for (const e of p.exits) {
        if (gap(parking, p.x, p.z) > e.length + 1) continue
        for (let d = 0; d < e.length; d += .29) {
          const x = p.x + (e.to.x - p.x) * d / e.length, z = p.z + (e.to.z - p.z) * d / e.length
          assert.ok(gap(parking, x, z) >= .33, 'walker in the bay at ' + [x, z])
        }
      }
    }
  }
})

test('the lights face incoming drivers and clear buildings, viaduct feet, parking and other posts', () => {
  const poles = lanes.filter(e => signalled(e.to))
  const hardware = [...piers, ...collections.map(([, x, z]) => ({ x, z })),
    ...streetLights().flatMap(p => p.bin ? [p, p.bin] : [p])]
  const plots = [...lots.map(yard), ...laybys, ...shafts, ...pullIns]
  assert.equal(poles.length, 96)
  for (const e of poles) {
    const { x, z, yaw } = pole(e)
    assert.ok(kerb(x, z) > .45)
    assert.ok(e.dx * Math.sin(yaw) + e.dz * Math.cos(yaw) < -.99)
    assert.ok((x - e.to.x) * e.dz - (z - e.to.z) * e.dx > e.half)
    assert.ok(plots.every(b => gap(b, x, z) > .84))
    assert.ok(hardware.every(p => Math.hypot(x - p.x, z - p.z) > 1.14))
  }
})

test('both directions get a green, a yellow and an all-red clearance at every busy junction', () => {
  for (const j of junctions.filter(p => signalled(p) && !p.school)) {
    const states = new Set<string>()
    for (let i = 0; i < 220; ++i) {
      const a = aspect(j, true, i / 10), b = aspect(j, false, i / 10)
      states.add([a, b].join())
    }
    assert.deepEqual(states, new Set([[GREEN, RED], [AMBER, RED], [RED, RED], [RED, GREEN], [RED, AMBER]].map(k => k.join())))
  }
})

test('the school crossing clears the road, protects the last walker and remembers the next call', () => {
  const school = new School({ x: 904, z: -48 })
  const light = () => school.light
  const wait = (s: number, car = false, pedestrian = false) => {
    for (let i = 0; i < Math.round(s * 60); i++) school.step(1 / 60, car, pedestrian)
  }
  assert.equal(light(), GREEN)
  school.call()
  wait(1)
  assert.ok(light() === AMBER && school.waiting)
  wait(4, true)
  assert.equal(light(), RED)
  assert.ok(!school.walk && school.waiting)
  wait(.2)
  assert.ok(school.walk && !school.waiting)
  wait(11, false, true)
  assert.ok(school.clearing && !school.walk)
  assert.equal(light(), RED)
  school.call()
  wait(2)
  assert.ok(school.waiting)
  assert.equal(light(), GREEN)
  wait(3)
  assert.equal(light(), AMBER)
  school.reset()
  assert.ok(!school.waiting && !school.clearing && !school.walk)
  assert.equal(light(), GREEN)
})
