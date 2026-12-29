import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hints, type Moment } from '../src/ui/hints.ts'

type Foot = Extract<Moment, { kind: 'foot' }>
const short = (m: Omit<Foot, 'kind'>) => hints('keys', { kind: 'foot', ...m }, 'moving').map(([k, v]) => k + ' ' + v)

test('a nearby handle takes the jump slot and the map follows the player indoors', () => {
  assert.deepEqual(short({}), ['Space Jump', 'Q Smack', 'M Street map'])
  assert.deepEqual(short({ car: 'Open' }), ['C Open', 'Q Smack', 'M Street map'])
  assert.deepEqual(short({ car: 'Close', inside: true }), ['C Close', 'Q Smack', 'M Floor plan'])
  assert.deepEqual(short({ car: 'Get in' }), ['C Get in', 'Q Smack', 'M Street map'])
})

test('ride, dive and mower prompts win over generic walking tips', () => {
  assert.deepEqual(short({ ride: { action: 'Whistle', exit: 'S' } }), ['Q Whistle', 'S Walk out', 'Space Jump'])
  assert.equal(short({ highDive: true })[0], 'F High dive')
  assert.deepEqual(short({ car: 'Let go' }), ['C Let go', 'W S Push / pull', 'A D Steer'])
})

test('no keyboard prompts during transfers or on touch', () => {
  assert.deepEqual(hints('keys', { kind: 'boarding' }), [])
  assert.deepEqual(hints('touch', { kind: 'foot', car: 'Exit' }), [])
})

test('a punch offers a quick rise on the same keys that steer or flop in flight', () => {
  for (const kind of ['flight', 'down'] as const) {
    const m = { kind, again: 'Retry', tantrum: false }
    assert.deepEqual(hints('keys', { ...m, recover: true }), [['W / ↑ / Space', 'Get up', true]])
    assert.ok(hints('keys', m).some(([key, text]) => key === 'Space' && /flop/i.test(text)))
  }
})
