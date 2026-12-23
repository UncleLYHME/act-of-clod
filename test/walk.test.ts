import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSave, sitter } from '../src/core/save.ts'
import { settleWalk } from '../src/game/books.ts'
import { Claim } from '../src/rules/claim.ts'
import { plainGear } from '../src/rules/gear.ts'

const walk = (tip: number, advance: number, damage: number): { cash: number; lifetime: number; payout: number | undefined } => {
  const save = parseSave(null), claim = new Claim()
  // a secret is paid the moment it is found
  sitter(save).cash = save.lifetime = advance
  claim.total = advance + damage
  const paid = settleWalk(save, { claim, advance }, { ...plainGear(), tip })
  return { cash: sitter(save).cash, lifetime: save.lifetime, payout: paid?.payout }
}

test('a secret found on a walk does not swallow the damage, whoever finds it', () => {
  assert.deepEqual(walk(-0.15, 2500, 200), { cash: 2670, lifetime: 2670, payout: 2670 })
  assert.deepEqual(walk(0.1, 2500, 200), { cash: 2720, lifetime: 2720, payout: 2720 })
  // and is not paid twice, or taxed, when it is all there was
  assert.deepEqual(walk(-0.15, 2500, 0), { cash: 2500, lifetime: 2500, payout: undefined })
  assert.deepEqual(walk(0, 0, 0), { cash: 0, lifetime: 0, payout: undefined })
})
