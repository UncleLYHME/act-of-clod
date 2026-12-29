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
