import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gait, strideOf } from '../src/actor/gait.ts'
import { PERSON_IDS } from '../src/rules/people.ts'

// Rebuild the ankle position from the two rotations the rig actually receives.
// A straight-looking knee alone doesn't tell us whether the shoe skates.
for (const who of PERSON_IDS) test(`${who} plants each foot, rolls off it and clears the ground at speed`, () => {
  for (const pace of [0.22, 0.7, 1, 1.35, 1.65, 2]) {
    const stride = strideOf(who, pace)
    const samples = Array.from({ length: 121 }, (_, n) => {
      const phase = Math.PI * n / 60
      const { pose, hips, ankles } = gait(who, { phase, pace, rise: null, air: 0, t: 2, squat: 0, limp: [0, 0] })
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
      return { hips, left, right }
    })
    for (const side of ['left', 'right'] as const) {
      let planted = 0
      for (let n = 1; n < samples.length; n++) {
        const a = samples[n - 1]!, b = samples[n]!
        assert.ok(Math.abs(a.hips - b.hips) < 0.009, 'pelvis jumped')
        if (Math.max(a[side].y, b[side].y) > 0.001) continue
        assert.ok(Math.abs(a[side].x - b[side].x) < 0.003, 'shoe slipped')
        planted++
      }
      assert.ok(planted >= 14, 'never put weight on this foot')
    }
    if (pace === 2) assert.ok(samples.some(a => Math.min(a.left.y, a.right.y) > 0.1), 'no flight phase')
  }
})
