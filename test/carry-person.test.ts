import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { makeRng } from '../src/core/math.ts'
import { CarryPerson } from '../src/game/carry-person.ts'
import type { FlingWorld } from '../src/game/fling.ts'
import { Actor } from '../src/life/actor.ts'
import { CarrySpace } from '../src/life/carry-space.ts'
import { Figure, type Crowd, type Look } from '../src/life/crowd.ts'
import { somebody, type Order } from '../src/life/looks.ts'
import { CONTENTS, Physics, RAPIER, RESIDENTS, STEP } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import { BRIDGES, crown, RIVER } from '../src/world/city/avenues.ts'
import { deck } from '../src/world/city/bridges.ts'
import type { Site } from '../src/world/context.ts'

await RAPIER.init()

function scenario(build: Order['build'] = 2, indoor = false) {
  const physics = new Physics(), rng = makeRng(49), sounds: string[] = [], words: string[] = []
  const add = (spec: ThingSpec) => {
    const t = new Thing(physics, spec)
    physics.add(t)
    return t
  }
  const block = (y: number, z: number, depth: number, glass = false) => {
    const t = add({ name: 'Slab', value: 0, cover: 'building', nature: glass ? 'glass' : 'fixed', at: [0, y, z],
      shapes: [{ kind: 'box', half: [3, .1, depth] }] })
    physics.meet()
    return t
  }
  const road = block(-.1, 0, 8)
  const sound = { play: (id: string) => sounds.push(id) }
  const a = new Actor({ rng, add, eye: new Vector3(), sound } as unknown as Site,
    { add: (look: Look) => new Figure(look) } as Crowd, { indoors: indoor })
  a.cast(somebody(rng, { build }), new Vector3(0, .85, .64), Math.PI, 'Local critic')
  physics.meet()
  const pos = new Vector3(0, .88, 0), vel = new Vector3()
  const hits: Thing[] = [], landed: Actor[] = []
  const w = { physics, sound, walker: { pos, vel, grounded: true, on: true, yaw: 0 },
    rig: { pitch: -.16, heading: Math.PI, kick() {} }, doll: { carrying: true },
    town: { life: { lift: (who: Actor) => who.lift(), putDown: (who: Actor) => landed.push(who), dropped() {} } },
    say: (text: string) => words.push(text),
  } as unknown as FlingWorld
  const carry = new CarryPerson(w, a, t => hits.push(t))
  function run(steps: number) {
    for (let i = 0; i < steps; i++) {
      physics.step(STEP, 1, { steps: 1, tidy: false }, h => {
        if (carry.busy) carry.step(h)
      }, () => {})
      physics.sync()
      if (a.shown) a.animate(STEP)
    }
  }
  return { a, carry, hits, words, sounds, road, block, add, pos, vel, w, landed, run, physics }
}

test('feet stay planted for the reach, leave together, then land without billing the player', () => {
  for (const indoors of [false, true]) {
    const s = scenario(6, indoors), { a, carry } = s
    try {
      s.run(20)
      assert.ok(a.shown && a.thing.body.isEnabled())
      assert.equal(a.at.y, .85)
      s.run(90)
      assert.ok(carry.ready && a.shown && !a.up && !a.thing.body.isEnabled())
      assert.ok(a.at.y > 1.15 && a.fig.p.distanceTo(a.at) < .001)
      assert.equal(carry.reach?.other?.weight, 1)
      assert.ok(a.fig.limbs.kneeL > .3)
      carry.control({ lift: true, smack: false })
      s.run(90)
      assert.ok(!carry.busy && a.up && a.thing.body.isEnabled())
      assert.equal(a.thing.body.isFixed(), indoors)
      assert.equal(a.thing.knocked, false)
      assert.ok(Math.abs(a.at.y - .85) < .03)
      assert.deepEqual(s.hits, [])
      assert.equal(s.landed[0], a)
      assert.equal(carry.reach, undefined)
    } finally { s.physics.world.free() }
  }
})

