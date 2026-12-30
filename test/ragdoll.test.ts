import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { gait } from '../src/actor/gait.ts'
import { Ragdoll } from '../src/actor/ragdoll.ts'
import { makeRng } from '../src/core/math.ts'
import { GRAVITY, Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'

await RAPIER.init()

/** Somebody over an empty car park. */
function scene(): { physics: Physics; doll: Ragdoll; frame: () => void; energy: () => number } {
  const physics = new Physics(), doll = new Ragdoll(physics), { world } = physics
  world.createCollider(RAPIER.ColliderDesc.cuboid(100, 1, 100).setTranslation(0, -1, 0).setFriction(0.6).setRestitution(0.25), world.createRigidBody(RAPIER.RigidBodyDesc.fixed()))
  return {
    physics, doll,
    frame: () => physics.step(1 / 60, 1, { steps: 1, tidy: false }, (h) => doll.flex(h), () => {}),
    energy: () => doll.all.reduce((a, l) => a + l.mass * (new THREE.Vector3().copy(l.body.linvel() as THREE.Vector3).lengthSq() / 2 + GRAVITY * Math.max(0, l.body.translation().y)), 0),
  }
}

/** Something of a ton and a half that people can be hit with. */
const heavy = (physics: Physics, nature: 'loose' | 'bolted' | 'moved', half: readonly [number, number, number], at: readonly [number, number, number]): Thing => {
  const spec: ThingSpec = { name: 'Test weight', cover: 'motor', value: 1, nature, mass: 1500, shapes: [{ kind: 'box', half }], at }
  const t = new Thing(physics, spec)
  physics.add(t)
  return t
}

test('a broken flip keeps the rotation at each joint without adding speed to the whole body', () => {
  const { physics, doll } = scene()
  const v = new THREE.Vector3(3, -4, 2), axis = new THREE.Vector3(8, 0, -6)
  doll.place(new THREE.Vector3(12, 8, 23), new THREE.Quaternion(), 'ball')
  physics.world.step()
  for (const spin of [axis, axis.clone().negate(), undefined]) {
    doll.launch(v, spin)
    const centre = new THREE.Vector3()
    for (const { body, mass } of doll.all) {
      const omega = new THREE.Vector3().copy(body.angvel())
      assert.ok(omega.distanceTo(spin ?? new THREE.Vector3()) < 1e-5)
      centre.addScaledVector(body.linvel(), mass / doll.mass)
    }
    assert.ok(centre.distanceTo(v) < 1e-5)
    const { head, pelvis } = doll.limbs
    const diff = new THREE.Vector3().subVectors(head.body.translation(), pelvis.body.translation())
    const relative = new THREE.Vector3().subVectors(head.body.linvel(), pelvis.body.linvel())
    assert.ok(relative.distanceTo(diff.crossVectors(spin ?? new THREE.Vector3(), diff)) < 1e-5)
  }
  physics.world.free()
})

test('a hand hitting a wall at full power stays on the near side through impact slow motion', () => {
  for (const steps of [1, 0.5]) for (const i of [6, 7, 21, 37, 49, 62]) {
    const { physics, doll } = scene(), { world } = physics
    if (steps < 1) world.numSolverIterations = 4
    // Vary the approach and the fraction of a step left at first contact.
    const wall = 3 + i / 100, yaw = (i % 11 - 5) / 10
    physics.add(new Thing(physics, { name: 'Studio wall', cover: 'building', value: 1, nature: 'fixed', bounce: 0.35, shapes: [{ kind: 'box', half: [100, 100, 2] }], at: [0, 0, wall + 2] }))
    doll.place(new THREE.Vector3(0, 15, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.4, yaw, 0.1, 'YXZ')), 'fly')
    world.step()
    doll.launch(new THREE.Vector3(45 * Math.sin(yaw), 0, 45 * Math.cos(yaw)))
    doll.tone = 0.9
    let slow = 1
    for (let n = 0; n < 12; n++) {
      physics.step(steps === 1 ? 1 / 120 : 1 / 30, slow, { steps, tidy: steps < 1 }, (h) => doll.flex(h), () => { slow = 0.03 })
      for (const { body, part } of doll.all) {
        const gap = wall - body.translation().z
        assert.ok(gap > 0, `${part} went ${(-gap * 100).toFixed(1)} cm through the wall at ${yaw}, steps ${steps}`)
      }
    }
    assert.equal(slow, 0.03, 'missed the wall')
    world.free()
  }
})

