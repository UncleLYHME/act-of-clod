import test from 'node:test'
import assert from 'node:assert/strict'
import { Cycle, guide, IDLE, onBelt, OVER, type Visitor } from '../src/world/wash/cycle.ts'
import { WASH } from '../src/world/layout.ts'

const van = (z: number): Visitor => ({ id: 1, x: 0, y: .83, width: .97, half: 2, z, top: 2.19 })

test('both directions have three sensors, even on a fast first pass', () => {
  for (const hz of [30, 60, 120]) for (const direction of [-1, 1]) {
    const w = new Cycle()
    let paid = 0
    for (let i = 0; i < 3 * hz; i++) {
      const at = van((18 - 16 * i / hz) * direction)
      if (w.step(at, 1 / hz)) paid++
      if (Math.abs(at.z - OVER) < 2.1) {
        assert.ok(w.power > .6)
        assert.ok(w.height > at.top + .36)
      }
    }
    assert.equal(paid, 1)
    for (let i = 0; i < hz * 4; i++) w.step(null, 1 / hz)
    assert.equal(w.power, 0)
    assert.equal(w.spray, 0)
    assert.ok(Math.abs(w.height - IDLE) < .01)
  }
})

test('can leave a gate and return, but not swap cars, cut in from the side, leap over or skip a gate', () => {
  for (const change of [{ id: 2 }, { x: 2.3 }, { y: 4 }, { z: -6 }, {}]) {
    const w = new Cycle()
    let paid = 0
    const move = (v: Visitor) => { if (w.step(v, 1 / 30)) paid++ }
    for (let i = 9; i >= -9; i--) move(i === -3 ? { ...van(i), ...change } : van(i))
    for (let i = 0; i < 60; i++) move(van(-9))
    assert.equal(paid, Object.keys(change).length ? 0 : 1)
    for (let i = -9; i <= 9; i++) move(van(i))
    assert.equal(paid, Object.keys(change).length ? 1 : 2)
  }
})

test('the foam pump winds up, ignores a second smack and stops after reset', () => {
  const w = new Cycle()
  assert.ok(w.boost())
  assert.equal(w.air, 0)
  for (let i = 0; i < 45; i++) w.step(null, 1 / 60)
  assert.equal(w.power, 1)
  assert.equal(w.air, 1)
  assert.ok(!w.boost())
  w.reset()
  assert.equal(w.angle + w.air + w.power + w.extra, 0)
  assert.ok(w.boost())
})

test('only the inlet and rails slow a driver', () => {
  const { x, z, start, exit } = WASH
  assert.ok(onBelt({ x, z, y: .68 }))
  assert.ok(!onBelt({ x: x + 2.72, z, y: .68 }))
  assert.ok(!onBelt({ x, z, y: 2.32 }))
  assert.ok(!onBelt({ x, z: start, y: .68 }))
  assert.ok(!onBelt({ x, z: exit, y: .68 }))
})

test('stopped vehicles hold the lift without starting the motor or completing a lap', () => {
  const w = new Cycle()
  const roof = van(OVER)
  for (let i = 0; i < 100; i++) {
    const foot = { ...roof, id: -1, top: 1.68, half: .36 }
    assert.equal(w.step(foot, 1 / 60, roof), false)
    assert.ok(w.height >= roof.top + .58)
  }
  for (let i = 0; i < 250; i++) assert.equal(w.step(null, 1 / 60, roof), false)
  assert.equal(w.power + w.spray, 0)
  assert.ok(w.height >= roof.top + .58)
})

test('rails correct the wheel in either direction and let go on the bend, at rest or broadside', () => {
  const left = { x: WASH.x - 1.25, y: .68, z: WASH.z + WASH.gate + 8.5 }
  assert.ok(guide(left, Math.PI, 9, .03) < 0)
  assert.equal(guide(left, Math.PI, 9, .12), .12)
  assert.equal(guide(left, Math.PI, 9, -1), -1)
  assert.ok(guide(left, 0, -6, -.046) > 0)
  assert.equal(guide(left, Math.PI, 0, .055), .055)
  assert.equal(guide(left, Math.PI / 2, 2, .071), .071)
  assert.equal(guide(left, 0, 9, -.01), -.01)
  assert.equal(guide({ ...left, z: WASH.exit + WASH.bend }, Math.PI, 7, .01), .01)
  assert.equal(guide({ ...left, x: WASH.x - 3 }, Math.PI, 7, .01), .01)
})