test('the same person becomes a tumbling body once, with aim, build and the carrier’s momentum', () => {
  function throwAt(pitch: number, build: Order['build'], run: number) {
    const s = scenario(build), { a, carry } = s
    try {
      s.w.rig.pitch = pitch
      s.run(102)
      assert.ok(carry.ready)
      s.vel.set(.8, 0, run)
      carry.control({ lift: false, smack: true })
      for (let i = 0; i < 55 && !s.hits.length; i++) s.run(1)
      assert.equal(s.hits[0], a.thing)
      assert.equal(a.thing.state, 'loose')
      const v = a.thing.body.linvel()
      assert.ok(a.thing.body.isDynamic() && v.x > 0 && v.z > 5)
      assert.ok(Math.abs(a.thing.body.angvel().x) > 1)
      s.run(60)
      assert.ok(!carry.busy && a.fig.p.z > 2)
      assert.equal(s.hits.length, 1)
      return v
    } finally { s.physics.world.free() }
  }
  const flat = throwAt(-.16, 6, 0)
  assert.ok(throwAt(.45, 6, 0).y > flat.y + 1)
  assert.ok(throwAt(-.16, 6, 2).z > flat.z + 1)
  assert.ok(throwAt(-.16, 0, 0).z < flat.z)
})

test('a heavy neighbour makes the player strain but never leaves the ground', () => {
  const s = scenario(7), { a, carry } = s
  try {
    s.run(57)
    assert.ok(carry.reach && carry.reach.weight > .92)
    assert.ok(a.thing.body.isEnabled() && a.at.y === .85)
    s.run(122)
    assert.equal(carry.busy, false)
    assert.ok(a.up && !a.thing.knocked)
    assert.match(s.words.join(' '), /heavy/i)
    assert.deepEqual(s.hits, [])
  } finally { s.physics.world.free() }
})

test('an intervening window or a low beam stops the lift, even after the first reach', () => {
  for (const glass of [true, false]) {
    const s = scenario(), { a, carry } = s
    try {
      s.run(12)
      if (glass) s.block(1.04, .325, .018, true)
      else s.block(1.88, .64, 1)
      s.run(144)
      assert.ok(!carry.busy && a.up && a.shown)
      assert.ok(a.thing.body.isEnabled() && Math.abs(a.at.y - .85) < .02)
      assert.deepEqual(s.hits, [])
    } finally { s.physics.world.free() }
  }
})

test('interrupting a reach, a carry or a windup never strands the person or scores a throw', () => {
  for (const time of [9, 45, 99]) {
    const s = scenario(), { a, carry } = s
    try {
      s.run(time)
      carry.control({ lift: false, smack: true })
      s.run(5)
      carry.stop()
      carry.stop()
      s.run(5)
      assert.ok(!carry.busy && a.shown && a.thing.body.isEnabled())
      assert.equal(a.thing.state, time === 9 ? 'home' : 'loose')
      assert.deepEqual(s.hits, [])
    } finally { s.physics.world.free() }
  }
})

test('no floor under the passenger leaves both hands in control', () => {
  const s = scenario(), { carry } = s
  try {
    s.run(100)
    s.road.remove()
    s.physics.meet()
    carry.control({ lift: true, smack: false })
    s.run(96)
    assert.ok(carry.ready && !s.a.thing.body.isEnabled())
    assert.match(s.words.join(' '), /room|ground/i)
  } finally { s.physics.world.free() }
})

test('a narrow ledge under just one shoe is not a safe place to stand', () => {
  const s = scenario()
  try {
    s.run(100)
    s.road.remove()
    s.add({ name: 'Edge', value: 0, cover: 'building', nature: 'fixed', at: [-.98, -.1, 0],
      shapes: [{ kind: 'box', half: [1, .1, 2] }] })
    s.physics.meet()
    s.carry.control({ lift: true, smack: false })
    s.run(80)
    assert.ok(s.carry.ready && s.a.held === 'lifted')
    assert.equal(s.landed.length, 0)
  } finally { s.physics.world.free() }
})

test('a door closing between both bodies breaks the grip without billing a throw', () => {
  const s = scenario()
  try {
    s.run(105)
    assert.ok(s.carry.ready)
    s.block(1.17, .34, .014, true)
    s.run(3)
    assert.ok(!s.carry.busy && s.a.thing.body.isEnabled() && s.a.thing.body.isDynamic())
    assert.equal(s.hits.length, 0)
  } finally { s.physics.world.free() }
})

test('a thrown resident can hit furniture, then safely sit on it again next game', () => {
  const s = scenario(6, true), { a, carry } = s
  try {
    const shelf = s.add({ name: 'Shelf', value: 50, cover: 'building', groups: CONTENTS, nature: 'fixed',
      at: [0, 1.5, 2.4], shapes: [{ kind: 'box', half: [1, 1.5, .055] }] })
    s.physics.meet()
    s.run(120)
    carry.control({ lift: false, smack: true })
    s.run(72)
    assert.equal(s.hits[0], a.thing)
    assert.ok(a.fig.p.z < 2.4, 'the shelf should stop the flying body')
    shelf.remove()
    a.leave()
    a.cast(a.who, new Vector3(0, .85, .84), 0, 'Inspector')
    assert.ok(a.thing.colliders.every(c => c.collisionGroups() === RESIDENTS))
  } finally { s.physics.world.free() }
})

