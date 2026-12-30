import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Euler, Matrix4, Quaternion, Scene, Vector3 } from 'three'
import { clamp, makeRng, TAU } from '../src/core/math.ts'
import { ON_FOOT, perform, type Act } from '../src/life/acts.ts'
import { Actor } from '../src/life/actor.ts'
import { flight, heightAt, impact, land } from '../src/life/bounce.ts'
import { slabAt } from '../src/life/exit.ts'
import { JOBS } from '../src/life/jobs.ts'
import { COMPRESSION, deflection } from '../src/physics/rebound.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import type { Site } from '../src/world/context.ts'
import { Crowd, Figure } from '../src/life/crowd.ts'
import { grip } from '../src/life/grip.ts'
import { somebody, type Character } from '../src/life/looks.ts'
import { plantFeet, strideLength } from '../src/life/stride.ts'

// Apply the figure's actual scale, torso, knee and ankle transforms. Check
// the bottom of the shoe ellipsoid rather than the position of its joint.
function sole(fig: Figure, right: boolean) {
  const { limbs: l, look: { wide, tall } } = fig
  const leg = right ? l.legR : l.legL, knee = right ? l.kneeR : l.kneeL
  const q = new Quaternion().setFromEuler(new Euler(l.lean, l.spin, l.roll, 'YXZ'))
  const body = new Matrix4().compose(new Vector3(0, .85 * tall + l.up, 0), q, new Vector3(wide, tall, wide))
  const level = leg - knee + Math.atan2(body.elements[9], body.elements[5])
  const t = clamp((knee - 1.65) / .72)
  const m = new Matrix4()
  body.multiply(m.makeTranslation(right ? -.11 : .11, -.39, 0))
    .multiply(m.makeRotationX(-leg)).multiply(m.makeTranslation(0, -.21, 0))
    .multiply(m.makeRotationX(knee)).multiply(m.makeTranslation(0, -.19, 0))
    .multiply(m.makeRotationX(level * fig.plant * (1 - .72 * t * t * (3 - 2 * t))))
  const p = new Vector3(0, 0, .055).applyMatrix4(body), e = body.elements
  return { y: p.y - Math.hypot(.088 * e[1], .06 * e[5], .15 * e[9]), z: p.z }
}

function cycle(who: Character, act: Act, direction = 1) {
  const { gait, look } = who
  const f = new Figure(look)
  f.plant = 1
  const length = strideLength(act, gait, look)
  return Array.from({ length: 121 }, (_, n) => {
    const t = direction * TAU * n / 120
    perform(f.limbs, act, t, gait, 'none', 60, 1)
    plantFeet(f, act, gait, t)
    const shift = length * t / TAU
    const left = sole(f, false), right = sole(f, true)
    left.z += shift
    right.z += shift
    return { left, right, hip: f.limbs.up }
  })
}

test('the leading glazier walks backwards through the same steps as the trailing glazier', () => {
  const who = somebody(makeRng(20))
  const ahead = cycle(who, 'carry')
  const back = cycle(who, 'carry', -1).reverse()
  for (const [n, frame] of ahead.entries()) {
    for (const foot of ['left', 'right'] as const) {
      assert.ok(Math.abs(frame[foot].y - back[n]![foot].y) < 1e-6, 'backwards stride lost its lift')
      assert.ok(Math.abs(frame[foot].z - ahead[120]![foot].z - back[n]![foot].z + ahead[0]![foot].z) < 1e-6, 'foot jumped at the wrap')
    }
  }
})

test('both palms stay on the crossbar through the lift and stride, with elbows outside the coat', () => {
  const fist = new Vector3(), target = new Vector3()
  for (const build of [0, 1, 2, 3, 4, 5, 6, 7] as const) {
    const { look, gait } = somebody(makeRng(511), { build })
    const f = new Figure(look), l = f.limbs
    f.p.set(0, .86, 0)
    f.plant = 1
    for (let i = -40; i <= 60; ++i) {
      const t = Math.max(0, i) * TAU / 60, dip = Math.max(0, -i / 40)
      perform(l, 'carry', t, gait, 'none', 60, 1)
      if (dip) {
        l.lean = .33 * dip
        l.up = -(.13 + Math.max(0, look.tall - 1) * .6) * dip
        plantFeet(f, 'haul', gait, 0, 0, 0)
      } else plantFeet(f, 'carry', gait, t)
      for (const side of [-1, 1] as const) {
        target.set(side * (.272 + .045 * look.belly) * look.wide, 1 - .21 * dip, 1.85 - 1.545)
        grip(f, side, target, fist, true)
        assert.ok(side * fist.x > .13 && side * fist.x < .426, 'outside the handle')
        const miss = Math.hypot(fist.z - target.z, fist.y - target.y)
        assert.ok(miss < .055, 'build ' + build + ' missed the handle by ' + miss + ' at ' + i)
      }
      assert.equal(Math.abs(l.outL) + Math.abs(l.outR), 0)
    }
  }
})