test('a stumble at a sprint does not turn the head round or fold the legs behind the back', () => {
  for (const phase of [0, 2, 5]) {
    const { physics, doll, frame } = scene()
    const m = gait('gary', { phase, pace: 2, rise: null, air: 0, t: 1.2, squat: 0, limp: [0, 0] })
    doll.place(new THREE.Vector3(0, m.hips, 0), new THREE.Quaternion(), m.pose)
    physics.world.step()
    doll.launch(new THREE.Vector3(0, 0, 8.8))
    doll.pose = 'limp'
    for (let n = 0; n < 150; n++) {
      doll.tone = n >= 44 && n < 65 ? 0.02 : 0.1
      frame()
      const parts = doll.stance(), hips = parts.get('pelvis')!.q
      assert.ok(parts.get('head')!.q.angleTo(parts.get('chest')!.q) < 1.5, 'neck twisted')
      assert.ok(parts.get('chest')!.q.angleTo(hips) < 1.5, 'spine folded')
      for (const leg of ['thighL', 'thighR'] as const) {
        const relative = hips.clone().invert().multiply(parts.get(leg)!.q)
        const knee = new THREE.Vector3(0, -1, 0).applyQuaternion(relative)
        assert.ok(knee.z > -0.94, 'leg folded backwards')
      }
    }
    assert.ok(doll.velocity(new THREE.Vector3()).length() < 0.3, 'still bouncing')
    physics.world.free()
  }
})

test('nobody leaves the ground with more than they landed with', () => {
  // the ones out of ten thousand that used to: up to 82 times as much, and off through the sky
  for (const seed of [1067, 1269, 2271, 3122, 3463, 3788, 7887, 8856]) for (const gone of [false, true]) {
    const { physics, doll, frame, energy } = scene(), r = makeRng(seed)
    // a long fence goes by at an angle, too far off to touch anybody but near enough for the physics to look at: it is not to blame for anything
    const fence = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(9, 1, -9).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4)))
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(0.1, 0.9, 40), fence)
    doll.place(new THREE.Vector3(0, 1.8, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-3, 3), r.range(-3, 3), r.range(-3, 3))), r.pick(['fly', 'limp', 'ball', 'sit']))
    frame()
    if (gone) {
      // they had hold of a car, and it has left the world since: that does not push anybody either
      const { x, y, z } = doll.hand('L', new THREE.Vector3()), car = heavy(physics, 'moved', [0.2, 0.2, 0.2], [x, y, z])
      // out of the way of their arms
      car.colliders[0]?.setCollisionGroups(0)
      physics.world.step()
      assert.ok(doll.grab() === car, 'nothing to hold on to')
      car.before.set(0, 0, 14)
      car.remove()
    }
    doll.launch(new THREE.Vector3(r.range(-6, 6), -r.range(8, 26), r.range(-14, 6)))
    doll.tone = 0.1
    doll.pose = 'limp'
    const had = energy()
    for (let i = 0; i < 60; i++) {
      const at = fence.translation()
      fence.setNextKinematicTranslation({ x: at.x + 10 / 60, y: at.y, z: at.z + 10 / 60 })
      frame()
      assert.ok(energy() < had * 1.05, `landing ${seed}: ${Math.round(had)} J became ${Math.round(energy())} J in frame ${i}`)
    }
    // and they come to rest on it, not in it or stuck above it
    const { y } = doll.position(new THREE.Vector3())
    assert.ok(y > 0 && y < 0.9, `landing ${seed} ends at ${y.toFixed(2)} m`)
  }
})

