import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { gait } from '../src/actor/gait.ts'
import { lowest, stance } from '../src/actor/stance.ts'
import { Blame } from '../src/game/blame.ts'
import type { Fling, FlingWorld } from '../src/game/fling.ts'
import { Smack, smack, type Contact } from '../src/game/smack.ts'
import { Physics, RAPIER, STEP } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'
import { Claim } from '../src/rules/claim.ts'

await RAPIER.init()
const still = new THREE.Quaternion(), axis = new THREE.Vector3(1, 0, 0)

function scene(side: number, distance: number) {
  const physics = new Physics(), swing = new Smack(), claim = new Claim(), blame = new Blame()
  const walker = { pos: new THREE.Vector3(0, .88, 0), yaw: 0, vel: new THREE.Vector3(), grounded: true }
  const at = new THREE.Vector3(side, .85, distance)
  const person = new Thing(physics, {
    name: 'Passer-by', cover: 'people', nature: 'moved', value: 520, grip: 12, mass: 24,
    at: [side, .85, distance], shapes: [{ kind: 'post', r: .27, h: 1.1, at: [0, -.28, 0] }],
  })
  physics.add(person)
  physics.meet()
  blame.next([], false, true)
  const sounds: string[] = [], hits: Contact[] = []
  const w = { physics, walker, town: { pitch: { inPlay: false } }, sound: { play(k: string) { sounds.push(k) } },
    rig: { kick() {} }, particles: { burst() {} } } as unknown as FlingWorld
  const f = { claim, blame, first(t: Thing) { t.knocked = true }, write() {} } as unknown as Fling
  function run(steps: number) {
    for (let i = 0; i < steps; i++) swing.step(STEP, w, hit => {
      hits.push(hit)
      smack(f, w, hit)
    })
  }
  function shoe() {
    const boot = swing.boot!
    const { hips, ankles, pose } = gait('gary', { phase: 0, pace: 0, rise: null, air: 0, t: 1, squat: 0, limp: [0, 0], boot })
    const body = stance(new THREE.Vector3(0, hips, 0), still, pose)
    assert.ok(lowest(body, ankles) > -.009, 'shoe went through the pavement')
    const leg = body.get(boot.left ? 'shinL' : 'shinR')!, support = body.get(boot.left ? 'shinR' : 'shinL')!
    const ankle = (bone: typeof leg) => new THREE.Vector3(0, -.2, 0).applyQuaternion(bone.q).add(bone.p)
    const planted = ankle(support)
    assert.ok(Math.abs(planted.y - .071) < .008 && Math.abs(planted.z) < .02, 'other foot lost its footing')
    return new THREE.Vector3(0, -.014, .2).applyAxisAngle(axis, ankles[boot.left ? 0 : 1]).applyQuaternion(leg.q).add(ankle(leg))
  }
  return { physics, run, person, swing, w, walker, at, shoe, hits, sounds, claim, blame }
}

test('the foot next to the target reaches their shin once, with a planted support and a distinct recovery', () => {
  for (const side of [-.27, 0, .27]) for (const distance of [.68, .91, 1.12]) {
    const s = scene(side, distance)
    try {
      assert.ok(s.swing.kick(Math.PI, s.w))
      if (side) assert.equal(s.swing.boot?.left, side > 0)
      s.run(15)
      assert.ok(s.shoe().y > .22)
      assert.equal(s.hits.length, 0)
      assert.equal(s.blame.mine(s.person), false)
      assert.equal(s.swing.start(Math.PI), false)
      for (let i = 0; i < 20 && !s.hits.length; i++) s.run(1)
      assert.equal(s.hits[0]?.thing.id, s.person.id)
      const foot = s.shoe(), gap = Math.hypot(foot.x - side, foot.z - distance) - .27
      assert.ok(Math.abs(gap) < .045, 'toe missed the shin by ' + gap)
      assert.ok(foot.distanceTo(s.hits[0]!.at) < .11)
      assert.equal(s.person.state, 'loose')
      assert.ok(s.person.body.linvel().z > 2.8 && s.person.body.linvel().y > 0)
      assert.ok(s.blame.mine(s.person))
      assert.equal(s.swing.kick(Math.PI, s.w), false)
      s.run(12)
      assert.ok(s.swing.boot && !s.swing.reach)
      s.run(54)
      assert.equal(s.swing.boot, undefined)
      assert.equal(s.sounds.filter(k => k === 'kick').length, 1)
      assert.equal(s.hits.length, 1)
      assert.equal(s.claim.lines.length, 1)
      assert.ok(s.swing.start(Math.PI))
    } finally { s.physics.world.free() }
  }
})

test('miss, jump, turn away and obstacles during the wind-up leave the bystander untouched', () => {
  for (const cause of ['wall', 'glass', 'step away', 'jump', 'interrupted', 'behind', 'too far', 'to the side']) {
    const s = scene(cause === 'to the side' ? .64 : 0, cause === 'behind' ? -.9 : cause === 'too far' ? 1.39 : 1)
    try {
      s.swing.kick(Math.PI, s.w)
      s.run(14)
      if (cause === 'wall' || cause === 'glass') {
        const wall = new Thing(s.physics, { name: 'Barrier', cover: 'building', value: 0,
          nature: cause === 'glass' ? 'glass' : 'fixed', at: [0, 1, .49], shapes: [{ kind: 'box', half: [.74, 1, .01] }] })
        s.physics.add(wall)
      } else if (cause === 'step away') s.person.body.setTranslation(s.at.setZ(1.6), true)
      else if (cause === 'jump') s.walker.grounded = false
      else if (cause === 'interrupted') s.swing.stop()
      s.physics.meet()
      for (let i = 0; i < 60; i++) {
        s.run(1)
        if (s.swing.boot && (cause === 'wall' || cause === 'glass')) assert.ok(s.shoe().z < .51, cause)
      }
      assert.equal(s.person.state, 'home', cause)
      assert.equal(s.blame.mine(s.person), false, cause)
      assert.equal(s.claim.total, 0, cause)
      assert.ok(!s.sounds.includes('kick'), cause)
      assert.equal(s.swing.boot, undefined)
    } finally { s.physics.world.free() }
  }
})
