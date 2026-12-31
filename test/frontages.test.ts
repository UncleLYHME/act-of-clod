import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { closestFixture } from '../src/game/sitting.ts'
import { RAPIER } from '../src/physics/physics.ts'
import { lots, point } from '../src/world/city/blocks.ts'
import { frontage } from '../src/world/city/frontages.ts'
import { letterbox } from '../src/world/city/post.ts'
import { room } from './city-site.ts'

await RAPIER.init()

test('a postcard and its moving flag belong to one mailbox and go home with it', t => {
  const { s, w, pos, world, guest, tick, items } = room(t)
  const l = lots.find(l => l.use === 'house' && l.cos * l.sin)!
  const m = letterbox(s, l, 1.663, 2)
  world.step()
  const arrive = point(l, 1.633, l.path + .66)
  pos.set(arrive.x, .88, arrive.z)
  assert.ok(closestFixture(w, -l.ry) === m.button)
  const card = items.find(o => o.key === 'control-invitation')!
  const arm = items.find(o => o.key === 'control-mail flag')!
  const start = arm.q.clone()
  assert.ok(arm.shown && !card.shown)
  assert.equal(m.tip, 'Postcard')
  m.use(guest)
  tick(.33)
  assert.ok(!m.verb && card.shown && arm.q.angleTo(start) > .33)
  tick(.33)
  assert.equal(m.verb, 'Put back')
  const note = m.tip
  assert.ok(note.length > 12 && arm.q.angleTo(start) > 1.3)
  m.use(guest)
  tick(.68)
  assert.equal(m.tip, 'Postcard')
  assert.ok(!card.shown && arm.q.angleTo(start) < .01)
  m.use(guest)
  tick(.68)
  assert.equal(m.tip, note)
  m.thing.loosen()
  assert.ok(!closestFixture(w, -l.ry))
  m.thing.reset()
  assert.equal(m.tip, 'Postcard')
  assert.ok(!card.shown && arm.q.angleTo(start) < .01)
  assert.equal(m.verb, 'Read mail')
})

test('all yard paths and van doors stay clear, each chair and letterbox can be reached', t => {
  const { s, w, pos, world, fixtures } = room(t)
  lots.forEach((l, i) => frontage(s, l, i))
  world.step()
  const vertical = new Vector3(0, 1, 0)
  for (const l of lots) {
    const depth = l.path - l.d / 2, van = l.use === 'shed'
    const shape = new RAPIER.Cuboid(van ? 2.21 : .892, van ? 1.5 : 1, depth / 2)
    const start = point(l, 0, l.path - depth / 2)
    const hit = world.intersectionWithShape({ ...start, y: van ? 1.5 : 1 }, new Quaternion().setFromAxisAngle(vertical, l.ry), shape)
    assert.ok(!hit, 'blocked ' + l.use + ' on ' + l.street.name + ' ' + JSON.stringify(start))
  }
  const boxes = fixtures.all.filter(f => f.machine?.tip === 'Postcard')
  assert.equal(boxes.length, lots.filter(l => l.use === 'house').length)
  const chairs = fixtures.all.filter(f => f.thing.name === 'Reading chair')
  assert.ok(chairs.length >= lots.filter(l => l.use === 'shop' && (l.variant === 4 || !l.variant)).length * 2)
  for (const f of [...chairs, ...boxes, ...fixtures.all.filter(f => f.thing.name === 'Memorial bench')]) {
    const yaw = f.entryYaw ?? f.yaw
    pos.set(f.at.x + Math.sin(yaw) * .85, .882, f.at.z + Math.cos(yaw) * .85)
    assert.ok(closestFixture(w, -yaw) === f, f.thing.name + ' unreachable from ' + JSON.stringify(pos))
    assert.ok(!world.intersectionWithShape(pos, new Quaternion(), new RAPIER.Capsule(.51, .299)),
      f.thing.name + ' obstructed at ' + JSON.stringify(pos))
  }
})
