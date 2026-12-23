import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crashDamage, Structure } from '../src/rules/structure.ts'

const grid = { cols: 4, rows: 2, floors: 5 }
const settle = (s: Structure, seconds = 6): number[] => {
  const fell: number[] = []
  for (let t = 0; t < seconds; t += 1 / 60) {
    const f = s.tick(1 / 60)
    if (f !== null) fell.push(f)
  }
  return fell
}

test('an untouched building stands', () => {
  assert.deepEqual(settle(new Structure(grid, 0.75), 30), [])
})

test('one hard hit cracks a sound building but does not fell it', () => {
  const s = new Structure(grid, 0.5)
  assert.ok(s.hurt(s.index({ c: 1, r: 0, f: 0 }), crashDamage(45)).length > 3, 'cracks spread')
  assert.deepEqual(settle(s), [])
})

test('the same hit brings down a neglected one, from that floor up, after a pause', () => {
  const s = new Structure(grid, 0.78)
  s.hurt(s.index({ c: 1, r: 0, f: 0 }), crashDamage(45))
  assert.equal(s.tick(1 / 60), null, 'it groans first')
  assert.equal(s.giving, 0)
  assert.deepEqual(settle(s), [0])
  assert.equal(s.standing, 0)
})

test('repeated hits fell a sound building', () => {
  const s = new Structure(grid, 0.5)
  for (const c of [0, 1, 2, 3]) s.hurt(s.index({ c, r: 0, f: 1 }), 1)
  assert.deepEqual(settle(s), [1])
  assert.equal(s.standing, 1, 'the ground floor survives')
})

test('it tips towards the damage and into the street by default', () => {
  const s = new Structure(grid, 0.5)
  assert.ok(s.lean(0).z > 0.99)
  s.hurt(s.index({ c: 3, r: 0, f: 0 }), 1)
  assert.ok(s.lean(0).x > 0.3)
})

test('gentle knocks do nothing and fallen floors cannot be hurt', () => {
  assert.equal(crashDamage(8), 0)
  const s = new Structure(grid, 0.5)
  for (const c of [0, 1, 2, 3]) s.hurt(s.index({ c, r: 0, f: 1 }), 1)
  settle(s)
  assert.deepEqual(s.hurt(s.index({ c: 0, r: 0, f: 3 }), 1), [])
  s.reset()
  assert.equal(s.standing, 5)
  assert.equal(s.capacity(1), 1)
})