for (const act of ON_FOOT) test(`pedestrians ${act} without sliding or sinking on level ground`, () => {
  const rng = makeRng(42)
  for (const build of [0, 1, 2, 3, 4, 5, 6, 7] as const) {
    const frames = cycle(somebody(rng, { build }), act)
    const walking = ['walk', 'sneak', 'carry'].includes(act)
    let flying = 0
    for (const side of ['left', 'right'] as const) {
      let grounded = 0
      for (let n = 1; n < frames.length; n++) {
        const prev = frames[n - 1]!, next = frames[n]!
        const a = prev[side], b = next[side]
        assert.ok(b.y > -.004, `${build}: sole below floor at ${n}, ${b.y}`)
        assert.ok(Math.abs(next.hip - prev.hip) < .013, `${build}: abrupt hip shift at ${n}`)
        if (side === 'left' && Math.min(next.left.y, next.right.y) > .025) flying++
        if (Math.max(a.y, b.y) > .003) continue
        assert.ok(Math.abs(b.z - a.z) < .003, `${build}: planted shoe slipped at ${n}`)
        grounded++
      }
      assert.ok(grounded > (walking ? 52 : 22), `${build}: weight never settled on ${side} foot`)
    }
    if (walking) assert.equal(flying, 0)
    else assert.ok(flying >= 30 && flying <= 56, `${build}: implausible flight duration`)
  }
})

test('a walker plants on both levels of the kerb and stops with both feet down', () => {
  const { gait, look } = somebody(makeRng(23))
  Object.assign(look, { wide: 1, tall: 1 })
  Object.assign(gait, { stride: .61, lean: .06, waddle: .03 })
  const f = new Figure(look)
  f.plant = 1
  // Stand astride the edge of the east pavement on the zebra crossing.
  // The physical waist is still climbing when the leading foot lands.
  const t = Math.PI * .5
  for (const direction of [1, -1]) {
    // Centre the two shoes, which extend .055 m past their ankles.
    f.p.set(4.88 - direction * .055, .91, 31)
    perform(f.limbs, 'walk', t, gait, 'none', 60, 1)
    plantFeet(f, 'walk', gait, t, 0, 1, direction * Math.PI / 2)
    for (const right of [false, true]) {
      const { z, y } = sole(f, right)
      const floor = direction * z > 0 ? .14 : .02
      assert.ok(Math.abs(f.p.y - .86 + y - floor) < .003, 'missed the kerb')
    }
  }
  f.p.set(6, 1, 31)
  perform(f.limbs, 'carry', .12, gait, 'none', 60, 1)
  plantFeet(f, 'carry', gait, .12, 0, 0, Math.PI / 2)
  assert.ok(Math.abs(sole(f, false).y) < .001 && Math.abs(sole(f, true).y) < .001)
  assert.ok(f.limbs.armR > 1, 'dropped the glass while waiting')
})

test('a glazier plants on the bank slab and step even when a customer passes', async () => {
  await RAPIER.init()
  const physics = new Physics(), eye = new Vector3(49, 2, -77), rng = makeRng(23)
  const add = (spec: ThingSpec) => {
    const thing = new Thing(physics, spec)
    physics.add(thing)
    return thing
  }
  const site = { physics, eye, rng, add } as unknown as Site
  const crowd = new Crowd(new Scene(), 2, { shadow: false, far: 130 })
  // The bank ends at x = 49. Its step extends 57 cm into the yard.
  add({ name: 'Bank', cover: 'building', nature: 'fixed', value: 0, at: [47, 0, -77],
    shapes: [{ kind: 'box', half: [2, .15, 1] }, { kind: 'box', half: [.29, .045, 1], at: [2.28, .035, 0] }] })
  const customer = new Actor(site, crowd, { indoors: true })
  customer.cast(customer.who, new Vector3(48.8, 1.01, -77), 0, 'Customer')
  const carrier = new Actor(site, crowd, { indoors: false })
  carrier.floor = (x, z) => slabAt(physics, x, z)
  physics.meet()
  const { gait, look } = carrier.who
  Object.assign(look, { wide: 1, tall: 1 })
  Object.assign(gait, { stride: .61, lean: .06, waddle: .03 })
  const f = carrier.fig
  for (const x of [46, 49, 49.57, 51]) {
    carrier.cast(carrier.who, new Vector3(x - .055, 1, -77), Math.PI / 2, 'Glazier')
    carrier.do('walk')
    carrier.paces(strideLength('walk', gait, look) / 4)
    carrier.animate(1)
    for (const right of [false, true]) {
      const { z, y } = sole(f, right)
      const at = f.p.x + z, floor = at < 49 ? .15 : at < 49.57 ? .08 : 0
      assert.ok(Math.abs(f.p.y - .86 + y - floor) < .003, 'shoe missed the surface at ' + x)
    }
  }
})