/** A limp fall onto something from the height of a man, the same every time. How fast they come down and the fastest they go up again. */
function fall(seed: number, onto: (physics: Physics) => void = () => {}, before = 0): { down: number; up: number } {
  const { physics, doll, frame } = scene(), r = makeRng(seed)
  onto(physics)
  if (before) {
    doll.move(new THREE.Vector3(0, 60, 0))
    doll.launch(new THREE.Vector3(0, -before, 0))
    for (let i = 0; i < 20; i++) frame()
  }
  doll.place(new THREE.Vector3(0, 1.8, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-3, 3), r.range(-3, 3), r.range(-3, 3))), r.pick(['fly', 'limp', 'ball', 'sit']))
  frame()
  const down = r.range(8, 26)
  doll.launch(new THREE.Vector3(r.range(-6, 6), -down, r.range(-14, 6)))
  doll.tone = 0.1
  doll.pose = 'limp'
  let up = 0
  for (let i = 0; i < 45; i++) {
    frame()
    up = Math.max(up, doll.velocity(new THREE.Vector3()).y)
  }
  return { down, up }
}

test('the road is not a trampoline', () => {
  // the ones out of four thousand that used to turn the whole fall round in one step
  for (const seed of [375, 1194, 1732, 3142, 3583, 3644, 3738]) {
    const { down, up } = fall(seed)
    assert.ok(up < down * 0.4 + 3, `landing ${seed}: down at ${down.toFixed(1)}, up at ${up.toFixed(1)}`)
  }
})

test('nor does it remember the fling before', () => {
  const { down, up } = fall(3142, undefined, 40)
  assert.ok(up < down * 0.4 + 3, `down at ${down.toFixed(1)}, up at ${up.toFixed(1)}`)
})

test('a bounce does not get past the limit bit by bit', () => {
  // down at 20, up at 9 in the first step, and then half a metre a second more in each of the next eight
  const { physics, doll, frame } = scene(), { world } = physics, step = world.step.bind(world), v = new THREE.Vector3()
  doll.place(new THREE.Vector3(0, 30, 0), new THREE.Quaternion(), 'fly')
  frame()
  doll.launch(new THREE.Vector3(0, -20, 0))
  frame()
  let n = 0
  world.step = (queue) => {
    step(queue)
    const y = n++ ? doll.velocity(v).y + 0.6 : 9
    for (const { body } of doll.all) body.setLinvel({ x: 0, y, z: 0 }, true)
  }
  for (let i = 0; i < 4; i++) frame()
  assert.ok(doll.velocity(v).y < 10.5, `up at ${v.y.toFixed(1)}`)
})

test('a knock that nothing owns up to is not mid-air', () => {
  // off the giant doughnut at 84 metres a second: the solver sent them there and then said that nothing had touched them
  const { physics, doll, frame } = scene(), { world } = physics, step = world.step.bind(world), v = new THREE.Vector3()
  doll.place(new THREE.Vector3(0, 30, 0), new THREE.Quaternion(), 'fly')
  frame()
  doll.launch(new THREE.Vector3(0, -20, -20))
  frame()
  world.step = (queue) => {
    step(queue)
    for (const { body } of doll.all) body.setLinvel({ x: -50, y: 30, z: 10 }, true)
    world.step = step
  }
  frame()
  assert.ok(doll.velocity(v).length() < 29, `left at ${v.length().toFixed(0)}`)
})

test('a trampoline is', () => {
  const rubber = (physics: Physics) => void physics.add(new Thing(physics, { name: 'Test trampoline', cover: 'street', value: 1, nature: 'fixed', bounce: 1.5, shapes: [{ kind: 'box', half: [20, 0.2, 20] }], at: [0, 0.2, 0] }))
  const best = Math.max(...Array.from({ length: 30 }, (_, i) => fall(i + 1, rubber)).map(({ down, up }) => up / down))
  assert.ok(best > 0.7, `nobody got back more than ${(best * 100).toFixed(0)}% of their speed`)
})

test('a car still knocks people flying', () => {
  const { physics, doll, frame } = scene(), { world } = physics
  doll.place(new THREE.Vector3(0, 0.95, 0), new THREE.Quaternion(), 'fly')
  frame()
  doll.launch(new THREE.Vector3())
  const car = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.8, -4))
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.9, 0.7, 1.8), car)
  let most = 0
  for (let i = 0; i < 40; i++) {
    // 14 metres a second
    car.setNextKinematicTranslation({ x: 0, y: 0.8, z: car.translation().z + 14 / 60 })
    frame()
    most = Math.max(most, doll.velocity(new THREE.Vector3()).z)
  }
  assert.ok(most > 9, `only ${most.toFixed(1)} m/s`)
})

