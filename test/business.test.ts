import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import type { FlingWorld } from '../src/game/fling.ts'
import { Operate } from '../src/game/operate.ts'
import { closestFixture } from '../src/game/sitting.ts'
import { Physics, RAPIER, STEP } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import { lots, type Lot } from '../src/world/city/blocks.ts'
import { stock } from '../src/world/city/contents.ts'
import type { Customer } from '../src/world/city/machine.ts'
import type { Site } from '../src/world/context.ts'
import { Fixtures } from '../src/world/fixtures.ts'

await RAPIER.init()

function room(t: TestContext, use: Lot['use'], variant: number, index = 0) {
  const l = lots.find(o => o.use === use && o.variant === variant)!
  const physics = new Physics(), { world } = physics
  t.after(() => world.free())
  const fixtures = new Fixtures()
  const goods: { key: string, on: boolean, pos: Vector3, q: Quaternion }[] = []
  const models = {
    of(key: string, _build: unknown, p: number[]) {
      return goods.push({ key, on: true, pos: new Vector3(...p), q: new Quaternion() }) - 1
    },
    place(id: number, p: Vector3, q: Quaternion) { goods[id]!.pos.copy(p); goods[id]!.q.copy(q) },
    show(id: number, on: boolean) { goods[id]!.on = on },
  }
  const add = (spec: ThingSpec) => {
    const o = new Thing(physics, spec)
    physics.add(o)
    return o
  }
  const say: string[] = []
  const guest: Customer = { wear: {}, say(text) { say.push(text) }, taste() { assert.fail('unexpected bite') } }
  const eye = new Vector3(), sound = { play() {} }, particles = { burst() {} }
  const site = { goods: models, sound, fixtures, eye, physics, add, particles } as unknown as Site
  const lot = { ...l, x: 0, z: 0, cos: 1, sin: 0, ry: 0 }
  stock(site, lot, index)
  add({ name: 'Floor', nature: 'fixed', cover: 'building', value: 1, at: [0, -.02, 0], shapes: [{ kind: 'box', half: [8, .037, 8] }] })
  world.timestep = STEP
  world.step()
  const f = fixtures.all.find(p => p.machine)
  const pos = new Vector3(0, .905, 0), walker = { yaw: Math.PI, grounded: true, pos }
  const w = { physics, walker, town: { fixtures }, say: guest.say, sound } as unknown as FlingWorld
  function run(seconds: number) {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      fixtures.step(STEP)
      world.step()
    }
  }
  function shown(key: string) { return goods.filter(g => g.on && g.key.startsWith('control-' + key)) }
  return { m: f?.machine!, w, walker, site, guest, fixtures, say, physics, world, add, run, shown, lot }
}

test('a loose bakery mixer loses energy on impact like the one in Old Town', t => {
  const { physics } = room(t, 'shop', 0)
  const mixer = physics.things.find(o => o.name === 'Dough, escaping')!
  mixer.loosen()
  assert.equal(mixer.state, 'loose')
  assert.ok(mixer.colliders[0]!.restitution() > 0)
  assert.ok(mixer.colliders[0]!.restitution() <= .7)
})

test('visible progress, real injury reading, interruption and reset', t => {
  const { m, guest, fixtures, run, say, shown } = room(t, 'shop', 1)
  m.use(guest)
  run(.67)
  assert.equal(m.verb, undefined)
  assert.ok(shown('injury gauge')[0]!.q.z < 0)
  run(.96)
  assert.equal(m.verb, 'Check')
  assert.ok(shown('injury gauge')[0]!.q.z > 0)
  assert.match(say[0]!, /perfect health/)
  guest.wear = { head: 3, armL: 2, chest: 1 }
  m.use(guest)
  run(1.8)
  assert.equal(say[1], 'Walking wounded')
  assert.equal(guest.wear.head, 3)
  m.use(guest)
  m.thing.loosen()
  run(2)
  assert.equal(say.length, 2)
  assert.equal(fixtures.running.size, 0)
  m.thing.reset()
  assert.equal(m.verb, 'Check')
  assert.equal(shown('injury gauge')[0]!.q.z, 0)
})

test('the action is cancelled if another object gets in the way before the hand reaches the button', t => {
  const { w, walker, m, run, add, fixtures } = room(t, 'shop', 5)
  walker.pos.set(m.button.at.x, .909, m.button.at.z + .565)
  assert.equal(closestFixture(w, 0), m.button)
  const use = new Operate(w, m, () => ({}))
  use.step(.245)
  assert.ok(use.hand.weight > .9)
  add({ name: 'Screen', nature: 'fixed', cover: 'building', value: 0,
    at: [walker.pos.x, 1, walker.pos.z - .307], shapes: [{ kind: 'box', half: [.8, 1, .016] }] })
  run(STEP)
  use.step(.014)
  assert.ok(use.done)
  assert.equal(fixtures.running.size, 0)
  assert.equal(m.verb, 'Water')
})

test('the flower can be pruned and grown again, while a moved pot takes its flower with it', t => {
  const { m, guest, shown, run } = room(t, 'shop', 5)
  m.use(guest)
  run(.37)
  assert.equal(shown('sprinkle').length, 1)
  assert.equal(shown('daisy').length, 0)
  run(2.1)
  assert.equal(shown('sprinkle').length, 0)
  const first = shown('daisy')[0]!.key
  assert.equal(m.verb, 'Prune')
  m.use(guest)
  assert.equal(shown('').length, 0)
  m.use(guest)
  run(3)
  const flower = shown('daisy')[0]!
  assert.notEqual(flower.key, first)
  const at = flower.pos.clone()
  m.thing.carried(m.at.clone().addScalar(3), m.turn)
  assert.ok(at.addScalar(3).distanceTo(flower.pos) < .001)
  m.thing.remove()
  assert.equal(shown('').length, 0)
  m.thing.reset()
  assert.equal(m.verb, 'Water')
  assert.equal(shown('').length, 0)
})