test('standing guests cheer on both feet while riders keep their knees bent', () => {
  const { look, gait } = somebody(makeRng(95))
  const f = new Figure(look)
  for (const name of ['railway', 'cake', 'tesla', 'horse', 'cow', 'dinghy'] as const) {
    const job = JOBS[name]!
    let raised = false
    for (let i = 0; i < 360; i++) {
      perform(f.limbs, job.act, i / 60, gait, 'none', 60, 1)
      raised ||= Math.min(f.limbs.armL, f.limbs.armR) > 2.35
      for (const right of [true, false]) {
        const y = sole(f, right).y
        assert.ok(job.where === 'on' ? y > .1 : Math.abs(y) < .001, name + ' shoe ' + y)
      }
    }
    assert.ok(raised, name + ' never cheered')
  }
})

test('the castle takes the weight of both shoes, then releases a single jump regardless of gesture', () => {
  for (const build of [0, 2, 3, 6] as const) {
    const { look, gait } = somebody(makeRng(51), { build })
    const f = new Figure(look)
    for (const act of ['hooray', 'disco', 'jumps', 'fall', 'hail'] as const) {
      const high = .66, speed = impact(1.7)
      const air = flight(high)
      assert.ok(Math.abs(heightAt(COMPRESSION + air / 2, high) - high) < .001)
      assert.ok(Math.abs(heightAt(COMPRESSION + air - .0001, high) / .0001 - impact(high)) < .002)
      for (let i = 0; i <= 120; i++) {
        const t = COMPRESSION * i / 120
        perform(f.limbs, act, t + .37, gait, 'none', 60, 1)
        land(f, t, high, speed)
        const fabric = -.212 * deflection(t, speed)
        assert.equal(heightAt(t, high), 0)
        for (const right of [true, false]) {
          assert.ok(Math.abs(sole(f, right).y - fabric) < .001, act + ' lost contact')
        }
      }
    }
  }
})

test('the movers brace both shoes throughout a pull, including the short and tall builds', () => {
  for (const build of [0, 1, 2, 3, 4, 5, 6, 7] as const) {
    const { look, gait } = somebody(makeRng(37), { build })
    const f = new Figure(look)
    f.plant = 1
    const positions = [[], []] as [number[], number[]]
    for (let i = 0; i <= 40; i++) {
      const k = i / 40
      f.limbs.lean = .158 - .272 * k
      f.limbs.up = -look.tall * (.047 + .053 * k)
      plantFeet(f, 'haul', gait, 0, 0, 0)
      for (const side of [0, 1] as const) {
        const foot = sole(f, !!side)
        positions[side].push(foot.z)
        assert.ok(Math.abs(foot.y) < .003, 'shoe left the pavement')
      }
    }
    for (const z of positions) assert.ok(Math.max(...z) - Math.min(...z) < .002, 'sliding foot')
  }
})

test('both hands meet the rope where the instanced model draws its fists', () => {
  const rng = makeRng(4101)
  for (let i = 0; i < 100; ++i) {
    const f = new Figure(somebody(rng).look), { wide, tall, belly } = f.look, l = f.limbs
    f.p.set(6.89, 1, 21.1)
    f.q.setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2 + .094)
    l.up = -.077 * tall
    l.lean = rng.range(-.19, .16)
    for (const side of [-1, 1] as const) {
      const target = new Vector3(6.51, 1.03 + (tall - 1) * .71, 21.1 + side * .197 * wide + rng.range(-.13, .13))
      const fist = new Vector3()
      grip(f, side, target, fist)
      const actual = new Vector3(side * (.272 + belly * .045), -.29, 0)
      const elbow = new Vector3(side * .27, -.04, 0), shoulder = new Vector3(side * .215, .2, 0)
      const x = new Vector3(1, 0, 0), z = new Vector3(0, 0, 1)
      actual.sub(elbow).applyAxisAngle(x, -(side === 1 ? l.elbowL : l.elbowR)).add(elbow)
        .sub(shoulder).applyAxisAngle(x, -(side === 1 ? l.armL : l.armR))
        .applyAxisAngle(z, side * (side === 1 ? l.outL : l.outR)).add(shoulder)
        .multiply(new Vector3(wide, tall, wide)).applyAxisAngle(x, l.lean)
        .add(new Vector3(0, l.up + .85 * (tall - 1), 0)).applyQuaternion(f.q).add(f.p)
      assert.ok(fist.distanceTo(actual) < .00001, 'rope left the fist')
      assert.ok(fist.distanceTo(target) < .16, 'the line caught a coat')
    }
  }
})
