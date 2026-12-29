import * as THREE from 'three'
import { TREAD } from '../audio/tread.ts'
import { clamp } from '../core/math.ts'
import { onRoad } from '../life/pavement.ts'
import { RAPIER } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { hubRadius } from '../world/cars/suspension.ts'
import { paved } from '../world/ground.ts'
import { gravel } from '../world/parkway.ts'
import { footpath } from '../world/streets/plan.ts'
import type { FlingWorld } from './fling.ts'

const p = new THREE.Vector3()
const ray = new RAPIER.Ray(p, { x: 0, y: -1, z: 0 })

/** A wheel still on the road can keep the car under power while the
 * broken corner clears a kerb. Only grind at the disc that touched. */
export function scrape(world: FlingWorld, car: Thing, q: THREE.Quaternion, speed: number): boolean {
  const { walker, sound, particles, physics, town } = world
  const a = car.spec.axles!, radius = hubRadius(a.truck)
  let touched = false
  for (const hub of a.hubs) if (hub.visible) {
    p.copy(hub.position).applyQuaternion(q).add(walker.pos)
    const hit = physics.world.castRayAndGetNormal(ray, radius + .036, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, car.body)
    if (!hit || hit.normal.y < .5 || hit.timeOfImpact < radius - .068) continue
    touched = true
    p.y += .043 - hit.timeOfImpact
    const k = clamp(speed / 9, .34, 1)
    const push = { x: -walker.vel.x * .19, y: 1.2, z: -walker.vel.z * .19 }
    const { x, z } = p
    const grit = p.y < .1 && gravel(x, z)
    if (p.y < .1 && !onRoad(x, z) && !paved(x, z) && !footpath(x, z) && !town.districts.yards.paved(x, z, true)) {
      const snow = walker.grip < .2, wet = !snow && walker.grip < .8
      const step = snow ? TREAD.snow : wet ? TREAD.wet : grit ? TREAD.gravel : TREAD.grass
      sound.play('step', { at: p, step, k: .92 * k })
      particles.burst('crumb', p, { n: 5, speed: 1.7, size: .038, life: .4, push,
        color: snow ? 0xe5edf2 : grit ? [0xd8bba2, 0x948775] : [0x83603b, 0x6c4a2a, 0x899838] })
    } else {
      sound.play('scrape', { at: p, k })
      particles.burst('star', p, { n: 4, speed: 1.4, size: .041, life: .231, color: [0xffae42, 0xffeea0], push })
    }
  }
  return touched
}
