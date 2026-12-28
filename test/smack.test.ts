import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Smack, smack, withinReach } from '../src/game/smack.ts'
import type { Fling, FlingWorld } from '../src/game/fling.ts'
import { Physics, RAPIER, STEP } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import { Claim } from '../src/rules/claim.ts'

await RAPIER.init()
const pos = new THREE.Vector3(0, 1, 0)
const scene = (physics: Physics, z: number, extra: Partial<ThingSpec> = {}) => {
  const t = new Thing(physics, {
    name: 'parcel', cover: 'contents', nature: 'loose', value: 180, at: [0, 1.35, z],
    mass: 2, shapes: [{ kind: 'box', half: [.14, .14, .14] }], ...extra,
  })
  physics.add(t)
  physics.meet()
  return t
}

test('a swat stops at a window, then the door, then the cupboard, never the player or a zone', () => {
  const physics = new Physics()
  try {
    const cupboard = scene(physics, .91)
    const door = scene(physics, .56, { nature: 'bolted', tally: { what: 'doors', id: 2 } })
    const pane = scene(physics, .33, { nature: 'glass', shapes: [{ kind: 'box', half: [.54, 1, .01] }] })
    physics.addZone({ name: 'passing through', onEnter() {} }, [0, 1.35, .2], [.3, .3, .1])
    physics.world.createCollider(RAPIER.ColliderDesc.ball(.3).setTranslation(0, 1.35, 0))
    physics.meet()
    const hit = () => withinReach(physics, pos, 0, -.12)
    assert.equal(hit()?.thing.id, pane.id)
    assert.ok(Math.abs(hit()!.at.z - .32) < .001)
    pane.remove()
    physics.meet()
    assert.equal(hit()?.thing.id, door.id)
    door.remove()
    physics.meet()
    assert.equal(hit()?.thing.id, cupboard.id)
    assert.equal(withinReach(physics, pos, Math.PI, -.12), undefined)
    assert.equal(withinReach(physics, pos, Math.PI / 2, -.12), undefined)
    assert.equal(withinReach(physics, pos.clone().setZ(-.23), 0, -.12), undefined)
  } finally { physics.world.free() }
})

test('one impulse at contact, none in the wind-up or on release, even with repeated taps', () => {
  const physics = new Physics(), swing = new Smack(), sounds: string[] = []
  try {
    const thing = scene(physics, .72)
    const walker = { pos: pos.clone(), yaw: 0, vel: new THREE.Vector3() }
    const w = { physics, walker, rig: { pitch: -.14, kick() {} }, sound: { play(key: string) { sounds.push(key) } }, particles: { burst() {} } } as unknown as FlingWorld
    const claim = new Claim()
    const f = { claim, blame: { on() {} }, first(t: Thing) { t.knocked = true }, write() {} } as unknown as Fling
    const run = (steps: number) => {
      for (let i = 0; i < steps; ++i) swing.step(STEP, w, hit => smack(f, w, hit))
    }
    swing.start(Math.PI)
    run(15)
    assert.equal(thing.knocked, false)
    assert.equal(swing.reach?.weight, 1)
    swing.start(Math.PI)
    run(8)
    assert.ok(thing.body.linvel().z > 3)
    assert.equal(thing.knocked, true)
    run(43)
    assert.equal(swing.reach, undefined)
    assert.deepEqual(sounds, ['swish', 'slap'])
    swing.start(Math.PI)
    run(56)
    assert.deepEqual(sounds, ['swish', 'slap', 'swish', 'slap'])
    assert.equal(claim.lines.length, 1)
    swing.start(Math.PI)
    run(10)
    swing.stop()
    run(24)
    assert.equal(swing.reach, undefined)
    assert.equal(sounds.filter(s => s === 'slap').length, 2)
  } finally { physics.world.free() }
})

test('the palm follows a button through the downstroke once, without chasing a lost target', () => {
  const physics = new Physics(), swing = new Smack()
  try {
    let depth = 0, touches = 0
    const button = scene(physics, .72, { nature: 'moved', plunger: () => out => out.set(.081, 1.35, .58 + depth) })
    const w = {
      physics, walker: { pos: pos.clone(), yaw: 0 }, rig: { pitch: -.14 }, sound: { play() {} },
    } as unknown as FlingWorld
    const until = (n: number) => {
      for (let i = 0; i < n; i++) swing.step(STEP, w, hit => {
        touches++
        assert.equal(hit.thing, button)
        assert.ok(Math.abs(hit.at.x) < .001 && Math.abs(hit.at.z - .58) < .001)
      })
    }
    swing.start(Math.PI)
    until(21)
    const first = swing.reach!.at.clone()
    assert.ok(first.distanceTo(new THREE.Vector3(.081, 1.35, .568)) < .001)
    depth = .052
    until(4)
    assert.ok(swing.reach!.at.distanceTo(first.clone().setZ(first.z + depth)) < .001)
    const down = swing.reach!.at.clone()
    // The cap slips just past arm's reach before the hand lets go.
    depth = .24
    until(1)
    assert.ok(swing.reach!.at.distanceTo(down) < .003, 'early recoil on lost contact')
    assert.ok(swing.reach!.at.distanceTo(pos) < .82)
    until(39)
    assert.equal(swing.reach, undefined)
    assert.equal(touches, 1)
  } finally { physics.world.free() }
})
