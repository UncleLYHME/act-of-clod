import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Crowd } from '../src/life/crowd.ts'
import { Floor } from '../src/life/floor.ts'
import type { Suite } from '../src/world/shell.ts'

test('a resident at work leaves room to step behind a shop or yard door and pull it closed', () => {
  for (const front of [true, false]) {
    const deep = 5.4, doorX = .21, side = front ? 1 : -1
    const floor = new Floor({ front, doorX, deep, through: true, w: 5, goods: [] } as unknown as Suite)
    const hinge = { x: doorX - side * .47, z: front ? 1.91 : deep - 1.91 }
    const spot = floor.keep({ x: doorX - side * .95, z: front ? 2.32 : deep - 2.32 })
    assert.ok(spot && Math.hypot(spot.x - hinge.x, spot.z - hinge.z) > .62)
    const free = { x: doorX - side * 1.55, z: hinge.z }
    assert.deepEqual(floor.keep(free), free)
  }
})

test('the retreat from an entrance respects the fittings, door swing and opposite aisle', () => {
  const room = { front: true, shop: true, doorX: 0, deep: 6, through: true, w: 4, goods: [
    { put: { x: 1.54, z: 3.35, key: 'fitting', turn: -Math.PI / 2 } },
  ] } as unknown as Suite
  const floor = new Floor(room)
  const job = { x: -1.03, z: 3.4, yaw: 0 }
  assert.equal(floor.aside(job, job), -1.92)
  assert.equal(floor.aside({ x: .94, z: 3.4 }, job), null)
  assert.equal(floor.aside({ x: 1.22, z: 4.72 }, job), null)
  assert.equal(floor.aside({ x: 1.1, z: 1.6 }, job), null)
  assert.equal(new Floor({ ...room, shop: false }).aside(job, job), -1.47)
  assert.equal(new Floor({ ...room, through: false }).aside(job, job), null)
})

function street(shadow = true, count = 12) {
  const camera = new THREE.PerspectiveCamera(55, 16 / 9)
  const crowd = new Crowd(new THREE.Scene(), count, { shadow, far: 30 })
  const person = (x: number, z: number) => {
    const f = crowd.add({
      coat: 1, legs: 1, skin: 1, hair: 1, cut: 'short', hat: 'none', garment: 'coat',
      pattern: 0, shorts: false, sleeveless: false, tall: 1, wide: 1, belly: 0,
    })
    f.p.set(x, 0, z)
    f.shown = true
    return f
  }
  const hand = new THREE.Vector3(0, 0, -4)
  const frames = (count: number, watching = true, swing = true) => {
    for (let i = 0; i < count; i++) {
      crowd.frame(watching ? hand : undefined, 1 / 60, swing)
      crowd.draw(camera)
    }
  }
  return { person, frames, crowd, hand }
}

test('residents between the lens and the door fade like pedestrians, leaving the far side visible', () => {
  const { person, frames, crowd } = street(false, 620)
  const neighbour = person(0, -1), clerk = person(0, -4.6)
  frames(9)
  assert.ok(crowd.inFront && neighbour.opacity < .07)
  assert.equal(clerk.opacity, 1)
  frames(20, false)
  assert.ok(!crowd.inFront && neighbour.opacity === 1)
})

test('the rear glass sees a pedestrian independently of the windscreen and main shadow list', () => {
  const { crowd, person, frames } = street()
  const rear = new THREE.PerspectiveCamera(32, 4, 2, 26)
  rear.rotateY(Math.PI)
  rear.updateMatrixWorld()
  const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(rear.projectionMatrix, rear.matrixWorldInverse))
  const pedestrian = person(1, 7)
  const front = person(2, -8)
  // Outside both the street range and the mirror, after a visible figure.
  person(1, 60)
  const image = crowd.mirror(view)!
  frames(1, false)
  assert.equal(image.count, 1)
  const pose = new THREE.Matrix4()
  image.getMatrixAt(0, pose)
  assert.ok(new THREE.Vector3().setFromMatrixPosition(pose).distanceTo(pedestrian.p) < .0001)
  assert.equal(crowd.sees(pedestrian.p), false)
  assert.equal(crowd.sees(front.p), true)
  pedestrian.p.z = -5
  frames(1, false)
  assert.equal(image.count, 0)
  assert.equal(image.visible, false)
  crowd.mirror()
  pedestrian.p.z = 8
  frames(1, false)
  assert.equal(image.count, 0)
  assert.equal(crowd.mirror(view), image)
  frames(1, false)
  assert.equal(image.count, 1)
})

test('a passer-by stays faint as the camera arcs round the van door and back', () => {
  const { person, frames, crowd } = street()
  const passing = person(0, -2), beside = person(1.04, -2), behind = person(0, -5)
  frames(8)
  assert.equal(passing.obstruction, 1)
  passing.p.x = 1.04
  frames(36)
  assert.equal(passing.obstruction, 1)
  assert.equal(beside.obstruction, 0)
  assert.equal(behind.obstruction, 0)
  passing.p.x = 0
  frames(4)
  assert.equal(passing.obstruction, 1)
  passing.p.x = 1.8
  frames(1)
  assert.ok(passing.obstruction > .9 && passing.obstruction < 1)
  frames(18)
  assert.ok(!crowd.inFront)
})

test('a group crossing together clears the handle and fades back in after the action', () => {
  const { person, frames, crowd } = street()
  const group = Array.from({ length: 6 }, (_, i) => person(i % 2 ? .27 : -.27, -1 - Math.floor(i / 2)))
  frames(9)
  for (const f of group) assert.equal(f.obstruction, 1)
  frames(18, false)
  for (const f of group) assert.equal(f.obstruction, 0)
  assert.ok(!crowd.inFront)
})

test('after a car exit, pedestrians beside a stationary player regain their colour', () => {
  const { person, frames, hand } = street()
  hand.z = -4.6
  const passer = person(0, -2), blocking = person(.12, -2)
  frames(10)
  passer.p.set(1.2, 0, -3.6)
  frames(6)
  assert.equal(passer.obstruction, 1, 'still turning round the car')
  frames(1, true, false)
  assert.ok(passer.opacity > .06 && passer.opacity < .12, 'begin a gradual return')
  frames(20, true, false)
  assert.equal(passer.opacity, 1)
  assert.equal(blocking.obstruction, 1, 'the player still needs a clear line of sight')
})

test('a shopper walking beside the player stays solid until they cross the view', () => {
  const { person, frames } = street()
  const shopper = person(.9, -3.3)
  frames(20, true, false)
  assert.equal(shopper.opacity, 1)
  shopper.p.x = .2
  frames(8, true, false)
  assert.equal(shopper.obstruction, 1)
  shopper.p.x = -.9
  frames(20, true, false)
  assert.equal(shopper.opacity, 1)
})

test('a head at the edge of the lens clears the street without leaving a ghost on the paving', () => {
  const { person, frames, hand } = street()
  const near = person(.87, -1.1), behind = person(.87, -5)
  frames(12, true, false)
  assert.equal(near.opacity, 0)
  assert.equal(behind.opacity, 1)
  near.p.z = -2.8
  frames(2, true, false)
  assert.ok(near.opacity > 0 && near.opacity < 1)
  frames(18, true, false)
  assert.equal(near.opacity, 1)
  // In first person the fishmonger across the counter is part of the scene.
  hand.z = -.1
  near.p.z = -1.1
  frames(12, true, false)
  assert.equal(near.opacity, 1)
})
