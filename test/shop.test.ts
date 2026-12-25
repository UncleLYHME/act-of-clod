import { plainGear } from '../src/rules/gear.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSave } from '../src/core/save.ts'
import { ITEMS, shelf, SLOTS, type Item } from '../src/rules/catalogue.ts'
import { PEOPLE, PERSON_IDS } from '../src/rules/people.ts'
import { buy, emptyWallet, EXTRAS, gearOf, onSale, priceOf, stockUp, upgrade, UPGRADES, useExtras, wear } from '../src/rules/shop.ts'

const item = (id: string): Item => ITEMS.find((i) => i.id === id) ?? assert.fail(id)

test('buying takes the money once, puts it on, and one slot holds one thing', () => {
  const w = { ...emptyWallet(), cash: 100000 }
  assert.ok(buy(w, item('cone'), null))
  assert.ok(buy(w, item('viking'), null))
  assert.equal(w.cash, 7000)
  assert.deepEqual(w.worn, { hat: 'viking' })
  assert.equal(buy(w, item('viking'), null), false)
  assert.equal(buy(w, item('crown'), null), false)
  assert.equal(w.cash, 7000)
  wear(w, item('viking'))
  assert.deepEqual(w.worn, {})
  wear(w, item('crown'))
  assert.deepEqual(w.worn, {})
})

test('gear only counts while it is worn, on the person it was made for', () => {
  const w = { ...emptyWallet(), cash: 1e6 }
  buy(w, item('viking'), null)
  buy(w, item('plate'), null)
  assert.ok(gearOf('dusty', w).breach < 0.7)
  assert.equal(gearOf('gary', w).breach, 1)
  wear(w, item('plate'))
  assert.equal(gearOf('dusty', w).breach, 0.85)
})

test('upgrades stack and get dearer', () => {
  const w = { ...emptyWallet(), cash: 1e6 }, premium = UPGRADES.find((u) => u.id === 'premium') ?? assert.fail()
  const tip = gearOf('gary', w).tip
  upgrade(w, premium)
  const before = w.cash
  upgrade(w, premium)
  assert.ok(before - w.cash > premium.price)
  assert.ok(Math.abs(gearOf('gary', w).tip - tip - 0.04) < 1e-9)
})

test('everybody is better at something and worse at something', () => {
  // lower is better for these
  const flip = new Set(['breach', 'soft']), plain = plainGear()
  for (const id of PERSON_IDS) {
    const g = gearOf(id, emptyWallet()), signs = (Object.keys(plain) as (keyof typeof plain)[]).map((k) => Math.sign(g[k] - plain[k]) * (flip.has(k) ? -1 : 1))
    assert.ok(signs.includes(1) && signs.includes(-1), id)
    assert.ok(PEOPLE[id].fee > 0 || id === 'gary')
  }
})

test('supplies are used up by one fling', () => {
  const w = { ...emptyWallet(), cash: 50000 }
  for (const e of EXTRAS) stockUp(w, e)
  assert.equal(useExtras(w).size, 3)
  assert.equal(useExtras(w).size, 0)
})

test('the sale is never something you own, and ends when the shop is empty', () => {
  const owned = ITEMS.slice(0, 20).map((i) => i.id)
  for (let n = 0; n < 60; n++) {
    const id = onSale(ITEMS, owned, n)
    assert.ok(id && !owned.includes(id))
    assert.ok(priceOf(item(id), id) < item(id).price)
  }
  assert.equal(onSale(ITEMS, ITEMS.map((i) => i.id), 3), null)
})

test('every shop has something for every part of the body, and ids are unique', () => {
  for (const id of PERSON_IDS) for (const s of SLOTS) assert.ok(shelf(id).some((i) => i.slot === s), `${id} ${s}`)
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length)
})

test('a save keeps its wardrobe and a doctored one gets nothing', () => {
  const s = parseSave(null), gary = s.people.gary
  gary.cash = 90000
  buy(gary, item('mullet'), null)
  assert.deepEqual(parseSave(JSON.stringify(s)).people.gary.worn, { hair: 'mullet' })
  assert.equal(parseSave(JSON.stringify({ lifetime: 1234 })).people.gary.cash, 1234)
  const bad = parseSave(JSON.stringify({ people: { gary: { cash: -5, owned: ['nope', 'rocket'], worn: { hat: 'crown', back: 'rocket' }, upgrades: { tape: 999 }, stock: { bomb: 'x' } } } })).people.gary
  assert.deepEqual([bad.cash, bad.owned, bad.worn, bad.upgrades.tape, bad.stock.bomb], [0, [], {}, 8, 0])
})

test('the sale moves on after every fling, however little is left on the shelf', () => {
  for (const id of PERSON_IDS) {
    const all = shelf(id)
    for (let n = 2; n <= all.length; n++) {
      const owned = all.slice(n).map((i) => i.id), on = Array.from({ length: n }, (_, flings) => onSale(all, owned, flings))
      assert.equal(new Set(on).size, n, `${id} with ${n} left: ${on}`)
    }
  }
})
