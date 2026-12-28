import test from 'node:test'
import assert from 'node:assert/strict'
import { TAU } from '../src/core/math.ts'
import { Impulse, TEETH } from '../src/world/rail/impulse.ts'

for (const hz of [30, 60, 120]) {
  test('two turns of the sprinkler before the valve closes at ' + hz + ' Hz', () => {
    const head = new Impulse(), beats: number[] = []
    const initial = head.angle
    head.toggle()
    for (let i = 0; i < 21 * hz; ++i) {
      const last = head.angle
      if (head.step(1 / hz)) {
        beats.push(i / hz)
        assert.ok(head.arm < .519)
        assert.ok(head.pressure > .99)
      }
      assert.ok(head.angle >= last && head.angle - last < 6 / hz)
    }
    assert.equal(beats.length, TEETH * 2)
    for (let i = 1; i < beats.length; i++) assert.ok(Math.abs(beats[i]! - beats[i - 1]! - .264) < .034)
    assert.ok(Math.abs((head.angle - initial) / TAU - 2) < 1e-9)
    assert.ok(!head.open && !head.pressure && !head.wheel && !head.arm)
  })
}

test('turning off halfway through a stroke releases the arm without a phantom hit', () => {
  const head = new Impulse()
  head.toggle()
  for (let i = 0; i < 23; ++i) head.step(1 / 120)
  assert.ok(head.arm > .9)
  const before = head.angle
  head.toggle()
  for (let i = 0; i < 70; ++i) assert.ok(!head.step(1 / 120))
  assert.equal(head.angle, before)
  assert.equal(head.arm, 0)
  head.toggle()
  for (let i = 0; i < 110; ++i) head.step(1 / 120)
  assert.ok(head.angle > before && head.open)
  head.reset()
  assert.deepEqual(head, new Impulse())
})
