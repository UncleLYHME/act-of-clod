import assert from 'node:assert/strict'
import { test } from 'node:test'
import { confine, DISC, Spin, surface } from '../src/world/park/spin.ts'

const { boss, deck, lip, radius, speed } = DISC
const heel = .31, half = .88

test('the clutch accelerates in either direction, tops out and rolls to rest', () => {
  for (const hz of [60, 120, 240]) for (const sign of [1, -1]) {
    const s = new Spin()
    s.shove(.57 * sign)
    for (let j = 0; j < hz * .12; ++j) s.step(1 / hz, 0, 0)
    s.pump()
    const stroke = () => {
      for (let j = 0; j < hz / 3; ++j) {
        const a = s.angle, da = s.step(1 / hz, 1.145, 0)
        assert.ok(sign * da > 0 && sign * s.rate <= speed)
        assert.equal(s.angle, a + da)
      }
    }
    stroke()
    assert.ok(sign * s.rate > 3 && sign * s.rate < 3.6)
    s.pump()
    stroke()
    assert.ok(sign * s.rate > 4.1)
    const before = Math.abs(s.angle)
    for (let j = 0; j < 16 * hz; ++j) s.step(1 / hz, 0, 0)
    assert.ok(Math.abs(s.angle) > before + 7)
    assert.equal(s.step(1 / hz, 0, 0), 0)
    s.shove(4)
    s.reset()
    assert.equal(s.step(1 / hz, 0, 0), 0)
    assert.equal(s.angle, 0)
  }
})

test('boarding takes momentum once, stepping in speeds up the plate and leaving keeps it spinning', () => {
  const s = new Spin(), tick = (r: number, v = 0) => { s.step(1 / 120, r, v); return s.rate }
  assert.equal(tick(2.1, .047), 0)
  tick(0)
  const entry = tick(2.1, -5)
  assert.ok(entry < -.8 && entry > -1)
  const riding = tick(2.1, -5)
  assert.ok(riding > entry && riding < entry + .01)
  const inner = tick(1.15)
  assert.ok(inner < riding * 1.31)
  const off = tick(0)
  assert.ok(off > inner && off < inner + .01)
  s.shove(3.4)
  for (let j = 0; j < 30; ++j) tick(0)
  assert.ok(s.rate > 0)
})

test('the bevel joins the deck with no step or sink in either direction', () => {
  assert.equal(surface(radius - lip, heel), deck)
  assert.equal(surface(radius + .25, heel), 0)
  let prior: number = deck
  for (let i = 0; i <= 500; ++i) {
    const y = surface(radius - lip - .01 + i / 1000, heel)
    assert.ok(y >= 0 && prior >= y && prior - y < .00101)
    prior = y
  }
  for (const dir of [1, -1]) {
    const p = { x: 0, y: half + (dir > 0 ? deck : 0), z: 0 }
    for (let i = 0; i < 9; ++i) {
      p.z = dir > 0 ? 1.92 + i * .07 : 2.48 - i * .07
      p.y -= .0125
      const floor = surface(p.z, heel)
      assert.equal(confine(p, heel, half, true, -1.5, 0, 0), floor > 0)
      if (floor > 0) assert.equal(p.y, half + floor)
    }
  }
})

test('block the hub and rounded rail posts at chest height but let a jumper cross and land on them', () => {
  for (const a of [0, -.541, .89, 4.46]) {
    const put = (r: number, t: number, height: number) => ({ x: r * Math.sin(t), y: half + height, z: r * Math.cos(t) })
    const stand = put(1, a, deck - .012)
    assert.ok(confine(stand, heel, half, true, -1.5, a, .03))
    assert.ok(Math.abs(Math.hypot(stand.x, stand.z) - boss - heel) < 1e-6)
    const bar = a + Math.PI / 4
    const close = put(2.03, bar, deck - .012)
    assert.ok(confine(close, heel, half, true, -1.5, a, 0))
    assert.ok(Math.hypot(close.x, close.z) > 2.26)
    for (const r of [.66, 1.039, 1.466, 2.033]) {
      const high = put(r, bar, 1.556), prev = { ...high }
      assert.equal(confine(high, heel, half, false, 1, a, .03), false)
      assert.deepEqual(high, prev)
    }
    for (const [r, top] of [[.32, 1.428], [1.566, 1.342]] as const) {
      const landed = put(r, bar, top - .04)
      assert.ok(confine(landed, heel, half, false, -5, a, 0))
      assert.equal(landed.y, half + top)
    }
  }
})

test('a body matching the plate transfers no energy and a heavy impact has more effect than a glancing blow', () => {
  const impulse = (mass: number, speed: number) => {
    const plate = new Spin()
    plate.rate = 2.516
    const contact = plate.strike(0, 1.7, speed, -1.1, mass)
    for (let i = 0; i < 24; ++i) plate.step(1 / 120, 0, 0)
    return { contact, rate: plate.rate }
  }
  const ride = impulse(6, 1.7 * 2.516)
  assert.equal(ride.contact, false)
  assert.ok(ride.rate < 2.516)
  assert.equal(impulse(7, 1.7 * 2.516 - .113).contact, false)
  const glance = impulse(2.4, 9), hard = impulse(17, 9)
  assert.ok(glance.contact && glance.rate > ride.rate && hard.rate > glance.rate)
  const reverse = impulse(1330, -18)
  assert.ok(reverse.contact && reverse.rate < 0)
})
