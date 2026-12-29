import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gait, strideOf } from '../src/actor/gait.ts'
import { Landings, plant, type Foot, type Grade } from '../src/actor/grade.ts'
import { PERSON_IDS } from '../src/rules/people.ts'

function bank(along: number, across = 0): Grade {
  return { along, across, y: -.032, plane: -.032, weight: 1, top: 2, bottom: -2, stride: .78 }
}

test('the heel and toe sit on the slope in either direction at the sound of the footstep', () => {
  for (const who of PERSON_IDS) for (const pace of [1, 1.5, 2]) for (const along of [-.4, -.19, .2, .4]) {
    const grade = { ...bank(along), stride: 1 - Math.abs(along) * .54 }
    let previous = 0, contacts = 0
    for (let i = 0; i <= 120; i++) {
      const phase = Math.PI * i / 60
      const { hips, pose, ankles, heel } = gait(who, { grade, phase, pace, air: 0, rise: null, t: 0, squat: 0, limp: [0, 0] })
      if (heel === previous) continue
      previous = heel
      contacts++
      const thigh = heel % 2 ? pose.thigh[0] : pose.right!.thigh![0]
      const shin = thigh + (heel % 2 ? pose.knee : pose.right!.knee!)
      const pitch = shin + (heel % 2 ? ankles[0] : ankles[1])
      const z = -.36 * Math.sin(thigh) - .41 * Math.sin(shin) - .071 * Math.sin(pitch)
      const y = hips - .08 - .36 * Math.cos(thigh) - .41 * Math.cos(shin) - .071 * Math.cos(pitch)
      for (const edge of [-.107, .207]) {
        const floor = grade.y + along * (z + edge * Math.cos(pitch))
        assert.ok(Math.abs(y - edge * Math.sin(pitch) - floor) < .001, who + ' missed the incline')
      }
    }
    assert.equal(contacts, 2)
  }
})

test('shoes level independently at a crest and take different heights across a hillside', () => {
  const sole = (grade: Grade, z: number, side = 1) => {
    const foot: Foot = { forward: z, lift: 0, pitch: 0 }
    plant(grade, foot, side, 0, 1, 0, .198)
    return foot
  }
  const hill = bank(0, .36)
  assert.ok(sole(hill, 0).lift - sole(hill, 0, -1).lift > .08)
  const lip = { ...bank(.4), top: .012 }
  assert.ok(sole(lip, -.2).pitch < sole(lip, .1).pitch)
  assert.ok(sole(lip, .1).pitch < 0)
  assert.equal(sole(lip, .35).pitch, 0)
})

test('a planted sole stays on its tread when the pitch changes slightly at an edge', () => {
  const treads = { bottom: 0, up: .18, count: 12, lip: .02 }
  const landings = new Landings(treads)
  landings.limit = .2
  const level = .9, along = .6
  for (const drift of [-.004, .001, -.003, .005]) {
    const base = level - .088 * along + drift
    const grade = { ...bank(along), plane: 0, y: 0, bottom: -base, treads, landings }
    const foot = { forward: 0, lift: 0, pitch: 0 }
    plant(grade, foot, 1, 0, 1, 1, .198)
    assert.ok(Math.abs(foot.lift + base - .83) < .001)
    assert.ok(Math.abs(foot.forward + base / along - (.81 / along - .088)) < .001)
  }
})

test('swinging uphill bends the knee continuously without inverting it at the hip', () => {
  for (const who of PERSON_IDS) for (const pace of [1, 2]) {
    const treads = { bottom: 0, up: .192, count: 24, lip: .027 }
    const landings = new Landings(treads)
    landings.limit = .1
    const along = .67, stride = .642
    let before: number | undefined
    for (let i = 0; i <= 240; i++) {
      const phase = i * Math.PI / 120
      const bottom = -.6 - i / 240 * strideOf(who, pace) * stride * along
      const grade = { ...bank(along), plane: 0, y: 0, bottom, stride, treads, landings }
      const { pose } = gait(who, { grade, phase, pace, air: 0, rise: null, t: 1, squat: 0, limp: [0, 0] })
      assert.ok(pose.knee >= 0 && pose.knee < 2.35)
      if (before !== undefined) assert.ok(Math.abs(pose.thigh[0] - before) < .13, who + ' flicked a knee')
      before = pose.thigh[0]
    }
  }
})

test('a low cord clears a leading toe and only lifts the shoe above it', () => {
  const grade = { ...bank(0), y: 0, cord: [{ x: .05, y: .094, z: .52 }, { x: .19, y: .094, z: .52 }] }
  const toe = (side: number, forward: number, lift = 0) => {
    const foot = { forward, lift, pitch: 0 }
    plant(grade, foot, side, 0, 1, 1.6, .2)
    return foot.lift
  }
  assert.ok(toe(1, .33) >= .094)
  assert.equal(toe(-1, .33), 0)
  assert.equal(toe(1, -.28), 0)
  assert.equal(toe(1, .33, .17), .17)
  assert.ok(toe(1, .21) > 0 && toe(1, .21) < .094)
  grade.y = -.094
  grade.cord = [{ x: 0, z: -.16, y: 0 }, { x: 0, z: .25, y: 0 }]
  assert.ok(toe(1, 0) < .002 && toe(-1, 0) < .002)
  grade.cord.forEach(p => p.x = .12)
  assert.ok(toe(1, 0) >= .094)
  assert.equal(toe(-1, 0), 0)
})
