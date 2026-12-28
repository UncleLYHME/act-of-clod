import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Swing } from '../src/world/peal.ts'

test('a pull rings at actual clapper contact, decays and resets without any late sound', () => {
  const bell = new Swing()
  assert.ok(bell.pull(3))
  let notes = 0, maximum = 0
  for (let i = 0; i < 850; i++) {
    const sound = bell.step(1 / 120)
    maximum = Math.max(maximum, Math.abs(bell.shell))
    assert.ok(Math.abs(bell.shell - bell.tongue) < .453)
    if (sound) {
      notes++
      assert.ok(i >= 7 && i < 18)
      assert.ok(Math.abs(bell.shell - bell.tongue) > .45)
    }
  }
  assert.equal(notes, 1)
  assert.ok(maximum > .16 && maximum <= .32)
  assert.equal(bell.shell, 0)
  assert.equal(bell.tongue, 0)
  assert.ok(bell.pull(8))
  assert.ok(!bell.pull(8))
  bell.step(.04)
  bell.stop()
  for (let i = 0; i < 200; i++) assert.equal(bell.step(1 / 120), 0)
})

test('quick repeat pulls each add one note without skipping to a different angle', () => {
  for (const gap of [49, 52, 60, 79, 141, 490]) {
    const bell = new Swing()
    let notes = 0
    for (let hit = 0; hit < 16; hit++) {
      const angle = bell.shell
      assert.ok(bell.pull(hit % 2 ? 14 : 2.6))
      assert.equal(bell.shell, angle)
      for (let n = 0; n < gap; n++) if (bell.step(1 / 120)) notes++
      assert.equal(notes, hit + 1)
    }
  }
})
