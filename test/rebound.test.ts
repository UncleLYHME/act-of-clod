import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bounce, COMPRESSION, deflection, Rebound } from '../src/physics/rebound.ts'
import type { Thing } from '../src/physics/thing.ts'

test('a jump earns a rebound, a step does not, and an unattended mat always settles', () => {
  for (const spring of [.4, .62, .95, 1.1]) {
    assert.equal(bounce(spring, 1.5, true), 0)
    let speed = bounce(spring, 6, true)
    assert.ok(speed >= 3 && speed <= 9.8)
    if (spring >= .95) assert.ok(speed > 8)
    for (let i = 0; i < 12 && speed; i++) {
      const next = bounce(spring, speed, false)
      assert.ok(next < speed)
      speed = next
    }
    assert.equal(speed, 0)
    for (let i = 0; i < 150; i++) speed = bounce(spring, speed || 6, true)
    assert.ok(speed >= 3 && speed <= 9.8)
  }
})

test('the body loads with the fabric, releases once and cannot bank a launch off the edge', () => {
  const bed = { state: 'home' } as Thing, reb = new Rebound()
  reb.land(bed, 6, 8)
  assert.equal(reb.release(COMPRESSION / 2, bed, true), 0)
  assert.ok(reb.bend > .5 && Math.abs(reb.bend - deflection(COMPRESSION / 2, 6)) < .001)
  assert.equal(reb.release(COMPRESSION / 2, bed, true), 8)
  assert.equal(reb.release(COMPRESSION, bed, true), 0)
  for (const other of [null, { state: 'home' } as Thing, bed]) {
    reb.land(bed, 6, 8)
    assert.equal(reb.release(.01, other, other !== bed), 0)
    assert.equal(reb.release(COMPRESSION, bed, true), 0)
  }
})

test('a tap during compression pushes off at no less than an ordinary jump', () => {
  for (const spring of [.4, .95]) {
    const reb = new Rebound(), bed = { state: 'home', spec: { spring } } as Thing
    reb.land(bed, 8.5, 3.5)
    assert.equal(reb.release(.068, bed, true), 0)
    reb.push(7.2)
    assert.equal(reb.release(.1, bed, true), Math.max(7.2, bounce(spring, 8.5, true)))
  }
})
