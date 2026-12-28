import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { footwear } from '../src/actor/footwear.ts'
import { gait, type Step } from '../src/actor/gait.ts'
import { DECK, FREE, LOADED, ROLLER, STOP, Soles } from '../src/actor/soles.ts'
import { stance } from '../src/actor/stance.ts'

const level: Step = { pace: 0, phase: 0, t: 0, rise: null, air: 0, squat: 0, limp: [0, 0] }

test('the spring stretches between its seats, compresses under load and leaves with the jumper', () => {
  const soles = new Soles('springs')
  const boot = footwear('springs', 1)!
  for (const [air, squat, length] of [[0, 0, LOADED], [0, 1, STOP], [1, 0, FREE], [0, 0, LOADED]] as const) {
    gait('dusty', { ...level, soles, air, rise: air ? 4 : null, squat })
    boot.move(1 / 60, soles.pair[0])
    const bounds = new THREE.Box3().setFromObject(boot.mesh, true)
    assert.ok(Math.abs(-.271 - bounds.min.y - length) < .001)
    assert.equal(soles.pair[0].pressure, air ? 0 : 1)
  }
})

test('a loaded skate rolls in the local direction even on a bend and coasts off the road', () => {
  for (const hz of [30, 60, 165, 240]) {
    const { mesh, move } = footwear('skates', 1)!
    const on = { height: DECK, pressure: 1, swing: 0 }, dt = 1 / hz
    mesh.rotation.y = Math.PI / 2
    move(dt, on)
    for (let i = 0; i < hz; i++) {
      mesh.position.x += ROLLER * 4 / hz
      mesh.position.z += .11 / hz
      move(dt, on)
    }
    for (const axle of mesh.children) assert.ok(Math.abs(axle.rotation.x - 4) < 1e-6)
    move(dt, { ...on, pressure: 0 })
    const coast = mesh.children[0]!.rotation.x
    assert.ok(coast > 4 && coast < 4 + dt * 4)
    move(dt, on)
    assert.equal(mesh.children[0]!.rotation.x, coast)
    mesh.position.x = -112
    move(dt, on)
    assert.equal(mesh.children[0]!.rotation.x, coast)
  }
})

test('skates push sideways on a broad stretch but step off the wheels for a sideways approach', () => {
  const soles = new Soles('skates')
  soles.push(1, 1, 1, true)
  assert.ok(soles.glide > .99)
  const s = gait('gary', { ...level, phase: Math.PI / 2, pace: 1, soles })
  assert.ok(s.pose.right!.thigh![2] > s.pose.thigh[2] + .12)
  soles.push(.2, 1, 0, true)
  assert.ok(soles.glide < .01)
  soles.push(1, 2, 1, true)
  soles.push(.2, 2, 1, false)
  assert.ok(soles.glide < .01)
})

for (const [who, id] of [['gary', 'skates'], ['dusty', 'springs'], ['nana', 'slippers'], ['unit', 'flippers']] as const) {
  test(id + ' meet the pavement at the lowest point of their drawn geometry', () => {
    const soles = new Soles(id), pos = new THREE.Vector3(), facing = new THREE.Quaternion()
    const { mesh, move } = footwear(id, 1)!
    const pitch = new THREE.Quaternion(), x = new THREE.Vector3(1, 0, 0)
    for (const pace of [0, .35, 1, 1.5, 2]) {
      soles.push(2, pace, 1, true)
      let planted = 0, lifted = 0
      for (let frame = 0; frame < 80; frame++) {
        const phase = 2 * Math.PI * frame / 80
        const { pose, hips, ankles } = gait(who, { ...level, pace, phase, soles })
        const { p, q } = stance(pos.set(0, hips, 0), facing, pose).get('shinL')!
        pitch.setFromAxisAngle(x, ankles[0])
        soles.level(pitch, q)
        mesh.quaternion.copy(q).multiply(pitch)
        mesh.position.set(0, .2, 0).applyQuaternion(mesh.quaternion).add(p).add(pos.set(0, -.2, 0).applyQuaternion(q))
        move(1 / 60, soles.pair[0])
        const y = new THREE.Box3().setFromObject(mesh, true).min.y
        assert.ok(y > -.004, 'below the surface at ' + [pace, phase, y])
        if (!soles.pair[0].swing && y < .004) planted++
        if (y > .013) lifted++
      }
      assert.ok(planted >= 8 && (!pace || lifted >= 5))
    }
  })
}

test('a kick takes over smoothly from a swinging spring, then gives it back to the run', () => {
  const soles = new Soles('springs')
  const step = { ...level, soles, pace: 1 }
  const pose = (time?: number) => {
    const boot = time === undefined ? undefined : { time, left: true, ahead: .66, height: .17, side: .13 }
    const { hips, pose, ankles } = gait('dusty', { ...step, boot })
    const { p, q } = stance(new THREE.Vector3(0, hips, 0), new THREE.Quaternion(), pose).get('shinL')!
    return {
      y: new THREE.Vector3(0, -.2, 0).applyQuaternion(q).add(p).y, angle: ankles[0], length: soles.pair[0].height,
    }
  }
  const before = pose()
  assert.ok(before.length > .2)
  let last = before
  for (let i = 0; i <= 55; i++) {
    const next = pose(i / 120)
    assert.ok(Math.abs(next.length - last.length) < .017 && Math.abs(next.y - last.y) < .058)
    if (i === 21) {
      assert.equal(next.length, LOADED)
      assert.equal(soles.pair[0].pressure, 0)
      assert.equal(soles.pair[1].pressure, 1)
    }
    last = next
  }
  assert.deepEqual(last, before)
})
