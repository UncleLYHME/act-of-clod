import assert from 'node:assert/strict'
import test from 'node:test'
import { backup, mergeSave, parseSave, readBackup, sitter } from '../src/core/save.ts'
import { BOTTLE, burst, refillPrice, take } from '../src/rules/nitrous.ts'
import { Bill, fitMotor, type TypeOfCar } from '../src/rules/tuning.ts'
import { MOTORS, power } from '../src/world/cars/motors.ts'

const spot = 'lot.-9000.18100'
const hatch = { motor: MOTORS.sport, truck: false, laden: false }
const start = () => {
  const save = parseSave(null)
  sitter(save).cash = 5000
  const bill = new Bill(spot, hatch)
  bill.choose('boost', 'nitrous')
  assert.equal(bill.confirm(save, sitter(save)), 'fitted')
  return save
}

test('the two performance cars offer nitrous independently of engine tune and appearance', () => {
  const offer = (car: TypeOfCar) => new Bill(spot, car).parts.some(p => p.id === 'nitrous')
  for (const motor of Object.values(MOTORS)) {
    assert.equal(offer({ ...hatch, motor }), motor === MOTORS.sport || motor === MOTORS.stunt)
  }
  const save = start()
  const tune = new Bill(spot, hatch, save.tuning)
  tune.choose('engine', 'race')
  assert.equal(tune.confirm(save, sitter(save)), 'fitted')
  assert.equal(save.tuning![spot]!.fitted.boost, 'nitrous')
  const other = new Bill('road.1', hatch, save.tuning)
  other.choose('boost', 'nitrous')
  assert.ok(other.price > 0)
  const van = new Bill(spot, { ...hatch, motor: MOTORS.panel, truck: true })
  van.choose('boost', 'nitrous')
  van.refill()
  assert.equal(van.changed, false)
})

test('a partial bottle stays partial through a free refit and a reload, a paid top-up is explicit', () => {
  const save = start(), driver = sitter(save), spent = driver.cash
  const supply = save.tuning![spot]!
  assert.equal(supply.charge, BOTTLE)
  assert.equal(take(supply, 1.25), 1.25)
  const left = BOTTLE - 1.25
  const off = new Bill(spot, hatch, save.tuning)
  off.choose('boost')
  assert.equal(off.confirm(save, driver), 'fitted')
  assert.equal(save.tuning![spot]!.charge, left)
  const reload = readBackup(backup(save))!, bill = new Bill(spot, hatch, reload.tuning)
  bill.choose('boost', 'nitrous')
  assert.equal(bill.price, 0)
  assert.equal(bill.confirm(reload, sitter(reload)), 'fitted')
  assert.equal(reload.tuning![spot]!.charge, left)
  assert.equal(sitter(reload).cash, spent)
  bill.refill()
  const price = refillPrice(left)
  assert.ok(price > 0 && price < refillPrice(0))
  assert.equal(bill.price, price)
  assert.equal(reload.tuning![spot]!.charge, left)
  bill.choose('boost', 'nitrous')
  assert.equal(bill.changed, false)
  bill.refill()
  assert.equal(bill.confirm(reload, sitter(reload)), 'fitted')
  assert.equal(bill.confirm(reload, sitter(reload)), 'same')
  assert.equal(sitter(reload).cash, spent - price)
  assert.equal(reload.tuning![spot]!.charge, BOTTLE)
  bill.refill()
  assert.equal(bill.changed, false)
})