test('taking a sip or bite only consumes the item after the hand reaches the mouth', t => {
  for (const [variant, action, item, count] of [[4, 'Drink', 'latte', 1], [0, 'Eat', 'bun', 3], [7, 'Eat', 'apple', 2]] as const) {
    const { m, w, walker, guest, run, shown } = room(t, 'shop', variant)
    m.use(guest)
    run(2.8)
    walker.pos.set(m.button.at.x, .906, m.button.at.z + .52)
    for (const duration of [.42, 1.04]) {
      assert.equal(shown(item).length, count)
      assert.equal(m.verb, action)
      const use = new Operate(w, m, () => ({}))
      for (let i = 0; i < duration / STEP; i++) use.step(STEP)
      assert.equal(m.verb, undefined)
      use.stop()
      use.stop()
    }
    assert.equal(shown(item).length, count - 1)
  }
})

test('knocking a coffee machine off the counter cuts the running tap, reset puts back one empty cup', t => {
  const { m, run, shown, guest } = room(t, 'shop', 4)
  m.use(guest)
  run(.66)
  assert.equal(shown('coffee').length, 1)
  m.thing.loosen()
  run(.2)
  assert.equal(shown('coffee').length, 0)
  m.thing.reset()
  assert.equal(m.verb, 'Brew')
  assert.deepEqual(shown('').map(g => g.key), ['control-demitasse'])
})

test('an interrupted easel never keeps painting with a floating brush', t => {
  const { m, w, walker, run, shown } = room(t, 'shop', 6)
  walker.pos.set(m.button.at.x, .91, m.button.at.z + .52)
  const use = new Operate(w, m, () => ({}))
  use.step(.28)
  run(.31)
  assert.equal(shown('paint brush').length, 1)
  use.stop()
  assert.equal(shown('paint brush').length, 0)
  run(2)
  assert.ok(shown('canvas').length < 4)
  assert.equal(m.verb, 'Paint')
})

test('the serving line empties, stacks are allowed, and the loader also moves a loose item brought from outside', async t => {
  const { m, run, physics, fixtures, add, guest } = room(t, 'shed', 3)
  await physics.settle()
  const boxes = physics.things.filter(x => x.name === 'Pears crate')
  assert.equal(boxes.length, 3)
  m.use(guest)
  run(.29)
  assert.ok(boxes.every(x => x.body.linvel().x > .4))
  m.use(guest)
  assert.equal(fixtures.running.size, 0)
  run(.58)
  assert.ok(boxes.every(x => Math.abs(x.body.linvel().x) < .1))
  m.use(guest)
  run(4.5)
  assert.ok(boxes.every(x => x.body.translation().x > -2.177))
  const other = add({ nature: 'loose', cover: 'contents', name: 'Suitcase', value: 5, mass: 8,
    at: [-5.5, 1.053, 1.84], shapes: [{ kind: 'box', half: [.26, .18, .19] }] })
  run(.1)
  m.use(guest)
  run(1)
  assert.ok(other.body.translation().x > -4.4)
  const stop = other.body.translation()
  other.body.setTranslation({ x: stop.x, y: .22, z: 4 }, true)
  other.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
  run(.56)
  assert.ok(Math.abs(other.body.translation().x - stop.x) < .014)
})

test('every kind of shop, house, workplace and shed has walkable approaches to all its activities', t => {
  const seen = new Set<string>(), errors = new Set<string>()
  const body = new RAPIER.Capsule(.56, .3), flat = new Quaternion()
  for (const [i, { use, variant }] of lots.entries()) {
    const kind = [use, variant, use === 'house' ? i % 6 : 0].join(' ')
    if (seen.has(kind)) continue
    seen.add(kind)
    const { walker, w, fixtures, world, lot } = room(t, use, variant, i)
    const missing = new Set(fixtures.all)
    const size = .2, W = Math.floor((lot.w / 2 - .53) / size), D = Math.floor((lot.d / 2 - .53) / size)
    const cells = new Uint8Array((W * 2 + 1) * (D * 2 + 1))
    const queue: [number, number][] = [[0, D]]
    for (const [x, z] of queue) {
      if (Math.abs(x) > W || Math.abs(z) > D) continue
      const index = (z + D) * (W * 2 + 1) + x + W
      if (cells[index]) continue
      cells[index] = 1
      const here = walker.pos.set(x * size, .91, z * size)
      if (world.intersectionWithShape(here, flat, body)) continue
      for (const f of missing) {
        const dx = f.at.x - here.x, dz = f.at.z - here.z
        const reach = f.machine ? .613 : 1.2
        if (dx * dx + dz * dz <= reach ** 2 && closestFixture(w, Math.atan2(dx, -dz)) === f) missing.delete(f)
      }
      if (!missing.size) break
      queue.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1])
    }
    for (const f of missing) errors.add(kind + ' ' + f.thing.name + ' ' + [f.at.x.toFixed(2), f.at.z.toFixed(2)])
  }
  assert.deepEqual([...errors], [])
})
