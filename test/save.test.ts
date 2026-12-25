import assert from 'node:assert/strict'
import { test } from 'node:test'
import { firstVisit, loadSave, mergeSave, parseSave, refreshSave, storeSave } from '../src/core/save.ts'

test('a damaged save never stops the game from starting', () => {
  const fresh = parseSave(null)
  for (const raw of ['', '{', '[]', 'null', '42', '{"lifetime":"lots","best":7,"clauses":{},"settings":null}']) assert.deepEqual(parseSave(raw), fresh)
})

test('good values survive, nonsense is clamped or dropped', () => {
  const s = parseSave(JSON.stringify({ lifetime: 12345, best: { single: 900, hacked: 1 }, clauses: ['bell', 3], settings: { volume: 9, quality: 'ultra', sensitivity: 0 } }))
  assert.equal(s.lifetime, 12345)
  assert.deepEqual(s.best, { single: 900 })
  assert.deepEqual(s.clauses, ['bell'])
  assert.equal(s.settings.volume, 1)
  assert.equal(s.settings.quality, 'high')
  assert.equal(s.settings.sensitivity, 0.2)
})

test('the Play screen remembers what was picked, and ignores weather that does not exist', () => {
  assert.deepEqual(parseSave(JSON.stringify({ setup: { mode: 'annual', time: 'night', weather: 'storm' } })).setup, { mode: 'annual', time: 'night', weather: 'storm' })
  assert.deepEqual(parseSave(JSON.stringify({ setup: { mode: 'toString', time: 'teatime', weather: 4 } })).setup, { mode: 'single', time: 'day', weather: 'clear' })
})

test('two tabs do not wipe out each other\'s progress', () => {
  const raw = JSON.stringify({ lifetime: 50000, flings: 4, people: { gary: { cash: 40000, stock: {} } }, hired: ['gary'], secrets: ['a'] })
  const was = parseSave(raw), theirs = parseSave(raw), mine = parseSave(raw)
  // the other tab earned 5,000, hired Nana and found something
  theirs.lifetime += 5000
  theirs.flings++
  theirs.people.gary.cash += 5000 - 30000
  theirs.hired = ['gary', 'nana']
  theirs.secrets.push('b')
  // this one earned 1,000 and turned the music down
  mine.lifetime += 1000
  mine.people.gary.cash += 1000
  mine.settings.music = 0
  mergeSave(mine, was, theirs)
  assert.deepEqual([mine.lifetime, mine.flings, mine.people.gary.cash], [56000, 5, 16000])
  assert.deepEqual([mine.hired, mine.secrets, mine.settings.music], [['gary', 'nana'], ['a', 'b'], 0])
})

/** Storage that two tabs share, and that can be full. */
function disk(first: string) {
  const d = { text: first, full: false }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => d.text, setItem: (_: string, v: string) => { if (d.full) throw new Error('full'); d.text = v } } })
  return d
}

test('a write that failed is not forgotten', () => {
  const d = disk(JSON.stringify({ lifetime: 100, people: { gary: { cash: 100 } } })), s = loadSave()
  d.full = true
  s.people.gary.cash += 1000
  storeSave(s)
  d.full = false
  // meanwhile, in another tab
  d.text = JSON.stringify({ lifetime: 150, people: { gary: { cash: 150 } } })
  storeSave(s)
  assert.equal(parseSave(d.text).people.gary.cash, 1150)
})

test('what another tab has spent is gone before anything is bought here', () => {
  const d = disk(JSON.stringify({ people: { gary: { cash: 4000 } } })), s = loadSave(), { gary } = s.people
  d.text = JSON.stringify({ people: { gary: { cash: 0, stock: { rage: 1 } } } })
  refreshSave(s)
  assert.deepEqual([gary.cash, gary.stock.rage], [0, 1])
  // once, however often it is asked
  refreshSave(s)
  assert.deepEqual([gary.cash, gary.stock.rage], [0, 1])
})

test('only somebody who has never been here is new', () => {
  const d = disk('')
  Object.assign(d, { text: null })
  storeSave(loadSave())
  assert.equal(firstVisit(), false, 'it has been stored since')
  Object.assign(d, { text: null })
  loadSave()
  assert.equal(firstVisit(), true)
  // no flings yet, but that is not the same thing
  d.text = JSON.stringify({ settings: { quality: 'high' } })
  loadSave()
  assert.equal(firstVisit(), false)
})
