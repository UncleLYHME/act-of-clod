import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Hand } from '../src/actor/hand.ts'
import { OUTFITS } from '../src/actor/outfits.ts'
import { HAND_DROP } from '../src/actor/reach.ts'

test('the same fingers curve over and under the bar without a pop or a hole through the palm', () => {
  for (const side of [1, -1]) {
    const forearm = new THREE.Group(), hand = new Hand(OUTFITS[0], side)
    forearm.rotation.set(.7, -.4, 1.7)
    forearm.add(hand)
    const bar = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -.61, .47))
    const position = hand.geometry.getAttribute('position'), p = new THREE.Vector3()
    const last: THREE.Vector3[] = []
    for (let i = 0; i <= 30; i++) {
      hand.pose(bar, 1, i / 30)
      assert.ok(hand.getWorldQuaternion(new THREE.Quaternion()).angleTo(bar) < .000001)
      assert.equal(hand.position.y, -HAND_DROP)
      let near = Infinity, under = 0
      for (let j = 0; j < position.count; j++) {
        p.fromBufferAttribute(position, j)
        if (i) assert.ok(last[j]!.distanceTo(p) < .007, 'finger jumped')
        else last.push(p.clone())
        last[j]!.copy(p)
        near = Math.min(near, Math.hypot(p.y, p.z))
        if (p.z < -.02 && p.y < -.012) under++
      }
      assert.ok(near > .017, 'finger through the lever while curling')
      if (!i) assert.equal(under, 0)
      if (i === 30) {
        assert.ok(under > 60, 'fingertips never came under the bar')
        assert.ok(near < .022, 'fist missed the handle')
      }
    }
  }
})

test('the forearm ends at the heel of the palm while the fingers turn with the lever', () => {
  const arm = new THREE.Group(), v = new THREE.Vector3()
  arm.position.set(-1.2, 1.4, 3.7)
  arm.rotation.set(-.5, .95, 1.9)
  for (const s of [1, -1]) {
    const hand = new Hand(OUTFITS[0], s)
    arm.add(hand)
    for (let i = 0; i <= 12; i++) {
      hand.pose(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * .84, .47 * i / 12)), 1, 1)
      hand.wrist(v)
      hand.worldToLocal(v)
      assert.ok(Math.abs(v.x) < .01 && v.y > 0 && v.z > .06 && v.z < .095, 'wrist landed on the fingers')
    }
  }
})

test('a wrist already turning follows the same arc as the forearm rotates past a half turn', () => {
  const hand = new Hand(OUTFITS[0], -1)
  new THREE.Group().add(hand)
  hand.pose(undefined, 0, 0)
  const rest = hand.quaternion.clone(), axis = new THREE.Vector3(0, 0, 1)
  const target = new THREE.Quaternion()
  for (let i = 0; i <= 40; i++) {
    target.setFromAxisAngle(axis, Math.PI + (i - 20) * .01).premultiply(rest)
    const last = hand.quaternion.clone()
    hand.pose(target, i / 40, 0)
    assert.ok(last.angleTo(hand.quaternion) < .1, 'changed direction at frame ' + i)
  }
  assert.ok(hand.quaternion.angleTo(target) < .000001)
})
