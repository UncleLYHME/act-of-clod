import assert from 'node:assert/strict'
import { test } from 'node:test'
import { backup, mergeSave, parseSave, readBackup } from '../src/core/save.ts'
import { collect, OUTINGS, type Outing } from '../src/rules/outings.ts'
import { attractions } from '../src/game/places.ts'

test('each activity has a single place and a distinct way to earn a stamp', () => {
  const map = attractions().places.map(p => p.symbol)
  assert.deepEqual(map.sort(), Object.keys(OUTINGS).sort())
  assert.equal(new Set(Object.values(OUTINGS)).size, map.length)
  assert.equal(collect([], new Set(['bell', 'plunge', 'office', 'toString', 'clock'])), null)
  assert.deepEqual(collect([], new Set(['peal', 'packed'])), { stamps: ['clock', 'fish'], fee: 0 })
})

test('simultaneous finishes cross each town bonus exactly once', () => {
  const all = Object.values(OUTINGS)
  let done: Outing[] = []
  for (const [n, fee] of [[5, 0], [7, 2500], [11, 0], [12, 5000], [18, 0], [all.length - 1, 0], [all.length, 10000]] as const) {
    const marks = new Set(all.slice(0, n))
    const prize = collect(done, marks)!
    assert.equal(prize.fee, fee)
    assert.equal(prize.stamps.length, n)
    done = prize.stamps
    assert.equal(collect(done, marks), null)
  }
  assert.equal(collect([], new Set(all))?.fee, 17500)
})

test('an older career, a second tab and a backup keep room and outing stamps separate', () => {
  const old = parseSave(null)
  assert.ok(!Object.hasOwn(old, 'outings'))
  assert.deepEqual(readBackup(backup(old)), old)
  const a = parseSave('{"outings":["garden","castle","castle","peal",null,false,"toString"]}')
  assert.deepEqual(a.outings, ['garden', 'castle'])
  const b = parseSave('{"outings":["ramp","castle"],"inspections":["HQ#4"]}')
  mergeSave(a, old, b)
  assert.deepEqual(a.outings, ['ramp', 'castle', 'garden'])
  assert.deepEqual(a.inspections, ['HQ#4'])
  assert.equal(collect(a.outings, new Set(['castle', 'glasshouse', 'stunt'])), null)
  assert.deepEqual(readBackup(backup(a)), a)
  assert.equal(readBackup(backup(a).replace('"ramp"', '"bad"')), null)
})
