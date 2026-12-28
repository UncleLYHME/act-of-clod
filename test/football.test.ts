import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { gait, STRIKE } from '../src/actor/gait.ts'
import { lowest, stance } from '../src/actor/stance.ts'
import { crossed, FIELD } from '../src/world/football.ts'
import { Physics, RAPIER, STEP } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'
import type { FlingWorld } from '../src/game/fling.ts'
import { atFoot } from '../src/game/kick.ts'
import { Smack } from '../src/game/smack.ts'
import { PERSON_IDS } from '../src/rules/people.ts'

await RAPIER.init()

test('whole ball through either mouth, interpolated at the line', () => {
  const { length, z, post, tube, radius, bar } = FIELD
  for (const d of [-1, 1]) {
    const at = (x: number, height = .17, off = 0) => new THREE.Vector3((length + x) * d, height, off + z)
    const end = radius + .1
    assert.equal(crossed(at(0), at(radius - .01)), 0)
    assert.equal(crossed(at(radius - .01), at(end)), d)
    assert.equal(crossed(at(end), at(0)), 0)
    assert.equal(crossed(at(end), at(end + 1)), 0)
    for (const e of [-1, 1]) {
      const rim = (post - tube - radius) * e
      assert.equal(crossed(at(0, .17, rim), at(end, .17, rim + .05 * e)), 0)
      assert.equal(crossed(at(0, .17, rim), at(end, .17, rim - .05 * e)), d)
    }
    assert.equal(crossed(at(0, bar), at(end, bar)), 0)
    assert.equal(crossed(at(0, 1.7), at(radius * 2, 2.5)), d)
  }
})

test('both boots reach the leather, with the other foot planted', () => {
  for (const who of PERSON_IDS) for (const left of [false, true]) for (const ahead of [.49, .73, .82]) for (const side of [0, .115, .266]) {
    const height = .166
    const ball = new THREE.Vector3(left ? side : -side, height, ahead)
    let min = Infinity
    for (let i = 0; i < 56; i++) {
      const time = i / 120, boot = { time, left, ahead, height, side }
      const { hips, ankles, pose } = gait(who, { phase: 0, pace: 0, air: 0, t: 1, rise: null, limp: [0, 0], squat: 0, boot })
      const body = stance(new THREE.Vector3(0, hips, 0), new THREE.Quaternion(), pose)
      const shin = body.get(left ? 'shinL' : 'shinR')!
      const ankle = new THREE.Vector3(0, -.2, 0).applyQuaternion(shin.q).add(shin.p)
      const toe = new THREE.Vector3(0, -.014, .197).applyAxisAngle(new THREE.Vector3(1, 0, 0), ankles[left ? 0 : 1]).applyQuaternion(shin.q).add(ankle)
      const contact = toe.distanceTo(ball) - FIELD.radius
      if (time < .115) assert.ok(contact > .13)
      if (Math.abs(time - STRIKE) < .001) assert.ok(Math.abs(contact) < .041, 'missed by ' + contact)
      min = Math.min(min, lowest(body, ankles))
      if (time > .1 && time < .26) {
        const leg = body.get(left ? 'shinR' : 'shinL')!
        const foot = new THREE.Vector3(0, -.2, 0).applyQuaternion(leg.q).add(leg.p)
        assert.ok(Math.abs(foot.y - .071) < .005 && Math.abs(foot.z) < .016, 'sliding support foot')
      }
    }
    assert.ok(min > -.009, 'through the ground ' + min)
  }
})

test('a window, a high or retreating ball, and leaving the ground all cancel a shot', () => {
  const physics = new Physics()
  try {
    const ball = new Thing(physics, { name: 'Match ball', nature: 'loose', value: 260, cover: 'street', mass: .56,
      at: [0, .17, .76], shapes: [{ kind: 'ball', r: .17 }] })
    const glass = new Thing(physics, { name: 'Window', nature: 'glass', value: 300, cover: 'glass',
      at: [0, .69, .43], shapes: [{ kind: 'box', half: [.65, .63, .02] }] })
    physics.add(ball)
    physics.add(glass)
    physics.meet()
    const sm = new Smack(), walker = { pos: new THREE.Vector3(0, .88, 0), yaw: 0, vel: new THREE.Vector3(), grounded: true }
    const w = { walker, physics, town: { pitch: { ball, inPlay: true } }, sound: { play() {} }, rig: { pitch: -.125 } } as unknown as FlingWorld
    assert.equal(atFoot(w, 0), undefined)
    glass.remove()
    physics.meet()
    assert.ok(atFoot(w, 0))
    assert.equal(atFoot(w, Math.PI), undefined)
    for (const change of ['too high', 'too far', 'jumped', 'blocked']) {
      walker.grounded = true
      ball.body.setTranslation(ball.home.p, true)
      physics.world.step()
      sm.start(Math.PI, w)
      assert.ok(sm.boot, change)
      for (let i = 0; i < 10; i++) sm.step(STEP, w, () => assert.fail())
      if (change === 'jumped') walker.grounded = false
      if (change === 'too high') ball.body.setTranslation(new THREE.Vector3(0, .65, .76), true)
      if (change === 'too far') ball.body.setTranslation(new THREE.Vector3(0, .17, 1.21), true)
      if (change === 'blocked') glass.reset()
      physics.world.step()
      for (let i = 0; i < 60; i++) sm.step(STEP, w, () => assert.fail())
      assert.equal(ball.body.linvel().z, 0, change)
    }
  } finally { physics.world.free() }
})
