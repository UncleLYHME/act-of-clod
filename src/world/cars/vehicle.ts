import { RAPIER } from '../../physics/physics.ts'
import type { Thing, ThingSpec } from '../../physics/thing.ts'
import { combustible, where } from '../bangs.ts'
import type { Site } from '../context.ts'
import type { Grudges } from '../grudges.ts'
import { Tank } from './tank.ts'

/** Every car that can change hands keeps one chassis, one cabin and
 * (except for the electric float) one tank for the life of that car. */
export function vehicle(site: Site, spec: ThingSpec, grudges: Grudges,
  landing: (car: Thing, ground: Thing, speed: number) => boolean): Thing {
  const { axles, motor, at } = spec
  if (axles && motor && !motor.electric) axles.tank = new Tank(motor, axles.truck, at[0], at[2])
  const body: ThingSpec = {
    ...spec, shapes: [...spec.shapes, ...axles?.contacts ?? []],
    onReset: t => {
      // Restarting the whole town can discard a walk mid-push.
      if (axles?.parked) handbrake(t, true)
      spec.onReset?.(t)
    },
  }
  const car = site.add(combustible(site, body, t => {
    const p = where(t), side = p.x > 0 ? 2.7 : -2.7
    const trip = t.appearance
    site.later(1.1, () => {
      if (t.appearance !== trip || t.spec.offstage && t.spec.axles?.parked) return
      grudges.provoke(p.setX(p.x + side), 'motorist', site.cabins.out(t))
    })
  }, landing))
  car.spec.collision?.fit(car)
  for (const door of axles?.doors ?? []) door.fit(site.physics, car)
  for (const panel of axles?.covers ?? []) panel.fit(site.physics, car)
  return car
}

/** Let the four wheel contacts roll while driving or pushing. Lock them
 * again on release, keeping the chassis free to respond to a collision. */
export function handbrake(car: Thing, on: boolean): void {
  for (const c of car.colliders.slice(-4)) {
    c.setFriction(on ? car.spec.friction ?? .6 : .015)
    c.setFrictionCombineRule(on ? RAPIER.CoefficientCombineRule.Average : RAPIER.CoefficientCombineRule.Min)
  }
}
