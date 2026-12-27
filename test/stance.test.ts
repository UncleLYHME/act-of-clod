import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { carry } from '../src/actor/carry.ts'
import { gait, getUp } from '../src/actor/gait.ts'
import { BONES, JOINTS, POSES } from '../src/actor/pose.ts'
import { lowest, stance, type Stance } from '../src/actor/stance.ts'
import type { Part } from '../src/rules/claim.ts'

const origin = new Map(BONES.map(b => [b.part, new THREE.Vector3(...b.at)]))
function pivot(at: Stance, part: Part, joint: readonly number[]): THREE.Vector3 {
  const { q, p } = at.get(part)!
  return new THREE.Vector3().fromArray(joint).sub(origin.get(part)!).applyQuaternion(q).add(p)
}

test('getting up turns about the joints, plants a foot and finishes in the walking pose', () => {
  for (const tilt of [-Math.PI / 2, Math.PI / 2]) for (const yaw of [0, 1.4, 3]) {
    const from = stance(new THREE.Vector3(), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt), POSES.limp)
    const floor = lowest(from, [0, 0])
    for (const t of from.values()) t.p.y -= floor
    const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
    const to = gait('gary', { phase: 0, pace: 0, t: 2, rise: null, air: 0, squat: 0, limp: [0, 0] })
    const end = stance(new THREE.Vector3(0, to.hips, 0), facing, to.pose)
    let previous = from, peak = 0
    for (let frame = 0; frame <= 66; frame++) {
      const { pose, hips, ankles, roll } = getUp(to, frame / 66)
      const at = stance(new THREE.Vector3(0, hips, 0), facing, pose, { from, floor: 0, k: roll, ankles })
      for (const { parent, child, at: joint } of JOINTS) {
        assert.ok(pivot(at, parent, joint).distanceTo(pivot(at, child, joint)) < 1e-6, child + ' came apart')
      }
      for (const [part, limb] of at) {
        assert.ok(limb.q.angleTo(previous.get(part)!.q) < 0.28, part + ' turned abruptly')
        if (frame === 66) assert.ok(limb.p.distanceTo(end.get(part)!.p) < 0.004, part + ' jumped on the last frame')
      }
      const head = at.get('head')!.p.y
      peak = Math.max(peak, head)
      assert.ok(peak - head < 0.1, 'head dipped again before standing')
      if (frame >= 8) assert.ok(lowest(at, ankles) >= -0.001, 'sank into the road')
      if (roll === 1) {
        const shoe = [0.1, 0.07, 0]
        assert.ok(pivot(at, 'shinL', shoe).distanceTo(pivot(end, 'shinL', shoe)) < 0.02, 'support foot moved')
      }
      previous = at
    }
  }
})

test('a low hand lets the case rest on its side and pick up again at the handle', () => {
  const wrist = new THREE.Group(), bag = new THREE.Group()
  wrist.add(bag)
  let closest = Infinity
  for (let frame = 0; frame <= 100; frame++) {
    const t = frame * Math.PI / 100
    wrist.rotation.set(1.4 * Math.sin(t), 0.4, 0.1 * Math.cos(t))
    wrist.position.y = 0.95 - 0.83 * Math.sin(t)
    carry(bag, wrist, 0.19, 0, 1 / 60)
    assert.ok(bag.position.distanceTo(new THREE.Vector3(0, -0.19, 0)) <= 0.1 + 1e-6)
    for (const x of [-0.06, 0.06]) for (const y of [-0.435, -0.105]) for (const z of [-0.23, 0.23]) {
      closest = Math.min(closest, bag.localToWorld(new THREE.Vector3(x, y, z)).y)
    }
  }
  assert.ok(closest >= -0.001 && closest < 0.012, 'case should touch the ground')
  assert.ok(bag.quaternion.angleTo(new THREE.Quaternion()) < 0.001)
})

test('a bent elbow lifts the handle without turning the briefcase upside down', () => {
  const wrist = new THREE.Group(), bag = new THREE.Group()
  wrist.add(bag)
  for (const yaw of [0, 1.6, 3.14, -2.6]) {
    const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
    for (const pitch of [-.25, -.96, -1.3, -2.3]) {
      wrist.position.set(2, 1.3, 0)
      wrist.quaternion.copy(facing).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, .12, -.23)))
      for (let i = 0; i < 12; i++) carry(bag, wrist, .19, 0, 1 / 60, facing)
      const handle = bag.getWorldPosition(new THREE.Vector3())
      const base = bag.localToWorld(new THREE.Vector3(0, -.435, 0))
      assert.ok(handle.y - base.y > .4)
      assert.ok(handle.distanceTo(wrist.localToWorld(new THREE.Vector3(0, -.19, 0))) < 1e-6)
    }
  }
})
