import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { HAND_DROP } from '../src/actor/ragdoll.ts'
import { HornPress, STROKE } from '../src/actor/horn.ts'
import { lowest, stance } from '../src/actor/stance.ts'
import { column, driving, DRIVER_SIZE, RIM, SEAT_DROP, steering, TILT } from '../src/actor/steering.ts'
import { Axles } from '../src/world/axles.ts'
import { carSpec, vanSpec } from '../src/world/vehicles.ts'

test('a tap starts one double blast, with a full release between the notes', () => {
  for (const hz of [30, 60, 120]) {
    const horn = new HornPress()
    let cues = 0, pushes = 0, down = false
    for (let i = 0; i < hz; ++i) {
      if (horn.step(1 / hz, i === 0)) {
        assert.equal(horn.reach, 1)
        assert.ok(horn.down > .8)
        cues++
      }
      if (!down && horn.down > .8) { pushes++; down = true }
      if (horn.down < .1) down = false
    }
    assert.equal(cues, 1)
    assert.equal(pushes, 2)
    assert.equal(horn.reach + horn.down, 0)
  }
})

test('an interrupted reach returns from the current position without a late horn', () => {
  for (const frame of [2, 4, 8, 11, 33, 50]) {
    const horn = new HornPress()
    for (let i = 0; i < frame; i++) horn.step(1 / 60, i === 0)
    for (let i = 0; i < 15; i++) {
      const from = horn.reach
      horn.release()
      assert.equal(horn.step(1 / 60, false), false)
      assert.ok(horn.reach <= from && from - horn.reach < .16)
    }
    assert.equal(horn.reach + horn.down, 0)
  }
})

test('inflation sweeps a reaching palm aside and saves only an unplayed horn', () => {
  for (const hz of [30, 60, 120]) for (const delay of [.08, .29]) {
    const horn = new HornPress()
    let cues = 0
    for (let i = 0; i < hz * delay; i++) if (horn.step(1 / hz, !i)) cues++
    assert.ok(horn.reach > .1)
    for (let i = 0; i < hz * .46; i++) {
      assert.equal(horn.step(1 / hz, false, true, i / hz < .353), false)
      if (i / hz > .055) assert.equal(horn.reach + horn.down, 0)
    }
    for (let i = 0; i < hz; i++) if (horn.step(1 / hz, false)) cues++
    assert.equal(cues, 1)
    assert.equal(horn.reach + horn.down, 0)
  }
})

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

  test(`${spec.name} braces at full lock and catches the rim after a second blow`, () => {
    const { wear } = spec.axles!
    for (const bag of [false, true]) for (const side of [-1, 1]) for (const angle of [-.57, 0, .57]) {
      wear.reset()
      wear.strike(0, 22, side, 1)
      if (bag) wear.deploy(22, 1, .94)
      let last: THREE.Vector3 | undefined, gap = 0
      for (let frame = 0; frame < 60; frame++) {
        if (frame === 11) {
          const lifted = wear.flinch
          assert.ok(lifted > .96)
          wear.strike(frame / 60, 9, -side, .35)
          assert.equal(wear.flinch, lifted)
        }
        const pose = driving(angle, seat, van, undefined, wear)
        const at = stance(new THREE.Vector3(), new THREE.Quaternion(), pose)
        const head = at.get('head')!.p.clone().multiplyScalar(DRIVER_SIZE).add(base)
        for (const sign of [-1, 1]) {
          const { p, q } = at.get(sign > 0 ? 'foreL' : 'foreR')!
          const hand = new THREE.Vector3(0, -HAND_DROP, 0).applyQuaternion(q).add(p).multiplyScalar(DRIVER_SIZE).add(base)
          const grip = new THREE.Vector3(RIM * sign, 0, 0).applyEuler(new THREE.Euler(TILT, 0, steering(angle))).add(new THREE.Vector3(...column(van)))
          assert.ok(head.distanceTo(hand) > .24 && head.distanceTo(grip) > .24)
          if (sign === -1 || !wear.flinch) assert.ok(hand.distanceTo(grip) < 1e-6,
            `grip error ${hand.distanceTo(grip)} m at ${angle}, frame ${frame}, bag ${bag}`)
          if (sign > 0) {
            gap = Math.max(gap, hand.distanceTo(grip))
            if (last) assert.ok(last.distanceTo(hand) < .03)
            last = hand
          }
        }
        wear.step(1 / 60)
      }
      assert.ok(gap > .13 && !wear.flinch && !wear.nod && !wear.lean)
    }
    wear.reset()
  })

  test(`${spec.name} can press the horn without losing the steering hand`, () => {
    const horn = new HornPress()
    for (let i = 0; i < 120; ++i) {
      horn.step(1 / 120, !i)
      const angle = Math.sin(i / 8) * .57
      const at = stance(new THREE.Vector3(), new THREE.Quaternion(), driving(angle, seat, van, horn))
      for (const side of ['L', 'R'] as const) {
        const { p, q } = at.get(`fore${side}`)!
        const hand = new THREE.Vector3(0, -HAND_DROP, 0).applyQuaternion(q).add(p).multiplyScalar(DRIVER_SIZE).add(base)
        hand.sub(new THREE.Vector3(...column(van))).applyAxisAngle(new THREE.Vector3(1, 0, 0), -TILT)
        if (side === 'R' && horn.reach === 1) {
          assert.ok(hand.distanceTo(new THREE.Vector3(-.025, .04, -.05 + STROKE * horn.down)) < .00001)
        } else if (side === 'L' || !horn.reach) {
          hand.applyAxisAngle(new THREE.Vector3(0, 0, 1), -steering(angle))
          assert.ok(hand.distanceTo(new THREE.Vector3(side === 'L' ? RIM : -RIM, 0, 0)) < .00001)
        }
      }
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
