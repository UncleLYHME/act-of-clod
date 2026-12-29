import assert from 'node:assert/strict'
import test from 'node:test'
import { Fare } from '../src/world/taxi/fare.ts'
import { RANKS } from '../src/world/taxi/ranks.ts'

const [start, next] = RANKS
const quote = () => new Fare(start!, next!, start!.aim)

for (const hz of [30, 60, 120]) {
  test('the taximeter follows horizontal travel at ' + hz + ' Hz and caps long detours', () => {
    const f = quote()
    assert.equal(f.amount, 60)
    const p = start!.aim.clone()
    for (let i = 1; i <= 26 * hz; i++) {
      p.z = start!.z - 9.5 * i / hz
      p.y = 1 + .38 * Math.sin(i)
      f.step(p, 1 / hz, true, 9.5, 0, false)
      if (i === 3 * hz) assert.equal(f.amount, 95)
    }
    const distance = Math.abs(start!.x - next!.x) + Math.abs(start!.z - next!.z)
    assert.equal(f.amount, 60 + 5 * Math.floor(distance / 4))
    assert.equal(f.total, f.amount + 75)
  })

  test('give the driver a moment to correct a skid at ' + hz + ' Hz', () => {
    const f = quote(), p = start!.aim
    for (let i = 0; i < hz; i++) f.step(p, 1 / hz, true, 12, i < hz * .25 ? -1.6 : .43, false)
    assert.equal(f.tipped, true)
    for (let i = 0; i < hz * .4; i++) f.step(p, 1 / hz, true, 12, 1.6, false)
    assert.equal(f.total, f.amount)
    for (let i = 0; i < 3 * hz; i++) f.step(p, 1 / hz, true, 10, 0, false)
    assert.equal(f.tipped, false)
  })
}

test('a parked or unattended taxi cannot bill for movement and impacts lose the tip once', () => {
  const f = quote(), p = start!.aim.clone()
  for (let i = 0; i < 70; i++) {
    p.x += .12
    f.step(p, 1 / 60, false, 7.2, 2.7, false)
    p.z += .12
    f.step(p, 1 / 60, true, .18, 0, false)
  }
  f.step(next!.aim, 1 / 60, true, 11, 0, false)
  assert.equal(f.total, 135)
  f.step(next!.aim, 1 / 60, false, 0, 0, true)
  f.step(next!.aim, 1 / 60, true, 0, 0, true)
  assert.equal(f.total, 60)
})
