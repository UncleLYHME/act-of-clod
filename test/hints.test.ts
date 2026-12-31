import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hints, type Moment } from '../src/ui/hints.ts'

type Foot = Extract<Moment, { kind: 'foot' }>
const driving = { kind: 'driving', car: 'Exit', headlights: false, pedals: 'ready', view: true, horn: true } as const
const short = (m: Omit<Foot, 'kind'>) => hints('keys', { kind: 'foot', ...m }, 'moving').map(([k, v]) => k + ' ' + v)

test('a nearby handle takes the jump slot and the map follows the player indoors', () => {
  assert.deepEqual(short({}), ['Space Jump', 'Q Smack', 'M Street map'])
  assert.deepEqual(short({ car: 'Open' }), ['E Open', 'Q Smack', 'M Street map'])
  assert.deepEqual(short({ car: 'Close', inside: true }), ['E Close', 'Q Smack', 'M Floor plan'])
  assert.deepEqual(short({ car: 'Get in' }), ['Hold E Get in', 'Q Smack', 'M Street map'])
  assert.deepEqual(short({ car: 'Steal' }), ['Hold E Steal', 'Q Smack', 'M Street map'])
  assert.deepEqual(hints('pad', { kind: 'foot', car: 'Steal' }, 'moving')[0], ['Hold B', 'Steal', true])
  assert.ok(hints('keys', driving, 'rest').some(([k, v]) => k === 'Hold E' && v === 'Get out'))
})

test('ride, dive and mower prompts win over generic walking tips', () => {
  assert.deepEqual(short({ ride: { action: 'Whistle', exit: 'S' } }), ['Q Whistle', 'S Walk out', 'Space Jump'])
  assert.equal(short({ highDive: true })[0], 'F High dive')
  assert.deepEqual(short({ car: 'Let go' }), ['E Let go', 'W S Push / pull', 'A D Steer'])
  assert.equal(short({ car: 'Push' })[0], 'E Push car')
  assert.deepEqual(short({ car: 'Let go', pushing: true }), ['E Let go', 'W S Push / pull', 'A D Steer', 'Space Brake'])
})

test('a nozzle takes over the free hand and the use key on each device', () => {
  assert.equal(short({ car: 'Nozzle' })[0], 'E Take nozzle')
  assert.deepEqual(short({ usingPump: true, car: 'Fill' }), ['E Fill tank', 'W A S D Walk'])
  assert.deepEqual(short({ usingPump: true, car: 'Stop' }), ['E Stop'])
  assert.deepEqual(short({ usingPump: true }), [], 'both hands busy')
  assert.deepEqual(short({ usingPump: true, pour: 'Pour' }), ['Q Pour fuel', 'W A S D Walk'])
  assert.deepEqual(short({ usingPump: true, pour: 'Stop' }), ['Q Stop pouring', 'W A S D Walk'])
  assert.deepEqual(short({ usingPump: true, pour: 'Pour', light: true, car: 'Return' }),
    ['E Return nozzle', 'Q Pour fuel', 'X Light trail'])
  assert.deepEqual(short({ light: true, car: 'Get in' }), ['X Light trail', 'Hold E Get in', 'Q Smack'])
  assert.deepEqual(hints('pad', { kind: 'foot', usingPump: true, pour: 'Pour', light: true }).map(h => h[0]),
    ['LB', 'Click RS', 'Left stick'])
  assert.deepEqual(hints('pad', { kind: 'foot', usingPump: true, car: 'Return' })[0], ['B', 'Return nozzle', true])
  assert.deepEqual(hints('touch', { kind: 'foot', usingPump: true, car: 'Stop' }), [])
})

test('no keyboard prompts during transfers or on touch', () => {
  assert.deepEqual(hints('keys', { kind: 'boarding' }), [])
  assert.deepEqual(hints('touch', driving), [])
})

test('people prompt only the available interactions, leaving doors and vehicles usable', () => {
  assert.deepEqual(short({ wave: true }), ['Q Smack', 'H Wave', 'M Street map'])
  assert.deepEqual(short({ kick: true }), ['Q Smack', 'X Kick', 'M Street map'])
  assert.deepEqual(short({ wave: true, kick: true }), ['Q Smack', 'H Wave', 'X Kick'])
  assert.deepEqual(short({ car: 'Open', wave: true, kick: true }), ['E Open', 'H Wave', 'X Kick'])
  assert.equal(short({ car: 'Get in', kick: true })[0], 'Hold E Get in')
  assert.deepEqual(hints('pad', { kind: 'foot', wave: true, kick: true }).map(([k]) => k), ['LB', 'Click LS', 'Click RS'])
  assert.deepEqual(short({ wave: true, kick: true, flip: 'ready' }), ['Space Flip', 'S + Space Backflip'])
})

