import test from 'node:test'
import assert from 'node:assert/strict'
import { needle, Striker, STRIKER } from '../src/world/fair/striker.ts'

const { marks, target, rise } = STRIKER

test('green means a real strike at the upper stop, including grazing shots', () => {
  const edge = Math.asin(target) * 3.6 / (2 * Math.PI)
  for (const h of [1 / 120, 1 / 60, .033, .05]) for (const when of [0, edge - .0001, edge + .0001, .9, 1.8, 2.7]) {
    const striker = new Striker()
    const green = Math.abs(needle(when)) <= target
    assert.ok(striker.strike(when))
    assert.equal(striker.pointer(when + .7), needle(when))
    assert.ok(!striker.strike(0))
    let hits = 0, drops = 0
    for (let i = 0; i < 3 / h; i++) {
      const note = striker.step(h)
      assert.ok(striker.y >= 0 && striker.y <= rise)
      if (note === 'bell') {
        assert.ok(striker.y > rise - .14 && i * h > .28)
        hits++
      }
      if (note === 'fall') drops++
    }
    assert.equal(hits, +green)
    assert.equal(drops, 1)
    assert.equal(striker.score === marks, green)
    assert.equal(striker.y, 0)
    assert.equal(striker.gong, 0)
    assert.ok(!striker.busy && striker.score > 0)
  }
})

test('a miss keeps the best mark and a reset cancels a throw in flight', () => {
  const s = new Striker()
  s.strike(0)
  for (let i = 0; i < 210; i++) s.step(.01)
  assert.equal(s.best, marks)
  s.strike(.9)
  for (let i = 0; i < 210; i++) s.step(.01)
  assert.equal(s.best, marks)
  assert.ok(s.score < s.best)
  s.strike(1.8)
  s.step(.1)
  assert.ok(s.y > 0)
  s.reset()
  assert.equal(s.y + s.score + s.best + s.lever + s.gong, 0)
  assert.ok(!s.busy && s.strike(0))
})
