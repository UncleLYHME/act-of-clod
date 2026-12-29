import assert from 'node:assert/strict'
import test from 'node:test'
import { BERTH, Winch } from '../src/world/harbour/winch.ts'

for (const hz of [30, 60, 120]) {
  const h = 1 / hz
  test(`boat hoist clears the quay, dips once and takes up the slings at ${hz} Hz`, () => {
    const w = new Winch()
    for (const outward of [true, false]) {
      const called: string[] = []
      w.press()
      let delay = 0, swing = 0
      for (let i = 0; i < hz * 13; i++) {
        const { x, y } = w
        if (i === 3 * hz) w.press()
        const event = w.step(h, false)
        if (event) called.push(event)
        assert.ok(Math.abs(y - w.y) < 2.8 * h && Math.abs(x - w.x) < 4.4 * h, 'jump in the load')
        if (w.traversing) {
          assert.equal(w.y, BERTH.high)
          const d = (w.x - w.carriage) * (outward ? 1 : -1)
          delay = Math.max(delay, d)
          swing = Math.min(swing, d)
        }
      }
      assert.ok(delay > .1 && delay < .25 && swing < -.1 && swing > -.25)
      assert.deepEqual(called, outward ? ['start', 'splash', 'arrive'] : ['start', 'arrive'])
      assert.ok(!w.moving && !w.stopped && w.afloat === outward)
      assert.equal(w.x, outward ? BERTH.water : BERTH.land)
      if (outward) assert.ok(Math.abs(w.y - BERTH.float) < .05)
      else assert.ok(Math.abs(w.y - BERTH.blocks) < .0001)
    }
  })

  test(`brake arrests the load within the safety margin at ${hz} Hz`, () => {
    const w = new Winch()
    for (const outward of [true, false]) {
      w.press()
      for (let i = 0; i < 9.5 * hz; i++) w.step(h, false)
      const y = w.y
      assert.equal(w.step(h, true), 'brake')
      for (let i = 0; i < 3 * hz; i++) assert.equal(w.step(h, true), undefined)
      assert.ok(w.stopped && w.moving && w.y <= y + .05 && w.y >= y - .23)
      assert.equal(w.step(h, false), 'start')
      for (let i = 0; i < 4 * hz; i++) w.step(h, false)
      assert.ok(!w.stopped && !w.moving && w.afloat === outward)
    }
    w.press()
    for (let i = 0; i < 6 * hz; i++) w.step(h, false)
    w.reset()
    assert.deepEqual(w, new Winch())
  })
}