test('a van that spins on the spot knocks people away', () => {
  const { physics, doll, frame } = scene(), van = heavy(physics, 'loose', [1, 1, 2.4], [0, 1.1, -1.8])
  doll.place(new THREE.Vector3(1.75, 1, 0.2), new THREE.Quaternion(), 'fly')
  frame()
  doll.launch(new THREE.Vector3())
  doll.tone = 0.1
  van.body.setAngvel({ x: 0, y: 4.5, z: 0 }, true)
  let most = 0
  for (let i = 0; i < 30; i++) {
    frame()
    most = Math.max(most, doll.velocity(new THREE.Vector3()).length())
  }
  assert.ok(most > 8, `only ${most.toFixed(1)} m/s`)
})

test('what comes off its bolts or has just turned up hits as hard as it goes', () => {
  const { physics } = scene(), roof = heavy(physics, 'bolted', [2, 0.3, 2], [0, 2.35, 0]), speeds: number[] = []
  physics.step(1 / 60, 1, { steps: 1, tidy: false }, () => {
    speeds.push(roof.before.y)
    if (roof.state !== 'home') return
    roof.loosen()
    roof.body.setLinvel({ x: 0, y: -8.5, z: 0 }, true)
  }, () => {})
  assert.deepEqual(speeds, [0, -8.5])
  const made = heavy(physics, 'loose', [0.4, 0.4, 0.4], [20, 5, 0]), back = heavy(physics, 'loose', [0.4, 0.4, 0.4], [30, 5, 0])
  back.remove()
  physics.step(1 / 60, 1, { steps: 1, tidy: false }, () => {}, () => {})
  const late = heavy(physics, 'loose', [0.4, 0.4, 0.4], [40, 5, 0])
  back.appear(new THREE.Vector3(30, 5, 0))
  for (const t of [late, back]) t.body.setLinvel({ x: 9, y: 0, z: 0 }, true)
  physics.step(1 / 120, 1, { steps: 1, tidy: false }, () => {}, () => {})
  assert.deepEqual([made.before.x, late.before.x, back.before.x], [0, 9, 9])
})

test('striking a pose in mid-air costs no speed', () => {
  for (const [from, to] of [['fly', 'star'], ['star', 'ball']] as const) {
    const { physics, doll } = scene()
    // what a slow phone does: 40 frames a second, and two thirds of the steps
    const frame = (): void => physics.step(1 / 40, 1, { steps: 2 / 3, tidy: false }, (h) => doll.flex(h), () => {})
    doll.place(new THREE.Vector3(0, 20, 0), new THREE.Quaternion(), from)
    frame()
    doll.launch(new THREE.Vector3(0, 0, 10))
    doll.tone = 1
    for (let i = 0; i < 28; i++) {
      doll.pose = i < 8 ? from : to
      frame()
      const { z } = doll.velocity(new THREE.Vector3())
      assert.ok(z > 9.7, `${from} to ${to}: down to ${z.toFixed(2)} m/s`)
    }
  }
})

test('changing pose in flight cannot whip a limb around at reduced physics rates', () => {
  for (const [fps, steps] of [[60, 1], [40, 2 / 3], [30, 1 / 2]] as const) {
    const { physics, doll } = scene(), tidy = steps === 1 / 2
    physics.world.numSolverIterations = tidy ? 4 : 6
    const frame = (): void => physics.step(1 / fps, 1, { steps, tidy }, (h) => doll.flex(h), () => {})
    for (const pose of ['fly', 'star', 'desk', 'think', 'ball'] as const) {
      doll.place(new THREE.Vector3(0, 25, 0), new THREE.Quaternion(), 'sit')
      frame()
      doll.launch(new THREE.Vector3(0, 0, 10))
      doll.tone = .9
      doll.pose = pose
      const centre = new THREE.Vector3()
      for (let n = 0; n < fps; n++) {
        frame()
        doll.velocity(centre)
        for (const { body, part } of doll.all) {
          const drift = centre.distanceTo(body.linvel() as THREE.Vector3)
          assert.ok(drift < 7, `${part} swinging at ${drift.toFixed(1)} m/s in ${pose}, ${fps} fps`)
        }
        const parts = doll.stance()
        assert.ok(parts.get('head')!.q.angleTo(parts.get('chest')!.q) < 1, 'neck twisted during ' + pose)
      }
    }
    physics.world.free()
  }
})
