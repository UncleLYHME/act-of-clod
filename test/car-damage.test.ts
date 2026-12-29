import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { severity, Wear } from '../src/world/cars/wear.ts'
import { dent } from '../src/world/cars/panels.ts'

test('velocity change is bounded by impulse, closing speed and the mass of a loose obstacle', () => {
  assert.equal(severity(22, 10000, 340, Infinity), 22)
  assert.equal(severity(22, 680, 340, Infinity), 2)
  assert.equal(severity(22, 6000, 340, 340), 11)
  assert.ok(severity(22, 6000, 340, 3) < 1)
  assert.ok(severity(22, 10000, 340, 16, 30) < 1.3)
  assert.equal(severity(22, 10000, 340, 70, 640), 22)
  assert.ok(severity(22, 6000, 340, 520) > severity(22, 6000, 520, 340))
})

test('a brush is harmless, a second real impact counts and multiple colliders give one crash', () => {
  const w = new Wear()
  assert.ok(!w.strike(0, 3, 1, 1))
  assert.ok(!w.damaged)
  assert.ok(w.strike(.1, 14, .94, 1))
  const damage = w.engine
  assert.ok(damage > .1 && w.front.bumper < 1 && w.drag > .1 && !w.missing)
  assert.ok(!w.strike(.16, 14, .72, 1))
  assert.equal(w.engine, damage)
  assert.ok(w.strike(.5, 15, .78, 1))
  assert.equal(w.front.bumper, 1)
  assert.ok(w.engine > damage && w.power < 1)
  assert.equal(w.rear.bumper, 0)
  w.reset()
  assert.deepEqual(w, new Wear())
})

test('a severe frontal stop fires the inflator once until the workshop repacks it', () => {
  const wear = new Wear()
  for (const [speed, z, axis] of [[10, 1, 1], [22, -1, 1], [22, .41, -1], [22, 1, .58], [14, 1, -.75]] as const) {
    assert.equal(wear.deploy(speed, z, axis), false)
    assert.equal(wear.airbag, -1)
  }
  assert.ok(wear.deploy(17, .84, -.79))
  assert.ok(wear.recovering && !wear.cushion)
  wear.step(.027)
  assert.ok(wear.cushion > .7 && wear.cushion < 1)
  wear.step(.033)
  assert.equal(wear.cushion, 1)
  wear.step(.19)
  assert.ok(wear.cushion > 0 && wear.cushion < .5)
  wear.step(.14)
  assert.ok(!wear.cushion && wear.recovering)
  wear.step(2)
  assert.ok(!wear.recovering && !wear.deploy(22, 1, 1))
  wear.reset()
  assert.equal(wear.airbag, -1)
  assert.ok(wear.deploy(22, 1, 1))
})

test('a loose wheel and the pull belong to the struck corner', () => {
  for (const [x, z, wheel] of [[-1, -.79, 0], [-1, .8, 1], [1, -.67, 2], [1, 1, 3]] as const) {
    const w = new Wear()
    w.strike(0, 22, x, z)
    assert.equal(w.missing, 1)
    assert.equal(w.wheels[wheel], 1)
    assert.equal(Math.sign(w.pull), x)
    assert.equal(w.engine > 0, z > 0)
  }
})

test('a broad stop and a side impact leave different marks without moving the cabin', () => {
  const w = new Wear(), v = new THREE.Vector3()
  w.strike(0, 23, 0, 1)
  assert.equal(w.missing, 0)
  assert.equal(w.front.bumper, 1)
  dent(v, w, false, .15, .21, 1.74)
  assert.ok(v.z < 1.5)
  dent(v, w, false, .15, .81, .44)
  assert.deepEqual(v.toArray(), [.15, .81, .44])
  w.reset()
  w.strike(0, 20, -1, .01)
  assert.ok(w.damaged && !w.engine && !w.front.bumper && !w.rear.bumper)
  dent(v, w, false, -.88, 0, .01)
  assert.ok(v.x > -.8)
  dent(v, w, false, .88, 0, .01)
  assert.equal(v.x, .88)
})

test('the panel jigs draw the creases out without writing off measured damage before the latch', () => {
  for (const truck of [false, true]) {
    for (const [side, end, x, z] of [[-1, 0, -.88, 0], [0, 1, .11, truck ? 1.96 : 1.72], [.36, -1, .3, truck ? -1.91 : -1.71]] as const) {
      const wear = new Wear(), origin = new THREE.Vector3(x, .06, z), point = new THREE.Vector3()
      wear.strike(0, 23, side, end)
      const before = structuredClone(wear)
      const measured = dent(point, wear, truck, x, .06, z)
      assert.ok(measured > .16)
      const folded = point.clone()
      for (const k of [.86, .48, .27, 0, 1]) {
        const strength = dent(point, wear, truck, x, .06, z, k)
        assert.ok(Math.abs(strength - measured * k) < .0001)
        assert.ok(point.distanceTo(origin.clone().lerp(folded, k)) < .0001)
      }
      assert.deepEqual(structuredClone(wear), before)
    }
  }
})
