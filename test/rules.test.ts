import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHAIN_WINDOW, Claim, type Insured } from '../src/rules/claim.ts'
import { CLAUSES, newlyMet, type FlingFacts } from '../src/rules/clauses.ts'
import type { Cover } from '../src/rules/cover.ts'

const thing = (id: number, cover: Cover, value = 1000): Insured => ({ id, name: `thing ${id}`, cover, value })

test('everything in town is worth something, and more in a chain', () => {
  const c = new Claim(), covers: Cover[] = ['motor', 'glass', 'food', 'people', 'street', 'building', 'contents', 'hazard']
  const paid = covers.map((k, i) => c.impact('head', thing(i, k), 12)?.amount ?? 0)
  assert.deepEqual(paid.map((p) => p / 1300), [1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75])
})

test('hitting the same thing again pays less and then nothing', () => {
  const c = new Claim()
  const paid = [1, 2, 3, 4].map(() => c.impact('head', thing(1, 'street'), 12)?.amount ?? null)
  assert.deepEqual(paid, [1300, 520, 195, null])
  assert.equal(c.chain, 1, 'repeats do not grow the chain')
})

test('a chain ends when nothing new is hit in time', () => {
  const c = new Claim()
  c.impact('head', thing(1, 'street'), 12)
  c.impact('head', thing(2, 'street'), 12)
  c.tick(CHAIN_WINDOW + 0.1)
  c.impact('head', thing(3, 'street'), 12)
  assert.equal(c.chain, 1)
  assert.equal(c.bestChain, 2)
})

test('gentle contact is not an injury', () => {
  const c = new Claim()
  assert.equal(c.impact('head', thing(1, 'street'), 1), null)
  assert.equal(c.hurt.size, 0)
})

test('knock-on damage counts once and never doubles a direct hit', () => {
  const c = new Claim()
  c.impact('head', thing(1, 'street'), 12)
  assert.equal(c.knockOn(thing(1, 'street'), 10), null)
  assert.ok(c.knockOn(thing(2, 'street'), 10))
  assert.equal(c.knockOn(thing(2, 'street'), 10), null)
})

test('clauses are awarded once', () => {
  const facts: FlingFacts = { total: 0, bestChain: 0, hardest: 0, partsHurt: 0, airTime: 0, height: 0, distance: 0, rooms: 0, doors: 0, signs: 0, blasts: 0, slaps: 0, felled: 0, covers: new Map([['motor', 4]]), marks: new Set(['bell']) }
  assert.deepEqual(newlyMet(facts, new Set()).map((c) => c.id), ['bell', 'motor'])
  assert.deepEqual(newlyMet(facts, new Set(['bell'])).map((c) => c.id), ['motor'])
  assert.equal(new Set(CLAUSES.map((c) => c.id)).size, CLAUSES.length)
})
