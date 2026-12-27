import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { gait, strideOf } from '../src/actor/gait.ts'
import { lowest, stance } from '../src/actor/stance.ts'
import { PERSON_IDS } from '../src/rules/people.ts'

test('a step away from a door follows the travel direction while facing the latch', () => {
  const facing = new THREE.Quaternion()
  for (const who of PERSON_IDS) for (const [x, z] of [[0, -1], [1, 0], [-1, 0], [.6, -.8]] as const) {
    const pace = .62, stride = strideOf(who, pace, x)
    let first = 0, last = 0
    for (let frame = -60; frame <= 60; frame++) {
      const phase = Math.PI * (1 + frame / 60)
      const { pose, hips, ankles } = gait(who, { phase, pace, travel: { x, z }, rise: null, air: 0, t: 1, squat: 0, limp: [0, 0] })
      const body = stance(new THREE.Vector3(0, hips, 0), facing, pose)
      const foot = (part: 'shinR' | 'shinL') => {
        const { p, q } = body.get(part)!
        return new THREE.Vector3(0, -.2, 0).applyQuaternion(q).add(p)
      }
      const left = foot('shinL'), right = foot('shinR')
      assert.ok(lowest(body, ankles) > -.004, who + ' put a foot through the floor')
      assert.ok(left.x > .085 && right.x < -.085, who + ' crossed ankles')
      const along = left.x * x + left.z * z + stride * frame / 120
      if (frame === -8) first = along
      if (frame === 8) last = along
    }
    assert.ok(Math.abs(last - first) < .01, who + ' skated past the handle')
  }
})

test('the takeoff knee leads the jump and the case stays clear of the face', () => {
  for (const who of PERSON_IDS) for (const leftLead of [true, false]) {
    for (let frame = 0; frame <= 40; frame++) {
      const rise = 5 - frame / 4
      const step = { phase: frame * 0.24, pace: 2, rise, leftLead, air: 1, t: frame / 60, squat: 0, limp: [0, 0] as const }
      const { pose } = gait(who, step)
      const at = stance(new THREE.Vector3(), new THREE.Quaternion(), pose)
      const arm = at.get('foreR')!, grip = new THREE.Vector3(0, -0.19, 0).applyQuaternion(arm.q).add(arm.p)
      assert.ok(at.get('head')!.p.y - grip.y > 0.34, who + ' lifted the case to their chin')
      if (rise >= 0) {
        const stride = at.get('thighL')!.p.z - at.get('thighR')!.p.z
        const swing = at.get('armL')!.p.z - at.get('armR')!.p.z
        assert.ok((leftLead ? stride : -stride) > 0.1, who + ' switched knees in the air')
        assert.ok(swing * stride < 0, who + ' reached with the wrong arm')
      }
    }
  }
})

// Rebuild the ankle position from the two rotations the rig actually receives.
// A straight-looking knee alone doesn't tell us whether the shoe skates.
for (const who of PERSON_IDS) test(`${who} plants each foot, rolls off it and clears the ground at speed`, () => {
  for (const pace of [0.22, 0.7, 1, 1.35, 1.65, 2]) {
    const stride = strideOf(who, pace)
    const samples = Array.from({ length: 121 }, (_, n) => {
      const phase = Math.PI * n / 60
      const { pose, hips, ankles, heel } = gait(who, { phase, pace, rise: null, air: 0, t: 2, squat: 0, limp: [0, 0] })
      function foot(thigh: number, knee: number, ankle: number) {
        const shin = thigh + knee, pitch = shin + ankle
        const x = stride * n / 120 - 0.36 * Math.sin(thigh) - 0.41 * Math.sin(shin)
        const y = hips - 0.08 - 0.36 * Math.cos(thigh) - 0.41 * Math.cos(shin) - 0.071 * Math.cos(pitch)
        assert.ok(Math.min(y - 0.21 * Math.sin(pitch), y + 0.11 * Math.sin(pitch)) >= -0.001, 'buried toes or heel')
        assert.ok(knee >= 0 && knee < 2.35, 'knee outside its limits')
        return { x, y }
      }
      const left = foot(pose.thigh[0], pose.knee, ankles[0])
      const right = foot(pose.right!.thigh![0], pose.right!.knee!, ankles[1])
      return { hips, left, right, heel }
    })
    for (const side of ['left', 'right'] as const) {
      let planted = 0, landings = 0
      for (let n = 1; n < samples.length; n++) {
        const a = samples[n - 1]!, b = samples[n]!
        assert.ok(Math.abs(a.hips - b.hips) < 0.009, 'pelvis jumped')
        if (a.heel !== b.heel && (b.heel % 2 ? 'left' : 'right') === side) {
          assert.equal(b.heel, a.heel + 1)
          assert.ok(a[side].y > 1e-6 && Math.abs(b[side].y) < 1e-6, 'footstep out of time with the shoe')
          landings++
        }
        if (Math.max(a[side].y, b[side].y) > 0.001) continue
        assert.ok(Math.abs(a[side].x - b[side].x) < 0.003, 'shoe slipped')
        planted++
      }
      assert.ok(planted >= 14, 'never put weight on this foot')
      assert.equal(landings, 1, 'expected one heel strike per shoe per stride')
    }
    if (pace === 2) assert.ok(samples.some(a => Math.min(a.left.y, a.right.y) > 0.1), 'no flight phase')
  }
})
