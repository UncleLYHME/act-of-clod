import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { Breakaway, FreeEnd } from '../src/world/fuel/breakaway.ts'

test('only a sustained outward pull can break the hose', () => {
  for (const hz of [30, 60, 120]) {
    const pull = new Breakaway()
    const hold = (seconds: number, outward: number, tight = 1) => {
      for (let i = 0; i < hz * seconds; i++) pull.step(1 / hz, outward, tight)
    }
    hold(2, 1, 0)
    hold(2, .15)
    assert.equal(pull.load, 0)
    hold(.88, 1)
    assert.ok(pull.load > .5 && !pull.broken)
    hold(.4, -1)
    assert.equal(pull.load, 0)
    hold(1.5, 1)
    assert.ok(pull.broken)
    pull.reset()
    assert.equal(pull.load, 0)
  }
})

test('a freed hose kicks back, stays attached and keeps whipping in the air', () => {
  const root = new Vector3(0, 1.65, 0), tip = new Vector3(-5, 1.04, .2)
  const run = (hz: number) => {
    const hose = new FreeEnd(root, -1)
    hose.snap(tip)
    assert.ok(tip.equals(hose.tip))
    const bounds = { x: new Set(), z: new Set(), height: new Set() }
    for (let k = 1; k <= hz * 35; k++) {
      hose.step(1 / hz)
      assert.ok(hose.tip.distanceTo(root) <= 5.6 && hose.tip.y > .18)
      if (k === hz) assert.ok(hose.tip.distanceTo(tip) > 2)
      if (k < hz * 30) continue
      bounds.x.add(Math.round(hose.tip.x * 3))
      bounds.z.add(Math.round(hose.tip.z * 3))
      bounds.height.add(Math.round(hose.tip.y * 3))
      assert.ok(hose.velocity.length() > 4)
    }
    for (const set of Object.values(bounds)) assert.ok(set.size > 3)
    return hose.tip
  }
  assert.ok(run(60).distanceTo(run(120)) < .1)
})
