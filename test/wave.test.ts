import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import type { FlingWorld } from '../src/game/fling.ts'
import { Wave } from '../src/game/wave.ts'
import type { Actor } from '../src/life/actor.ts'
import { company } from '../src/life/greeting.ts'
import { Physics, RAPIER, STEP } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'

await RAPIER.init()
const pos = new THREE.Vector3(0, .88, 0)
function street() {
  const physics = new Physics()
  const people: Actor[] = []
  function neighbour(x: number, z: number) {
    const thing = new Thing(physics, { name: 'Visitor', nature: 'moved', value: 520, cover: 'people', at: [x, .85, z],
      shapes: [{ kind: 'post', r: .27, h: 1.1, at: [0, -.28, 0] }, { kind: 'ball', r: .27, at: [0, .56, 0] }] })
    physics.add(thing)
    const a = { thing, up: true, at: new THREE.Vector3(x, .85, z), yaw: Math.PI, act: 'stand',
      fig: { prop: 'none' }, eyes: { turn: 0 } } as unknown as Actor
    people.push(a)
    physics.meet()
    return a
  }
  function wall(glass = false) {
    const t = new Thing(physics, { name: 'Partition', nature: glass ? 'glass' : 'fixed', value: 0, cover: 'building',
      at: [0, 1, .42], shapes: [{ kind: 'box', half: [1.3, 1, .03] }] })
    physics.add(t)
    physics.meet()
    return t
  }
  const see = () => company(physics, pos, 0, [], [], people)
  const w = { town: { life: { company: see } }, walker: { grounded: true, yaw: 0, pos }, physics } as unknown as FlingWorld
  return { physics, neighbour, wall, see, w }
}

test('only visible people in the player’s line of sight, even in a crowd', () => {
  const { physics, neighbour, wall, see } = street()
  try {
    neighbour(0, -2)
    neighbour(4, .1)
    neighbour(0, 15)
    assert.equal(see().wave, undefined)
    const far = neighbour(0, 6)
    assert.equal(see().wave, far)
    assert.equal(see().kick, false)
    const near = neighbour(0, .95)
    assert.equal(see().wave, near)
    assert.equal(see().kick, true)
    near.yaw = 0
    assert.equal(see().wave, undefined, 'people facing away cannot see, or be seen through')
    near.yaw = Math.PI
    near.gesture = () => {}
    assert.equal(see().wave, undefined, 'hands busy with the job')
    near.gesture = undefined
    near.fig.prop = 'broom'
    assert.equal(see().wave, undefined)
    assert.equal(see().kick, true, 'occupied hands do not prevent contact')
    near.fig.prop = 'none'
    for (const act of ['sleep', 'flee', 'haul', 'box', 'carry'] as const) {
      near.act = act
      assert.equal(see().wave, undefined, act)
    }
    near.act = 'stand'
    const pane = wall(true)
    assert.equal(see().wave, near, 'you can see through a window')
    assert.equal(see().kick, false, 'a shoe cannot reach through it')
    pane.remove()
    wall()
    assert.equal(see().wave, undefined)
    assert.equal(see().kick, false)
  } finally { physics.world.free() }
})

test('the kick prompt goes away when the person moves beyond the toe', () => {
  const { physics, neighbour, see } = street()
  try {
    const a = neighbour(.11, 1.14)
    assert.equal(see().kick, true)
    for (const [x, z] of [[.11, 1.22], [.53, .91]] as const) {
      a.at.set(x, .85, z)
      a.thing.body.setTranslation(a.at, true)
      physics.meet()
      assert.equal(see().wave, a)
      assert.equal(see().kick, false)
    }
  } finally { physics.world.free() }
})

test('a wave is visible before the reply, can be interrupted and checks sight again at the raised hand', () => {
  for (const cause of ['clear', 'stop', 'door shut']) {
    const { physics, neighbour, wall, w } = street()
    try {
      const actor = neighbour(0, 3), wave = new Wave()
      const run = (steps: number) => { for (let i = 0; i < steps; i++) wave.step(STEP, w) }
      wave.start(Math.PI, w)
      run(15)
      assert.ok(wave.reach && wave.reach.weight > 0)
      assert.equal(actor.reply, undefined)
      if (cause === 'stop') wave.stop()
      if (cause === 'door shut') wall()
      run(38)
      if (cause === 'clear') {
        assert.ok(actor.reply)
        assert.equal(wave.reach?.curl, 0)
        assert.ok(wave.reach!.at.y > pos.y + .72)
      } else assert.equal(actor.reply, undefined)
      run(160)
      assert.equal(wave.reach, undefined)
      assert.equal(wave.facing, undefined)
      assert.equal(actor.thing.knocked, false)
    } finally { physics.world.free() }
  }
})
