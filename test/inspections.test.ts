import assert from 'node:assert/strict'
import { test } from 'node:test'
import { backup, mergeSave, parseSave, readBackup } from '../src/core/save.ts'
import { Inspections } from '../src/game/inspections.ts'
import type { Address } from '../src/game/guide.ts'
import type { Suite } from '../src/world/shell.ts'

const room = (number: number) => ({ number, lost: false } as Suite)
const office = (name: string, ...floors: Suite[][]) => ({
  name, building: { spec: { name } }, floors: floors.map((rooms, level) => ({ rooms, level })),
} as Address)

test('floor, address and final rewards replace one another and survive a reload', () => {
  const book = new Inspections(), save = parseSave(null)
  const a = room(1), b = room(2), c = room(101), d = room(1)
  const hq = office('HQ', [a, b], [c]), bank = office('Bank', [d])
  book.indexTown([hq, bank])
  assert.equal(book.total, 4)
  b.lost = true
  assert.equal(book.enter(a, save), null, 'the missing room still counts')
  assert.equal(book.progress(hq), '1/3')
  b.lost = false
  assert.equal(book.enter(b, save)?.fee, 500)
  const next = readBackup(backup(save))!
  const after = new Inspections()
  after.indexTown([bank, hq])
  after.recall(next)
  assert.equal(after.count, 2)
  assert.equal(after.enter(b, next), null)
  assert.equal(after.enter(c, next)?.fee, 2500)
  assert.equal(after.progress(hq), '✓')
  assert.equal(after.enter(d, next)?.fee, 10000)
  assert.equal(after.enter(d, next), null)
  assert.equal(after.count, after.total)
})

test('both tabs keep their room stamps, without counting the same door twice', () => {
  const old = parseSave(null), first = parseSave('{"inspections":["HQ#1","HQ#101"]}')
  const other = parseSave('{"inspections":["HQ#1","Bank#2","HQ#0","HQ#1","",false,1]}')
  assert.deepEqual(other.inspections, ['HQ#1', 'Bank#2'])
  mergeSave(first, old, other)
  assert.deepEqual(first.inspections, ['HQ#1', 'Bank#2', 'HQ#101'])
  assert.deepEqual(readBackup(backup(first)), first)
  assert.deepEqual(readBackup(backup(old)), old)
  assert.equal(readBackup(backup(first).replace('HQ#1', 'HQ#-1')), null)
})
