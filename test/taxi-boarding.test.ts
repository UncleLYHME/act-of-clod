import assert from 'node:assert/strict'
import test from 'node:test'
import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { FEET } from '../src/life/actor.ts'
import { Figure, type Look } from '../src/life/crowd.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import type { Site } from '../src/world/context.ts'
import { TaxiDoor } from '../src/world/taxi/boarding.ts'
import { PICKUPS } from '../src/world/taxi/ranks.ts'
import { Rider } from '../src/world/taxi/rider.ts'
import { carSpec } from '../src/world/vehicles.ts'

await RAPIER.init()

// Forward transforms from the crowd shader. Compare the actual palm
// and shoe ellipsoids with the moving handle and the pavement.
function measure(fig: Figure) {
  const { look: k, limbs: l } = fig
  const q = new Quaternion().setFromEuler(new Euler(l.lean, l.spin + l.waist, l.roll, 'YXZ')).premultiply(fig.q)
  const at = new Vector3(0, l.up + .85 * (k.tall - 1), 0).applyQuaternion(fig.q).add(fig.p)
  const m = new Matrix4().compose(at, q, new Vector3(k.wide, k.tall, k.wide))
  const axis = new Vector3(1, 0, 0)
  const hand = new Vector3(.057 + k.belly * .045, -.25, 0)
    .applyAxisAngle(axis, -l.elbowL).add(new Vector3(0, -.24, 0)).applyAxisAngle(axis, -l.armL)
    .applyAxisAngle(new Vector3(0, 0, 1), l.outL).add(new Vector3(.215, .2, 0)).applyMatrix4(m)
  const sole = (side: number, leg: number, knee: number) => {
    const level = leg - knee + Math.atan2(m.elements[9], m.elements[5])
    const flat = fig.plant * (1 - .72 * MathUtils.smoothstep(knee, 1.65, 2.37))
    const r = new Matrix4()
    const ankle = m.clone().multiply(r.makeTranslation(side * .11, -.39, 0))
      .multiply(r.makeRotationX(-leg)).multiply(r.makeTranslation(0, -.21, 0))
      .multiply(r.makeRotationX(knee)).multiply(r.makeTranslation(0, -.19, 0))
      .multiply(r.makeRotationX(level * flat))
    const e = ankle.elements, p = new Vector3(0, 0, .055).applyMatrix4(ankle)
    return p.y - Math.hypot(.088 * e[1], .06 * e[5], .15 * e[9])
  }
  return { hand, floor: Math.min(sole(1, l.legL, l.kneeL), sole(-1, l.legR, l.kneeR)) }
}

for (const [i, rank] of PICKUPS.entries()) {
  test('feet, grip and seat agree for the passenger from ' + rank.name, () => {
    const physics = new Physics()
    const s = { physics, eye: rank.aim, add: (spec: ThingSpec) => new Thing(physics, spec),
      crowd: { add: (look: Look) => new Figure(look) }, cabins: { passenger: () => {} }, extras: [] } as unknown as Site
    const rider = new Rider(s, rank, i)
    rider.reset()
    const car = new Thing(physics, carSpec([rank.x, 0, rank.z], rank.yaw, 0xffbd41, true))
    for (const leaving of [false, true]) for (const arc of [1.36, .91]) {
      const d = new TaxiDoor(car, rider.actor, rank, leaving)
      d.begin(s)
      d.path.arc = arc
      let grip = 0
      for (let tick = 0; tick <= 213; tick++) {
        const t = d.progress = tick / 200
        d.path.swing(t, leaving)
        d.draw()
        const { floor, hand } = measure(rider.actor.fig)
        const offset = floor + FEET - d.handle.y
        assert.ok(offset >= -.016 && (t >= .52 || offset < .035), 'floating or sunk at ' + t + ' by ' + offset)
        if (t >= .105 && t <= .21 || t >= .655 && t <= .971) {
          const error = hand.distanceTo(d.path.reach.at)
          grip = Math.max(grip, error)
        }
      }
      assert.ok(grip < .025, 'hand lost the handle by ' + grip + ' with arc ' + arc)
      const seat = car.spec.cabin!.seats[1]!.at
      const point = new Vector3(...seat).applyQuaternion(car.home.q).add(car.home.p)
      assert.ok(measure(rider.actor.fig).hand.distanceTo(point) < .55)
      assert.ok(rider.actor.fig.p.clone().setY(point.y).distanceTo(point) < .005)
    }
    physics.world.free()
  })
}
