import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Boarding } from '../src/actor/boarding.ts'
import { Hand } from '../src/actor/hand.ts'
import { OUTFITS } from '../src/actor/outfits.ts'
import { HAND_DROP } from '../src/actor/reach.ts'
import { lowest, stance, type Stance } from '../src/actor/stance.ts'
import { DRIVER_SIZE, SEAT_DROP } from '../src/actor/steering.ts'
import { jamb, tray, VAN_STEP } from '../src/world/car-door.ts'
import { carSpec, vanSpec } from '../src/world/vehicles.ts'

const up = new THREE.Vector3(0, 1, 0), origin = new THREE.Vector3(-4, .67, 38)

// The rendered driver is scaled about the pelvis, the rig underneath is not.
function visible(at: THREE.Vector3, path: Boarding) {
  return at.clone().sub(path.pelvis).multiplyScalar(path.scale).add(path.pelvis)
}

for (const van of [false, true]) {
  const car = van ? vanSpec([0, 0, 0], 0, { name: 'Van', color: 0x85c2eb, band: 0, value: 0 }) : carSpec([0, 0, 0], 0, 0x9d69c7)
  const seat = car.cabin!.seats[0]!.at
  const { glass, roof, back, high, frame } = jamb(van)
  const ceiling = new THREE.Box3().setFromCenterAndSize(
    new THREE.Vector3(0, roof, van ? .99 : -.36), new THREE.Vector3(2 * (glass + .058), .09, van ? 1.04 : 1.592))

  test(car.name + ' keeps a foot on the road while making room for the driver', () => {
    const path = new Boarding(car.axles!.doors.find(d => d.side < 0)!, seat, -car.at[1])
    const q = new THREE.Quaternion().setFromAxisAngle(up, Math.PI / 2)
    path.swing(.4)
    path.sample(.302, origin, q, 0)
    const start = path.pelvis.clone()
    for (let i = 0; i <= 120; i++) {
      const aside = i / 120
      const pose = path.sample(.302, origin, q, 0, 0, aside)
      const body = stance(path.pelvis, path.facing, pose)
      const above = lowest(body, path.ankles) - origin.y - path.start.y
      assert.ok(above > -.012 && above < .016, 'shoe ' + above + ' above road at ' + aside)
      if (aside > .35) assert.equal(path.reach.weight, 0)
    }
    assert.ok(start.x - path.pelvis.x > .8)
  })

  // These paths end behind the wheel, including the slide from the opposite front door.
  for (const door of car.axles!.doors.slice(0, 2)) {
    const name = car.name + (door.side < 0 ? ' driver side' : ' passenger side')
    const pane = new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3(door.side * glass, (roof + high) / 2, (frame + back) / 2), new THREE.Vector3(.068, roof - high, frame - back))

    test(name + ' clears the panel with the fingertips when taking and releasing either latch', () => {
      const { width, low, front } = jamb(van)
      const arm = new THREE.Group(), hand = new Hand(OUTFITS[0], door.side)
      arm.add(hand)
      const vertices = hand.geometry.getAttribute('position')
      const point = new THREE.Vector3(), zero = new THREE.Vector3(), facing = new THREE.Quaternion()
      const elbow = new THREE.Vector3(), wrist = new THREE.Vector3()
      const scale = new THREE.Matrix4(), panel = new THREE.Matrix4()
      for (const arc of [van ? 1.1 : .77, 1.36]) for (const leaving of [false, true]) {
        const path = new Boarding(door, seat, van ? -.817 : -.667, true, leaving)
        path.arc = arc
        for (let i = 0; i <= 225; i++) {
          const t = THREE.MathUtils.lerp(path.begin, path.end, leaving ? 1 - i / 225 : i / 225)
          path.swing(t, leaving)
          const pose = path.sample(t, zero, facing, 0), grip = path.reach
          const body = stance(path.pelvis, path.facing, pose)
          grip.solve(body)
          if (!path.stowed && (grip.side === 'L') === path.left) continue
          const fore = body.get(grip.side === 'L' ? 'foreL' : 'foreR')!
          arm.position.copy(fore.p)
          arm.quaternion.copy(fore.q)
          hand.pose(grip.frame, grip.alignment, grip.curl)
          hand.updateWorldMatrix(true, false)
          // Check the visible wrist, including the free turn between
          // the two handles. A smooth forearm can hide a folded hand.
          hand.wrist(wrist)
          elbow.set(0, .16, 0).applyQuaternion(fore.q).add(fore.p)
          point.set(0, 0, -1).transformDirection(hand.matrixWorld)
          assert.ok(point.dot(wrist.sub(elbow).normalize()) > -.41, 'hand bent back at ' + t)
          scale.makeScale(path.scale, path.scale, path.scale).setPosition(point.copy(path.pelvis).multiplyScalar(1 - path.scale))
          panel.copy(door.leaf.matrix).invert().multiply(scale).multiply(hand.matrixWorld)
          for (let j = 0; j < vertices.count; j++) {
            point.fromBufferAttribute(vertices, j).applyMatrix4(panel)
            const x = point.x * door.side, { y, z } = point
            if (y > low && y < high - .045 && z > back + .02 && z < front - .02 &&
              x > width - .15 && x < width - .02) assert.fail('finger in panel at ' + t)
            const dx = x - door.handle.position.x * door.side, dy = y - door.handle.position.y
            if (Math.abs(z - door.handle.position.z) < .1 && dx * dx + dy * dy < .012 ** 2) {
              assert.fail('finger through chrome at ' + t)
            }
          }
        }
      }
    })

    if (van) test(name + ' steps onto a stationary tread, toe and heel clear of its edge', () => {
      const step = door.step!, turn = new THREE.Quaternion(), zero = new THREE.Vector3()
      const tip = new THREE.Vector3(), shoe = new THREE.Quaternion()
      for (const arc of [1.1, 1.23, 1.36]) for (const floor of [-.817, -.677]) {
        const path = new Boarding(door, seat, floor)
        path.arc = arc
        let braced = 0
        for (let frame = 150; frame <= 324; frame++) {
          const t = frame / 500
          path.swing(t)
          const pose = path.sample(t, zero, turn, 0)
          const body = stance(path.pelvis, path.facing, pose)
          for (const sign of [1, -1]) {
            const leg = body.get(sign === 1 ? 'shinL' : 'shinR')!
            const ankle = new THREE.Vector3(0, -.2, 0).applyQuaternion(leg.q).add(leg.p)
            const angle = path.feet[sign === 1 ? 0 : 1]
            if (typeof angle === 'number') shoe.setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle)
            else shoe.copy(angle)
            shoe.premultiply(leg.q)
            const planted = sign === door.side ? t >= .546 && t <= .558 : t >= .446 && t <= .514
            if (planted) {
              assert.ok(step.visible && path.bracing && path.reach.curl === 1)
              assert.ok(Math.abs(step.position.x * door.side - VAN_STEP.x) < .001)
              assert.ok(Math.abs(step.position.z - VAN_STEP.z) < .001)
              braced++
            }
            for (const x of [-.08, 0, .08]) for (const z of [-.11, .05, .21]) {
              const p = visible(tip.set(x, -.071, z).applyQuaternion(shoe).add(ankle), path).sub(step.position)
              const on = Math.abs(p.x) < VAN_STEP.width / 2 && Math.abs(p.z) < VAN_STEP.length / 2
              if (step.visible && on) assert.ok(p.y >= -.003, 'sole passed through step at ' + t)
              if (planted && !x && z === .05) assert.ok(on && p.y < .008, 'floating shoe at ' + t)
            }
          }
        }
        assert.ok(braced > 39)
        path.swing(path.end)
        assert.ok(!step.visible)
      }
    })

    test(name + ' takes the installed handle, clears the window and finishes in the seat', () => {
      const inverse = new THREE.Matrix4()
      for (const arc of [van ? 1.1 : .77, 1.36]) for (const pavement of [0, .14]) for (const leaving of [false, true]) {
        const path = new Boarding(door, seat, pavement - (van ? .817 : .667), true, leaving)
        path.arc = arc
        const rotation = new THREE.Quaternion().setFromAxisAngle(up, leaving ? -1.3 : 2.17)
        car.axles!.root.position.copy(origin)
        car.axles!.root.quaternion.copy(rotation)
        let latch = false, inside = 0, outside = 0, pulled = 0, braced = 0
        const n = Math.ceil((path.end - path.begin) * 225)
        for (let j = 0; j <= n; j++) {
          const t = THREE.MathUtils.lerp(path.begin, path.end, leaving ? 1 - j / n : j / n)
          path.swing(t, leaving)
          const pose = path.sample(t, origin, rotation, .32)
          const body = stance(path.pelvis, path.facing, pose), arm = path.reach
          arm.solve(body)
          arm.other?.solve(body)
          if (!j || j === n) {
            if (leaving ? j === 0 : j === n) {
              assert.equal(path.scale, DRIVER_SIZE)
              const at = new THREE.Vector3(...seat).addScaledVector(up, -SEAT_DROP).applyQuaternion(rotation).add(origin)
              assert.ok(at.distanceTo(path.pelvis) < 1e-6)
              assert.ok(path.stowed)
            } else {
              assert.equal(path.scale, 1)
              assert.equal(path.stowed, undefined)
            }
          }
          if (arm.weight === 1 && arm.curl === 1) {
            const limb = body.get(arm.side === 'L' ? 'foreL' : 'foreR')!
            const hand = visible(new THREE.Vector3(0, -HAND_DROP, 0).applyQuaternion(limb.q).add(limb.p), path)
            const installed = (path.bracing ? door.rail! : t < .5 ? door.handle : door.lever).getWorldPosition(new THREE.Vector3())
            assert.ok(hand.distanceTo(installed) < 1e-5, 'the hand slipped off the moving grip at ' + t)
            if (path.bracing) braced++
            else if (t < .5) { outside++; pulled = Math.max(pulled, door.angle) }
            else inside++
            if (door.angle === 0 && (leaving ? door.release : door.pull) > .93) latch = true
          }
          if (door.angle > .001) assert.ok(latch, 'the door moved before the latch')
          const head = visible(body.get('head')!.p, path).sub(origin).applyQuaternion(rotation.clone().invert())
          assert.ok(ceiling.distanceToPoint(head) >= .25 * path.scale - .005, 'hit the roof at ' + t)
          head.applyMatrix4(inverse.copy(door.leaf.matrix).invert())
          assert.ok(pane.distanceToPoint(head) >= .25 * path.scale - .005, 'hit the glass at ' + t)
          const above = (lowest(body, path.ankles) - path.pelvis.y) * path.scale + path.pelvis.y - origin.y - path.start.y
          assert.ok(above > -.008, 'shoe below road at ' + t)
          if (t < (van ? .421 : .54)) assert.ok(above < .016, 'both feet off the road at ' + t)
        }
        assert.ok(latch && outside > 12 && inside > 30)
        if (van) assert.ok(braced > 24, 'stepped into the van without holding the grab rail')
        assert.ok(pulled > path.arc / 4, 'let go before pulling the door open')
        assert.equal(door.angle, 0)
        assert.equal(door.release + door.pull, 0)
      }
    })

    test(name + ' brings the case through the door and back over the knees at full size', () => {
      const centre = new THREE.Vector3(), turn = new THREE.Quaternion()
      const bag = new THREE.Box3(new THREE.Vector3(-.067, -.434, -.23), new THREE.Vector3(.067, -.104, .23))
      const loop = new THREE.Box3(new THREE.Vector3(-.016, -.106, -.08), new THREE.Vector3(.016, -.007, .08))
      const { width, low } = jamb(van), well = tray(van)
      const post = new THREE.Box3(new THREE.Vector3(glass - .045, high, back - .16), new THREE.Vector3(glass + .045, roof, back + .046))
      const panel = new THREE.Box3(new THREE.Vector3(width - .17, low, back + .01), new THREE.Vector3(width, high, jamb(van).front - .01))
      const inverse = new THREE.Matrix4(), p = new THREE.Vector3()
      for (const arc of [van ? 1.1 : .77, 1.36]) for (const leaving of [false, true]) {
        const path = new Boarding(door, seat, van ? -.677 : -.527, true, leaving)
        path.arc = arc
        let last: THREE.Vector3 | undefined, lastSlot = false
        const n = Math.ceil((path.end - path.begin) * 250)
        for (let i = 0; i <= n; i++) {
          const t = THREE.MathUtils.lerp(path.begin, path.end, leaving ? 1 - i / n : i / n)
          path.swing(t, leaving)
          const pose = path.sample(t, centre, turn, 0)
          const body = stance(path.pelvis, path.facing, pose)
          path.reach.solve(body)
          path.reach.other?.solve(body)
          const arm = body.get(path.left ? 'foreL' : 'foreR')!
          const slot = path.stowed
          const handle = slot ? slot.offset.clone().applyQuaternion(path.facing).add(path.pelvis) :
            new THREE.Vector3(0, -HAND_DROP - .02, 0).applyQuaternion(arm.q).add(arm.p)
          const at = visible(handle, path)
          if (last) assert.ok(at.distanceTo(last) < (lastSlot === !!slot ? .062 : .005), 'case jumped at ' + t)
          last = at
          lastSlot = !!slot
          if (slot) {
            assert.ok(Math.abs(at.x) < 1e-5 && Math.abs(at.z - well.z) < 1e-5)
            const gap = at.y - .434 * path.scale - well.y
            assert.ok(gap > -.001 && (slot.down < 1 || gap < .001), 'case missed tray at ' + t)
          }
          const q = path.facing.clone().multiply(new THREE.Quaternion().setFromAxisAngle(up, slot ? 0 : path.caseTurn!))
          inverse.copy(door.leaf.matrix).invert()
          for (const x of [-.066, .066]) for (const y of [-.434, -.27, -.106]) for (const z of [-.23, 0, .23]) {
            const corner = visible(p.set(x, y, z).applyQuaternion(q).add(handle), path)
            assert.ok(corner.z > back - .015 || corner.y < low || corner.x * door.side > width - .005, 'case in rear wing at ' + t)
            corner.applyMatrix4(inverse)
            corner.x *= door.side
            assert.ok(!panel.containsPoint(corner), 'case through door at ' + t)
          }
          if (t > .31 && t < .71) {
            const elbow = visible(p.set(0, .16, 0).applyQuaternion(arm.q).add(arm.p), path)
            elbow.x *= door.side
            assert.ok(post.distanceToPoint(elbow) > .06 * path.scale, 'elbow through post at ' + t)
          }
          q.invert()
          loop.max.y = -.007 - .075 * (slot?.down ?? 0)
          for (const part of ['shinL', 'shinR', 'thighL', 'thighR'] as const) {
            const limb = body.get(part)!
            for (const y of [-.16, 0, .16]) {
              p.set(0, y, 0).applyQuaternion(limb.q).add(limb.p).sub(handle).applyQuaternion(q)
              assert.ok(bag.distanceToPoint(p) > .08, 'case through ' + part + ' at ' + t)
              if (slot) assert.ok(loop.distanceToPoint(p) > .08, 'handle through ' + part + ' at ' + t)
            }
          }
        }
      }
    })

    test(name + ' has no wrist flip or foot jump at any compass point', () => {
      const seq = new Boarding(door, seat, van ? -.677 : -.527)
      for (let j = 0; j < 32; j++) {
        const rotation = new THREE.Quaternion().setFromAxisAngle(up, j * Math.PI / 16)
        let previous: Stance | undefined
        for (let t = seq.begin; t <= seq.end; t += 1 / (120 * 1.86)) {
          seq.swing(t)
          const pose = seq.sample(t, origin, rotation, .42)
          const sample = stance(seq.pelvis, seq.facing, pose)
          seq.reach.solve(sample)
          seq.reach.other?.solve(sample)
          if (previous) for (const [part, now] of sample) {
            const last: typeof now = previous.get(part)!
            assert.ok(last.q.angleTo(now.q) < .3, part + ' flipped at ' + t)
            assert.ok(last.p.distanceTo(now.p) < .08, part + ' jumped at ' + t)
          }
          previous = sample
        }
      }
      car.axles!.reset()
      assert.equal(door.angle, 0)
      assert.equal(new Boarding(door, seat, -.63, false).begin, 0)
    })
  }
}
