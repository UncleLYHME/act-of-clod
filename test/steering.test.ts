import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { HAND_DROP } from '../src/actor/ragdoll.ts'
import { lowest, stance } from '../src/actor/stance.ts'
import { column, driving, DRIVER_SIZE, RIM, SEAT_DROP, steering, TILT } from '../src/actor/steering.ts'
import { Axles } from '../src/world/axles.ts'
import { carSpec, vanSpec } from '../src/world/vehicles.ts'

for (const van of [false, true]) {
  const spec = van ? vanSpec([0, 0, 0], 0, { name: 'Test van', color: 0xf7e3ea, band: 0, value: 0 }) : carSpec([0, 0, 0], 0, 0x7a5f8f)
  const seat = spec.cabin!.seats[0]!.at
  const base = new THREE.Vector3(...seat)
  base.y -= SEAT_DROP

  test(`${spec.name} rolls without brake or reverse lights if shoved after the driver leaves`, () => {
    const a = new Axles(new THREE.Group(), van)
    const move = (speed: number) => a.draw(speed / 60, 0, 1 / 60)
    // Moving traffic has a driver even when the player is on foot.
    move(4)
    move(3.8)
    assert.ok(a.braking && !a.backing)
    move(-4)
    assert.ok(!a.braking && a.backing)
    a.reset()
    a.parked = true
    a.input(0, true)
    move(0)
    assert.ok(a.occupied && a.braking)
    a.input(null)
    for (const speed of [4, 3.8, 0, -4]) {
      const before = a.tyres.map(w => w.rotation.x)
      move(speed)
      assert.ok(!a.occupied && !a.braking && !a.backing, 'empty vehicle at ' + speed)
      if (speed) assert.ok(a.tyres.every((w, i) => w.rotation.x !== before[i]))
    }
  })

  test(`${spec.name} keeps both hands on the rim from lock to lock`, () => {
    const upper = new THREE.Vector3(0, RIM, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), TILT)
    assert.ok(upper.z > .035 && upper.y > .09, 'wheel must slope up towards the windscreen')
    for (let step = -57; step <= 57; step++) {
      const angle = step / 100, pose = driving(angle, seat, van)
      const at = stance(new THREE.Vector3(), new THREE.Quaternion(), pose)
      for (const sign of [-1, 1]) {
        const { p, q } = at.get(sign > 0 ? 'foreL' : 'foreR')!
        const hand = new THREE.Vector3(0, -HAND_DROP, 0).applyQuaternion(q).add(p).multiplyScalar(DRIVER_SIZE).add(base)
        const grip = new THREE.Vector3(RIM * sign, 0, 0).applyEuler(new THREE.Euler(TILT, 0, steering(angle))).add(new THREE.Vector3(...column(van)))
        assert.ok(hand.distanceTo(grip) < 1e-6)
      }
      assert.ok(lowest(at, [0, 0]) * DRIVER_SIZE + base.y > (van ? -0.41 : -0.31))
    }
  })

  test(`${spec.name} loads and releases the springs without lifting a wheel`, () => {
    const a = spec.axles!, r = a.chassis.rotation
    const tyres = a.tyres.map(w => w.position.clone())
    const move = (frames: number, forward: number, side: number) => {
      for (let i = 0; i < frames; i++) {
        a.load(forward, side)
        a.settle(1 / 120)
        a.root.updateMatrixWorld()
        for (const [j, wheel] of a.tyres.entries()) {
          const centre = new THREE.Vector3().setFromMatrixPosition(wheel.matrixWorld)
          assert.ok(centre.distanceTo(tyres[j]!) < 1e-6)
          const arch = centre.clone().applyQuaternion(a.chassis.quaternion)
          assert.ok(Math.abs(arch.y - centre.y) < 0.065)
        }
      }
    }
    a.input(0.53)
    a.draw(0, 0, 1 / 60)
    move(30, 0, 0)
    assert.ok(!r.x && !r.z && a.tyres.every(t => t.rotation.x === 0))
    const [left, right] = a.tyres.filter(t => t.position.z > 0)
    assert.ok(right!.rotation.y > left!.rotation.y && left!.rotation.y > 0)
    a.draw(0.11, 0.026, 1 / 60)
    assert.ok(left!.rotation.x > right!.rotation.x && right!.rotation.x > 0)
    move(38, 10, 0)
    assert.ok(r.x < -0.022 && !r.z)
    move(38, -22, 0)
    assert.ok(r.x > 0.033)
    move(60, 0, 15)
    assert.ok(r.z > 0.045)
    move(38, -24, -22)
    assert.ok(r.z < -0.016 && r.x > 0.016)
    for (let i = 0; i < 240; i++) a.settle(1 / 120)
    assert.equal(r.x, 0)
    assert.equal(r.z, 0)
    a.input(-0.52, true)
    move(14, 7, 12)
    a.reset()
    assert.ok(!r.z && !r.x && !a.braking && !a.occupied && !a.steer)
    assert.ok(a.tyres.every(t => !t.rotation.x && !t.rotation.y))
  })
}
