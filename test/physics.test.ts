import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'

await RAPIER.init()

test('rubble that is taken away leaves none of its shapes behind', () => {
  // `Physics` stops Rapier from looking for them, because it forgets a body's own shapes first. An update may change that.
  const physics = new Physics(), { colliders } = physics.world
  const lump = (x: number, shapes: number): Thing => {
    const t = new Thing(physics, { name: 'Test lump', cover: 'building', value: 1, nature: 'loose', rubble: true, at: [x, 1, 0], shapes: Array.from({ length: shapes }, (_, i) => ({ kind: 'box' as const, half: [0.2, 0.2, 0.2] as const, at: [0, i / 2, 0] as const })) })
    physics.add(t)
    return t
  }
  const check = (standing: readonly Thing[], when: string): void => {
    const known = colliders.getAll(), count = standing.reduce((n, t) => n + t.colliders.length, 0)
    assert.deepEqual(known.filter((c) => !colliders.raw.contains(c.handle)).map((c) => c.handle), [], `${when}: shapes that are gone`)
    assert.deepEqual([known.length, colliders.len(), colliders.raw.len()], [count, count, count], `${when}: number of shapes`)
    for (const t of standing) for (const c of t.colliders) {
      const owner = physics.ownerOf(c)
      assert.ok(colliders.get(c.handle) === c, `${when}: somebody else's shape`)
      assert.ok(c.parent()?.handle === t.body.handle, `${when}: somebody else's body`)
      assert.ok(owner?.kind === 'thing' && owner.thing === t, `${when}: somebody else's name on it`)
    }
  }
  const slot = (handle: number): number => new Uint32Array(new Float64Array([handle]).buffer)[0] ?? -1
  const all = Array.from({ length: 9 }, (_, i) => lump(i * 3, 1 + (i % 4)))
  physics.world.step()
  check(all, 'before')
  // from the middle, so that it is not only the last ones in that go
  const gone = all.filter((_, i) => i % 3 === 1), left = all.filter((t) => !gone.includes(t)), old = gone.flatMap((t) => t.colliders.map((c) => c.handle))
  for (const t of gone) {
    physics.drop(t)
    check(all.filter((o) => physics.things.includes(o)), 'dropped')
  }
  physics.world.step()
  check(left, 'a step later')
  // the next ones get the places of the ones that went
  const next = [lump(40, 3), lump(43, 4), lump(46, 2)], places = new Set(old.map(slot))
  assert.ok(next.some((t) => t.colliders.some((c) => places.has(slot(c.handle)) && !old.includes(c.handle))), 'no place was used again, so this tests nothing')
  physics.world.step()
  check([...left, ...next], 'built again')
})

test('something that is sent to sleep beside something restless stays on the road', () => {
  const physics = new Physics(), { world } = physics
  world.createCollider(RAPIER.ColliderDesc.cuboid(20, 1, 20), world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -1, 0)))
  const crate = (x: number, y: number): Thing => {
    const t = new Thing(physics, { name: 'Test crate', cover: 'building', value: 1, nature: 'loose', at: [x, y, 0], shapes: [{ kind: 'box', half: [0.5, 0.5, 0.5] }] })
    physics.add(t)
    t.body.wakeUp()
    return t
  }
  const lies = crate(0, 0.5), rocks = crate(0.3, 1.5), alone = crate(6, 0.5)
  let low = Infinity
  const run = (seconds: number, rock: boolean): void => {
    for (let i = 0; i < seconds * 60; i++) {
      if (rock) rocks.body.setAngvel({ x: 0, y: 1, z: 0 }, true)
      physics.step(1 / 60, 1, { steps: 1 / 2, tidy: false }, () => {}, () => {})
      low = Math.min(low, lies.body.translation().y)
    }
  }
  run(1, true)
  for (let i = 0; i < 4; i++) {
    lies.rest()
    alone.rest()
    run(1, true)
    assert.ok(low > 0.45, `it sank to ${low.toFixed(2)} m`)
    assert.ok(alone.body.isSleeping(), 'what nothing touches stays asleep')
  }
  // and once the other one has stopped as well, so do both
  run(4, false)
  assert.ok(lies.body.isSleeping() && rocks.body.isSleeping(), 'they never lie still')
  assert.ok(low > 0.45, `it sank to ${low.toFixed(2)} m`)
})
