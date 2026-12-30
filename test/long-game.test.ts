import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeRng } from '../src/core/math.ts'
import { parseSave, sitter } from '../src/core/save.ts'
import { needed, perksAt, rankName, rankOf } from '../src/rules/career.ts'
import type { Part } from '../src/rules/claim.ts'
import type { FlingFacts } from '../src/rules/clauses.ts'
import { dareMeter, darePay, dareText, isDare, progress, topUp } from '../src/rules/dares.ts'
import { speedIn, speedText } from '../src/core/speed.ts'
import { discover, GNOMES } from '../src/rules/secrets.ts'
import { stageOf, weather, type Wear } from '../src/rules/wear.ts'

test('ranks never run out and never go backwards', () => {
  for (let r = 1; r < 60; r++) {
    assert.ok(needed(r + 1) > needed(r))
    assert.equal(rankOf(needed(r)), r)
    assert.equal(rankOf(needed(r + 1) - 1), r)
  }
  assert.notEqual(rankName(40), rankName(41))
  assert.ok(perksAt(10).tape > perksAt(1).tape && perksAt(8).tantrums === 3)
})

test('there are always three different dares, readable and paid', () => {
  const rng = makeRng(5)
  for (let rank = 1; rank < 40; rank++) {
    const list = topUp(rng, [{ what: 'motor', n: 2 }], rank)
    assert.equal(new Set(list.map((d) => d.what)).size, 3)
    for (const d of list) assert.ok(isDare(d) && darePay(d) >= 300 && darePay(d) < 60000 && !/NaN|undefined/.test(dareText(d)), JSON.stringify(d))
  }
})

test('dares read the facts they talk about', () => {
  const f: FlingFacts = { total: 0, bestChain: 7, hardest: 30, partsHurt: 4, airTime: 3.9, height: 22, distance: 90.6, rooms: 2, doors: 1, signs: 0, blasts: 3, slaps: 1, felled: 1, covers: new Map([['glass', 5]]), marks: new Set() }
  assert.deepEqual((['glass', 'motor', 'speed', 'air', 'distance', 'chain', 'rooms'] as const).map((what) => progress({ what, n: 1 }, f)), [5, 0, 108, 3, 90, 7, 2])
})

test('changing speed units never awards a dare before the impact qualifies', () => {
  assert.equal(speedIn(160.9344, true), 100)
  assert.equal(speedText(20), '72\u00a0km/h')
  assert.equal(speedText(20, true), '45\u00a0mph')
  assert.equal(speedText(12.9, true), '29\u00a0mph')
  const d = { what: 'speed', n: 100 } as const
  assert.equal(dareText(d), 'Hit something at 100 km/h')
  assert.equal(dareText(d, true), 'Hit something at 62 mph')
  assert.deepEqual(dareMeter({ what: 'height', n: 25 }, true), dareMeter({ what: 'height', n: 25 }))
  for (let n = 90; n <= 170; n++) for (const kph of [0, n - .001, n, n + .001, n + 20]) {
    const facts = { hardest: kph / 3.6 } as FlingFacts
    const dare = { ...d, n }
    const a = dareMeter(dare, false, facts), b = dareMeter(dare, true, facts)
    assert.equal(a.id, b.id)
    assert.equal(b.have >= b.need, progress(dare, facts) >= n)
  }
})

test('injuries build up over repeated flings and heal when left alone', () => {
  const hard = new Map<Part, number>([['head', 60], ['armL', 12]])
  let w: Wear = {}
  const seen: number[] = []
  for (let i = 0; i < 6; i++) {
    w = weather(w, hard)
    seen.push(stageOf(w.head))
  }
  assert.deepEqual(seen, [2, 2, 3, 3, 3, 3])
  assert.ok((w.head ?? 0) > (w.armL ?? 0))
  for (let i = 0; i < 20; i++) w = weather(w, new Map())
  assert.deepEqual(w, {})
})

test('the last gnome completes the set, once', () => {
  const found: string[] = []
  for (let i = 0; i < GNOMES; i++) found.push(...discover(found, `gnome${i}`))
  assert.equal(found.at(-1), 'gnomes')
  assert.deepEqual(discover(found, 'gnome3'), [])
})

test('long-game progress survives a reload and junk does not', () => {
  const s = parseSave(JSON.stringify({ secrets: ['disco', 'disco', 4], dares: [{ what: 'motor', n: 2 }, { what: 'crime', n: 1 }, { what: 'glass', n: -4 }], wear: { head: 99, tail: 2 } }))
  assert.deepEqual(s.secrets, ['disco'])
  assert.deepEqual(s.dares, [{ what: 'motor', n: 2 }])
  assert.deepEqual(s.people.gary.wear, { head: 4 })
})

test('money, clothes and injuries belong to one person', () => {
  const s = parseSave(null)
  s.people.gary.wear = { chest: 2 }
  s.people.gary.cash = 500
  s.hired.push('nana')
  s.outfit = 'nana'
  const back = parseSave(JSON.stringify(s))
  assert.deepEqual([sitter(back).wear, sitter(back).cash], [{}, 0])
  back.outfit = 'gary'
  assert.deepEqual([sitter(back).wear, sitter(back).cash], [{ chest: 2 }, 500])
})

test('a career from the days of one shared wallet loses nothing', () => {
  const s = parseSave(JSON.stringify({ lifetime: 80000, cash: 1000, outfit: 'nana', wear: { head: 1 }, owned: ['bubble', 'viking'], worn: { body: 'bubble', hat: 'viking' }, upgrades: { tape: 2 } }))
  assert.deepEqual(s.hired, ['gary', 'nana', 'dusty'])
  assert.deepEqual(sitter(s), { cash: 86000, owned: ['bubble'], worn: { body: 'bubble' }, upgrades: { tape: 2 }, stock: {}, wear: { head: 1 } })
  assert.deepEqual(s.people.gary.wear, {})
})

test('nobody sits in the chair without being hired', () => {
  const s = parseSave(JSON.stringify({ people: { unit: { cash: 5 } }, hired: ['nobody'], outfit: 'unit' }))
  assert.deepEqual([s.hired, s.outfit], [['gary'], 'gary'])
})