test('one control for picking up and putting down, with only the two choices while carrying', () => {
  assert.deepEqual(short({ pickup: true, kick: true, wave: true }), ['G Pick up', 'H Wave', 'X Kick'])
  assert.ok(short({ pickup: true, car: 'Open' }).includes('E Open'))
  assert.deepEqual(short({ carrying: true }), ['Q Throw', 'G Set down'])
  assert.deepEqual(hints('pad', { kind: 'foot', carrying: true }).map(([k]) => k), ['LB', 'LT'])
  assert.deepEqual(hints('touch', { kind: 'foot', carrying: true }), [])
})

test('the hook borrows the hand and foot controls only while equipped', () => {
  const hook = { mode: 'aim', count: 0, label: '24 m', ready: true } as const
  assert.ok(hints('keys', { kind: 'foot', canHook: true }).some(([k, v]) => k === 'Z' && v === 'Hook'))
  assert.deepEqual(short({ hook, kick: true, car: 'Open' }), ['Q Pull', 'E Pin', 'Z Stow'])
  assert.deepEqual(short({ hook: { ...hook, mode: 'link' } }), ['Q Cancel', 'E Link', 'Z Stow'])
  assert.deepEqual(short({ hook: { ...hook, mode: 'cast' } }), ['Q Cancel', 'Z Stow'])
  assert.deepEqual(short({ hook: { ...hook, mode: 'pull' } }), ['Q Release', 'E Swing', 'Space Jump off', 'Z Stow'])
  assert.deepEqual(short({ hook: { ...hook, mode: 'vault' } }), ['Q Release', 'Space Jump off', 'Z Stow'])
  const swing = { kind: 'foot', hook: { ...hook, mode: 'swing', count: 1 } } as const
  assert.deepEqual(hints('pad', swing).map(([k, v]) => k + ' ' + v),
    ['LB Release', 'B Reel', 'A Jump off', 'Click RS Cut last', '↑ Stow'])
  assert.deepEqual(hints('touch', swing), [])
})

test('only offer a second jump while there is room to flip', () => {
  const ready = { kind: 'foot', flip: 'ready' } as const
  assert.deepEqual(short(ready), ['Space Flip', 'S + Space Backflip'])
  assert.deepEqual(hints('pad', ready).map(([, label]) => label), ['Flip', 'Backflip'])
  assert.deepEqual(hints('touch', ready), [])
  assert.deepEqual(short({ flip: 'turning' }), [])
  assert.deepEqual(short({}), ['Space Jump', 'Q Smack', 'M Street map'])
})

test('a punch offers a quick rise on the same keys that steer or flop in flight', () => {
  for (const kind of ['flight', 'down'] as const) {
    const m = { kind, again: 'Retry', tantrum: false, flop: true, grab: true, pose: true }
    assert.deepEqual(hints('keys', { ...m, recover: true }), [['W / ↑ / Space', 'Get up', true]])
    assert.ok(hints('keys', m).some(([key, text]) => key === 'Space' && /flop/i.test(text)))
  }
})

test('pedal prompts follow the actual car, lift and axle state', () => {
  for (const device of ['keys', 'pad'] as const) {
    const labels = (m: Moment) => hints(device, m).map(([, text]) => text)
    assert.ok(!labels({ kind: 'foot', car: 'Get in' }).includes('Drive / reverse'))
    assert.ok(labels(driving).includes('Drive / reverse'))
    assert.ok(!labels(driving).includes('Tune car'))
    assert.ok(!labels(driving).includes('Boost'))
    assert.deepEqual(hints(device, { ...driving, boost: true }, 'moving')[1],
      [device === 'keys' ? 'Hold N' : 'Hold ←', 'Boost', true])
    assert.ok(!labels({ ...driving, boost: true, passenger: true }).includes('Boost'))
    assert.deepEqual(hints(device, { ...driving, tune: true }, 'rest')[0], [device === 'keys' ? 'Q' : '↑', 'Tune car', true])
    assert.deepEqual(labels({ ...driving, passenger: true, pedals: 'held', nextSeat: 'Rear right' }),
      ['Seat · Rear right', 'Get out', 'Street map'])
    assert.deepEqual(labels({ ...driving, pedals: 'held' }), ['Get out', 'View', 'Street map'])
    assert.deepEqual(labels({ ...driving, pedals: 'held', view: false, horn: false }), ['Get out', 'Street map'])
    assert.deepEqual(labels({ ...driving, pedals: 'brake' }), ['Brake', 'Get out', 'Street map'])
  }
})

test('spent nerve, a slow fall and a prone player only offer available moves', () => {
  const spent = { kind: 'flight', again: 'Retry', tantrum: false, flop: false, grab: false, pose: false } as const
  assert.deepEqual(hints('keys', spent).map(([, text]) => text), ['Steer', 'Finish', 'Retry'])
  assert.deepEqual(hints('pad', { ...spent, kind: 'down', tantrum: true }).map(([, text]) => text), ['Finish', 'Tantrum', 'Retry'])
})
