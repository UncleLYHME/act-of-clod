import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { RAPIER } from '../src/physics/physics.ts'
import { closestFixture } from '../src/game/sitting.ts'
import { grandSquare } from '../src/world/city/square.ts'
import { room, signs } from './city-site.ts'

await RAPIER.init()
signs()

function square(t: TestContext) {
  const site = room(t)
  const { s, world } = site
  const board = grandSquare(s)
  world.step()
  return { ...site, ...board }
}

test('all three terrace rows and the seven separate columns have an approach', t => {
  const { fixtures, pos, w, rail } = square(t)
  const seats = fixtures.all.filter(f => f.thing.name === 'Brick terraces')
  assert.equal(seats.length, 48)
  for (const f of seats) {
    pos.copy(f.at)
    pos.x += Math.sin(f.yaw) * .88
    pos.z += Math.cos(f.yaw) * .88
    pos.y += .433
    const chosen = closestFixture(w, -f.yaw)
    assert.ok(chosen === f, JSON.stringify([f.at, chosen?.at]))
  }
  for (const control of rail) {
    pos.copy(control.button.at)
    pos.z += .92
    pos.y = .88
    assert.ok(closestFixture(w, 0) === control.button)
  }
})

test('press one key, see red and then gold fall, finish a line and clear it', t => {
  const { rail, game, tick, guest, items, fixtures } = square(t)
  const chips = () => items.filter(o => o.key.startsWith('control-disc') && o.shown)
  for (const col of [0, 4, 4, 1, 5, 3, 6]) {
    const key = rail[col]!
    assert.equal(key.verb, 'Drop ' + (col + 1))
    key.use(guest)
    assert.ok(rail.every(k => !k.verb))
    assert.equal(chips().length, game.turns)
    const y = chips().at(-1)!.pos.y
    tick(.188)
    assert.ok(chips().at(-1)!.pos.y < y)
    tick(3.6)
  }
  assert.equal(game.line?.[0]!.player, 'red')
  assert.equal(chips().length, 13)
  assert.ok(rail.every(k => k.verb === 'Clear'))
  rail[1]!.use(guest)
  assert.equal(game.turns, 0)
  assert.equal(chips().length, 0)
  rail[1]!.use(guest)
  tick(.99)
  rail[0]!.thing.reset()
  tick(4)
  assert.equal(game.turns, 0)
  assert.equal(chips().length, 0)
  assert.equal(fixtures.running.size, 0)
  assert.ok(rail.every(k => k.verb?.startsWith('Drop')))
})
