import assert from 'node:assert/strict'
import { test } from 'node:test'
import { backup, canSave, previousSave, readBackup, replacedSave, replaceSave, firstVisit, loadSave, mergeSave, parseSave, refreshSave, storeSave } from '../src/core/save.ts'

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

test('older save files still load, and each route keeps the fastest time across tabs', () => {
  const old = parseSave(null)
  assert.equal(Object.hasOwn(old, 'times'), false)
  assert.deepEqual(readBackup(backup(old)), old)
  const a = parseSave('{"times":{"lunch":2322,"bank":4256}}')
  const b = parseSave('{"times":{"lunch":2201,"bank":4400,"hotel":3240}}')
  mergeSave(a, old, b)
  assert.deepEqual(a.times, { lunch: 2201, bank: 4256, hotel: 3240 })
  assert.deepEqual(readBackup(backup(a)), a)
  for (const times of [{ office: 0 }, { lunch: -1 }, { bank: 33.4 }, { extra: 42 }, { bank: '42' }]) {
    const raw = { ...a, times }
    assert.equal(readBackup(JSON.stringify({ game: 'Act of Clod', version: 1, career: raw })), null)
    assert.deepEqual(parseSave(JSON.stringify(raw)).times, {})
  }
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

test('free roam remembers visits, including ones made from another tab', () => {
  const fresh = parseSave(null)
  const a = parseSave(JSON.stringify({ setup: { mode: 'roam' }, visits: ['The Old Bank', 42, 'The Old Bank', ''] }))
  assert.equal(a.setup.mode, 'roam')
  assert.deepEqual(a.visits, ['The Old Bank'])
  const b = parseSave(JSON.stringify({ visits: ['Plaza East', 'The Old Bank'] }))
  mergeSave(a, fresh, b)
  assert.deepEqual(a.visits.sort(), ['Plaza East', 'The Old Bank'])
  assert.equal(a.setup.mode, 'roam')
  assert.deepEqual(fresh.visits, [])
})

test('career backups round trip and malformed files never become empty careers', () => {
  const s = parseSave(JSON.stringify({ visits: ['HQ'], lifetime: 1050, flings: 9, settings: { hints: false, calm: true, replay: false } }))
  const text = backup(s)
  assert.deepEqual(readBackup(text), s)
  for (const raw of ['null', '{}', '[1,2]', text.slice(0, -1), JSON.stringify({ game: 'Act of Clod', version: 1, career: {} }),
    JSON.stringify({ game: 'Act of Clod', version: 2, career: s }), JSON.stringify({ ...s })]) assert.equal(readBackup(raw), null)
  assert.deepEqual([s.settings.calm, s.settings.hints, s.settings.replay], [true, false, false])
})

test('a v1 import must account for every wallet, count and setting before offering replacement', () => {
  const s = parseSave(null)
  s.hired.push('unit', 'nana')
  s.people.unit.wear.head = 2.19
  const exported = JSON.parse(backup(s))
  assert.deepEqual(readBackup(backup(s))?.hired, ['gary', 'nana', 'unit'])
  for (const changes of [
    { lifetime: -1 }, { flings: 1.5 }, { best: { annual: -50 } }, { visits: undefined },
    { dares: [{ what: 'air', n: 0 }] }, { settings: { ...s.settings, music: 6 } }, { setup: {} },
    { people: { ...s.people, unit: undefined } }, { people: { ...s.people, nana: {} } },
    { people: { ...s.people, dusty: { ...s.people.dusty, cash: 0.5 } } },
    { people: { ...s.people, gary: { ...s.people.gary, owned: ['missing'] } } },
  ]) {
    assert.equal(readBackup(JSON.stringify({ ...exported, career: { ...s, ...changes } })), null)
  }
})

test('an old tab can export its remaining work but cannot merge it into a replacement career', () => {
  const d = disk(JSON.stringify({ visits: ['The Old Bank'], lifetime: 2150 })), old = loadSave()
  const other = parseSave(JSON.stringify({ visits: ['Clod Mutual HQ'], lifetime: 350 }))
  const replacement = JSON.stringify({ ...other, generation: 1 })
  d.text = replacement
  old.lifetime += 100
  storeSave(old)
  assert.equal(replacedSave(), true)
  assert.equal(d.text, replacement)
  assert.equal(readBackup(backup(old))?.lifetime, 2250)
  assert.deepEqual(old.visits, ['The Old Bank'])
  const next = loadSave()
  assert.deepEqual(next, other)
  assert.equal(replacedSave(), false)
  storeSave(next)
  assert.equal(JSON.parse(d.text).generation, 1)
  assert.equal('generation' in JSON.parse(backup(next)).career, false)
})

test('the previous career survives an import, a full disk, and other tabs changing the preview', () => {
  const key = 'act-of-clod.v1'
  const data = new Map([[key, JSON.stringify({ lifetime: 1200 })]])
  let full = false
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, value: string) => {
      if (full && k === key) throw new Error('full')
      data.set(k, value)
    },
  } })
  const old = loadSave(), next = parseSave(JSON.stringify({ lifetime: 8000, visits: ['Old Bank'] }))
  const preview = backup(old)
  data.set(key, JSON.stringify({ lifetime: 1500 }))
  assert.equal(replaceSave(old, next, preview), 'changed')
  refreshSave(old)
  assert.equal(replaceSave(old, next, preview), 'changed')
  assert.equal(replaceSave(old, next, backup(old)), 'ok')
  assert.deepEqual(loadSave(), next)
  assert.deepEqual(previousSave(), old)
  full = true
  assert.equal(replaceSave(next, old, backup(next)), 'full')
  assert.deepEqual(previousSave(), old)
  assert.deepEqual(loadSave(), next)
  storeSave(next)
  assert.equal(canSave(), false)
  full = false
  storeSave(next)
  assert.equal(canSave(), true)
  assert.equal(replaceSave(next, old, backup(next)), 'ok')
  assert.deepEqual(loadSave(), old)
  assert.deepEqual(previousSave(), next)
})

test('graphics preferences survive a backup, including careers that predate the adaptive switch', () => {
  const old = parseSave('{"settings":{"quality":"mid"}}')
  assert.equal(old.settings.adaptive, undefined)
  assert.deepEqual(readBackup(backup(old)), old)
  old.settings.adaptive = false
  assert.deepEqual(readBackup(backup(old)), old)
  assert.equal(readBackup(backup(old).replace('"adaptive":false', '"adaptive":1')), null)
})

test('a speed preference survives a save, a file and a refresh from another tab', () => {
  const old = parseSave('{"flings":8}')
  assert.equal(old.settings.mph, undefined)
  assert.deepEqual(readBackup(backup(old)), old)
  const s = parseSave(JSON.stringify(old))
  const theirs = parseSave('{"flings":8,"settings":{"mph":true}}')
  const original = s.settings
  mergeSave(s, old, theirs)
  assert.equal(original.mph, true)
  assert.deepEqual(readBackup(backup(s)), s)
  assert.equal(readBackup(backup(s).replace('"mph":true', '"mph":"yes"')), null)
  s.settings.mph = false
  assert.equal(readBackup(backup(s))?.settings.mph, false)
})