test('a dry bottle cannot buy a fill on credit or reset a newer balance', () => {
  const save = start(), driver = sitter(save)
  const order = save.tuning![spot]!
  const quote = new Bill(spot, hatch, save.tuning)
  quote.choose('paint', 'lagoon')
  assert.equal(take(order, 10), BOTTLE)
  assert.equal(take(order, .1), 0)
  assert.equal(order.charge, 0)
  assert.equal(quote.confirm(save, driver), 'changed')
  const top = new Bill(spot, hatch, save.tuning)
  top.refill()
  driver.cash = top.price - 1
  assert.equal(top.confirm(save, driver), 'short')
  assert.equal(order.charge, 0)
  driver.cash++
  assert.equal(top.confirm(save, driver), 'fitted')
  assert.equal(driver.cash, 0)
  assert.equal(save.tuning![spot]!.charge, BOTTLE)
})

test('the save merges consumption in different tabs and rejects malformed supply', () => {
  const was = start(), a = structuredClone(was), b = structuredClone(was)
  take(a.tuning![spot]!, .25)
  take(b.tuning![spot]!, .75)
  mergeSave(a, was, b)
  assert.equal(a.tuning![spot]!.charge, BOTTLE - 1)
  for (const bad of [-.5, BOTTLE + .1, '5', null, undefined]) {
    const file = JSON.parse(backup(was))
    file.career.tuning[spot].charge = bad
    assert.equal(readBackup(JSON.stringify(file)), null)
  }
  const file = JSON.parse(backup(was))
  file.career.tuning[spot].owned = []
  file.career.tuning[spot].fitted = {}
  assert.equal(readBackup(JSON.stringify(file)), null)
})

test('a burst raises acceleration and top speed on the current tune, metered in simulation time', () => {
  for (const m of [MOTORS.sport, fitMotor(MOTORS.stunt, { engine: 'race' })]) {
    const base = { ...m }, fast = burst(m)
    assert.ok(fast.top > m.top && fast.pull > m.pull)
    assert.equal(fast.brake, m.brake)
    assert.equal(fast.reverse, m.reverse)
    for (const hz of [30, 60, 120]) {
      const bottle = { charge: BOTTLE }
      let v = 0, ref = 0
      for (let i = 0; i < hz * BOTTLE; i++) {
        const h = 1 / hz
        assert.ok(take(bottle, h) > 0)
        v = power(fast, h, v, 1, false, 1, false, false)
        ref = power(m, h, ref, 1, false, 1, false, false)
        assert.ok(v > ref)
      }
      assert.equal(take(bottle, 1 / hz), 0)
      assert.equal(bottle.charge, 0)
      assert.equal(v, fast.top)
      assert.equal(ref, m.top)
      assert.deepEqual(m, base)
    }
  }
})

test('holding the throttle after a burst coasts down to the governor without applying the brakes', () => {
  const m = MOTORS.sport, fast = burst(m).top
  const after = (gas: number, brake = false, belt = false, water = false) =>
    power(m, .1, fast, gas, brake, 1, belt, water)
  const coast = after(0)
  assert.ok(coast < fast && coast > m.top)
  assert.equal(after(1), coast)
  assert.equal(after(.5), coast)
  assert.ok(after(-1) < coast && after(1, true) < coast)
  assert.ok(after(1, false, true) < coast && after(1, false, false, true) < coast)
  assert.equal(power(m, .1, m.top + .01, 1, false, 1, false, false), m.top)
})

test('a paid refill and another tab driving the same car preserve both the charge and the bill', () => {
  const was = start()
  take(was.tuning![spot]!, 2)
  const filling = structuredClone(was), driving = structuredClone(was)
  const bill = new Bill(spot, hatch, filling.tuning)
  bill.refill()
  assert.equal(bill.price, 50)
  assert.equal(bill.confirm(filling, sitter(filling)), 'fitted')
  take(driving.tuning![spot]!, .75)
  for (const [local, remote] of [[driving, filling], [filling, driving]] as const) {
    const merged = structuredClone(local), inCar = merged.tuning![spot]!
    mergeSave(merged, was, remote)
    assert.equal(merged.tuning![spot], inCar)
    assert.equal(inCar.charge, BOTTLE - .75)
    assert.equal(sitter(merged).cash, sitter(was).cash - 50)
  }
})