test('a bystander crossing the grip cannot drop the passenger or become a place to set them down', () => {
  const s = scenario(), { a, carry } = s
  try {
    s.run(100)
    const other = s.add({ name: 'Passing commuter', nature: 'moved', cover: 'people', value: 10, at: [0, .85, 1.08],
      shapes: [{ kind: 'post', r: .27, h: 1.1, at: [0, -.28, 0] }] })
    s.physics.meet()
    s.run(18)
    assert.ok(carry.ready && a.held === 'lifted')
    carry.control({ lift: true, smack: false })
    s.run(45)
    assert.ok(carry.ready && a.held === 'lifted')
    assert.equal(s.landed.length, 0)
    other.remove()
    s.physics.meet()
    carry.control({ lift: true, smack: false })
    s.run(90)
    assert.equal(s.landed[0], a)
  } finally { s.physics.world.free() }
})

test('back out or turn away from a bystander in the grip without pushing anyone else', () => {
  const s = scenario(), { carry, w, physics } = s
  try {
    s.run(100)
    const bystander = (x: number, z: number) => s.add({
      name: 'Commuter', nature: 'moved', cover: 'people', value: 10, at: [x, .85, z],
      shapes: [{ kind: 'post', r: .27, h: 1.1, at: [0, -.28, 0] }, { kind: 'ball', r: .27, at: [0, .56, 0] }],
    })
    bystander(.22, 1.05)
    physics.meet()
    s.run(2)
    const tryStep = (z: number, yaw = 0) => {
      w.walker.yaw = yaw
      const move = { x: 0, y: 0, z }
      carry.limit(move)
      return [move.z, w.walker.yaw]
    }
    assert.deepEqual(tryStep(-.01), [-.01, 0], 'can take a small step back')
    assert.deepEqual(tryStep(0, -.04), [0, -.04], 'can turn away')
    assert.deepEqual(tryStep(.01), [0, 0], 'cannot move further into them')
    assert.deepEqual(tryStep(0, .04), [0, 0], 'cannot turn further into them')
    bystander(-.56, .664)
    physics.meet()
    assert.deepEqual(tryStep(0, -.04), [0, 0], 'cannot turn into someone new')
    assert.deepEqual(tryStep(-.01), [-.01, 0], 'can still back away')
    assert.ok(carry.ready && s.a.held === 'lifted')
  } finally { physics.world.free() }
})

test('someone resting against a wall or kerb can stand without crossing it', () => {
  for (const height of [2.5, .14]) {
    const s = scenario(), { a, carry, physics } = s
    try {
      s.run(100)
      carry.stop()
      a.thing.body.setTranslation({ x: 0, y: .845, z: 0 }, true)
      s.add({ name: 'Edge', value: 0, cover: 'building', nature: 'fixed', at: [.37, height / 2, 0],
        shapes: [{ kind: 'box', half: [.10, height / 2, 3] }] })
      physics.meet()
      const target = new Vector3(), room = new CarrySpace(physics, a)
      assert.ok(room.floor(null, target), 'no recovery beside ' + height)
      assert.ok(target.x < -.008 && target.x > -.35 && Math.abs(target.y - .85) < .01)
    } finally { physics.world.free() }
  }
})

test('a knockdown on either bridge ramp leaves room to stand on the sloping deck', () => {
  const s = scenario(), { a, carry, physics } = s
  const surface = deck()
  try {
    carry.stop()
    for (const z of BRIDGES)
      s.add({ name: 'Bridge', value: 0, cover: 'street', nature: 'fixed', at: [RIVER.x, 0, z],
        shapes: [{ kind: 'mesh', geometry: surface, smooth: true }] })
    physics.meet()
    const room = new CarrySpace(physics, a)
    for (const z of BRIDGES) for (const side of [-1, 1]) {
      const x = RIVER.x + side * (RIVER.span + RIVER.ramp / 2)
      const y = crown(x)
      a.thing.body.setTranslation({ x, y: y + .35, z: z + 5.2 }, true)
      physics.world.step()
      const target = new Vector3()
      assert.ok(room.floor(null, target), 'stuck on bridge ' + [x, z])
      assert.ok(Math.abs(target.x - x) < .01 && Math.abs(target.y - y - .85) < .06)
    }
  } finally { physics.world.free(); surface.dispose() }
})
