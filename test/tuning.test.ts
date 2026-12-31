import assert from 'node:assert/strict'
import test from 'node:test'
import { backup, mergeSave, parseSave, readBackup, sitter } from '../src/core/save.ts'
import { MOTORS, power } from '../src/world/cars/motors.ts'
import { Bill, fitMotor, optionsFor, type Fit, type TypeOfCar } from '../src/rules/tuning.ts'

const sport: TypeOfCar = { motor: MOTORS.sport, truck: false, laden: false }
const van: TypeOfCar = { motor: MOTORS.panel, truck: true, laden: false }
const key = 'lot.4000.15800'
const other = 'road.2'
const start = () => {
  const save = parseSave(null)
  sitter(save).cash = 10000
  return save
}

test('the bill is a preview until confirmed, charges only new parts once and remembers stock', () => {
  const save = start(), me = sitter(save)
  const cart = new Bill(key, sport, save.tuning)
  const snapshot = backup(save)
  cart.choose('paint', 'plum')
  cart.choose('paint', 'lagoon')
  cart.choose('engine', 'sport')
  const amount = cart.price
  assert.ok(amount > 0)
  assert.equal(backup(save), snapshot)
  assert.equal(cart.confirm(save, me), 'fitted')
  assert.equal(me.cash, 10000 - amount)
  assert.deepEqual(save.tuning![key]!.fitted, { paint: 'lagoon', engine: 'sport' })
  assert.equal(cart.confirm(save, me), 'same')
  assert.equal(me.cash, 10000 - amount)
  const refit = new Bill(key, sport, save.tuning)
  refit.choose('paint')
  assert.equal(refit.price, 0)
  assert.equal(refit.confirm(save, me), 'fitted')
  assert.deepEqual(save.tuning![key]!.fitted, { engine: 'sport' })
  refit.choose('paint', 'lagoon')
  assert.equal(refit.price, 0)
  assert.equal(refit.confirm(save, me), 'fitted')
  assert.equal(me.cash, 10000 - amount)
  assert.deepEqual(readBackup(backup(save)), save)
})

test('stale and unaffordable bills leave the car and wallet intact', () => {
  const save = start(), me = sitter(save)
  const first = new Bill(key, sport), second = new Bill(key, sport)
  first.choose('engine', 'race')
  second.choose('rims', 'spokes')
  me.cash = first.price - 1
  assert.equal(first.confirm(save, me), 'short')
  assert.equal(save.tuning, undefined)
  assert.equal(me.cash, first.price - 1)
  me.cash++
  assert.equal(first.confirm(save, me), 'fitted')
  assert.equal(me.cash, 0)
  const snapshot = backup(save)
  assert.equal(second.confirm(save, me), 'changed')
  assert.equal(backup(save), snapshot)
})

test('parked and stolen cars keep separate parts after reload, backup and simultaneous play', () => {
  const was = start(), a = start(), b = start()
  for (const [s, id] of [[a, key], [b, other]] as const) {
    const cart = new Bill(id, sport)
    cart.choose('rims', 'spokes')
    assert.equal(cart.confirm(s, sitter(s)), 'fitted')
  }
  const cash = sitter(a).cash + sitter(b).cash - sitter(was).cash
  mergeSave(a, was, b)
  assert.equal(sitter(a).cash, cash)
  assert.deepEqual(Object.keys(a.tuning!).sort(), [key, other])
  assert.deepEqual(parseSave(JSON.stringify(a)), a)
  assert.deepEqual(readBackup(backup(a)), a)
  assert.equal(Object.hasOwn(readBackup(backup(was))!, 'tuning'), false)
  const c = structuredClone(a), d = structuredClone(a)
  const paint = new Bill(key, sport, c.tuning), tune = new Bill(key, sport, d.tuning)
  paint.choose('paint', 'lagoon')
  tune.choose('engine', 'sport')
  paint.confirm(c, sitter(c))
  tune.confirm(d, sitter(d))
  mergeSave(c, a, d)
  assert.deepEqual(c.tuning![key]!.fitted, { paint: 'lagoon', rims: 'spokes', engine: 'sport' })
  assert.deepEqual(readBackup(backup(c)), c)
})

test('invalid car keys, parts, duplicate or unfunded selections fail the strict backup check', () => {
  for (const bad of [
    { owned: [], fitted: { paint: 'plum' } }, { owned: ['fake'], fitted: {} },
    { owned: ['lagoon'], fitted: { engine: 'lagoon' } },
    { owned: ['lagoon', 'lagoon'], fitted: { paint: 'lagoon' } },
    { owned: [], fitted: { nos: 'unknown' } },
  ]) {
    const file = JSON.parse(backup(start()))
    file.career.tuning = { [key]: bad }
    assert.equal(readBackup(JSON.stringify(file)), null)
    const parsed = parseSave(JSON.stringify(file.career))
    assert.deepEqual(readBackup(backup(parsed)), parsed)
  }
  const file = JSON.parse(backup(start()))
  file.career.tuning = { ['__proto__']: { owned: [], fitted: {} } }
  assert.equal(readBackup(JSON.stringify(file)), null)
})

test('only compatible parts are offered and an upgrade changes real forward motion on one motor', () => {
  const byCar = (type: TypeOfCar) => optionsFor(type).map(p => p.slot)
  assert.ok(byCar(sport).includes('wing'))
  for (const type of [van, { ...sport, laden: true }]) {
    assert.ok(!byCar(type).includes('wing'))
    const bill = new Bill(key, type)
    bill.choose('wing', 'foil')
    assert.equal(bill.changed, false)
  }
  assert.ok(!byCar({ ...van, motor: MOTORS.float }).includes('engine'))
  const run = (fit: Fit, seconds: number) => {
    const motor = fitMotor(sport.motor, fit)
    let speed = 0
    for (let i = 0; i < 60 * seconds; i++) speed = power(motor, 1 / 60, speed, 1, false, 1, false, false)
    return speed
  }
  assert.equal(fitMotor(sport.motor, {}), MOTORS.sport)
  for (const t of [1, 8]) {
    assert.ok(run({ engine: 'race' }, t) > run({ engine: 'sport' }, t))
    assert.ok(run({ engine: 'sport' }, t) > run({}, t))
  }
  assert.equal(MOTORS.sport.top, 26.7)
  assert.equal(MOTORS.sport.pull, 13.17)
})
