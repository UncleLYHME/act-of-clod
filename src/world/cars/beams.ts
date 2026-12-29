import * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import { dipped, REACH, SLOPE, stops, WIDTH } from '../../gfx/dipped.ts'
import { RAPIER, type Physics } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'

const origin = new THREE.Vector3(), direction = new THREE.Vector3(), forward = new THREE.Vector3()
const q = new THREE.Quaternion(), ray = new RAPIER.Ray(origin, direction)

/** The driver's lamps light the meshes themselves. Sample the intervening
 * traffic and buildings at lamp height without a second scene render. */
export class Beams {
  readonly axis = dipped.uBeam.value
  readonly bulbs = [dipped.uLampA.value, dipped.uLampB.value] as const
  readonly depth = stops
  private readonly physics: Physics
  constructor(physics: Physics) { this.physics = physics }

  clear(): void { this.axis.z = 0 }

  cast(car: Thing, intensity: number): void {
    const { object, axles } = car.spec
    if (!object || !axles?.headlights || !axles.occupied || !object.visible) return
    q.copy(object.quaternion).multiply(axles.chassis.quaternion)
    if (forward.set(0, 1, 0).applyQuaternion(q).y < .68) return
    forward.set(0, 0, 1).applyQuaternion(q)
    const pitch = clamp(forward.y, -.15, .08)
    forward.setY(0).normalize()
    const { x, z } = forward
    for (let index = 0; index < 2; index++) {
      const lamp = axles.lamps[index]!, bulb = this.bulbs[index]!
      bulb.w = 0
      if (!lamp.lit.visible) continue
      origin.copy(lamp.frame.position).applyQuaternion(q).add(object.position)
      bulb.set(origin.x, origin.y, origin.z, 1)
      this.axis.set(x, z, intensity, pitch)
      for (let i = 0; i < WIDTH; i++) {
        const side = SLOPE * (2 * i / (WIDTH - 1) - 1)
        // Leave this unnormalised. Time of impact is distance straight
        // ahead, even for a ray at the edge of the beam.
        direction.set(x + z * side, 0, z - x * side)
        const hit = this.physics.world.castRay(ray, REACH, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
          undefined, undefined, car.body)
        this.depth[2 * i + index] = hit ? Math.round(hit.timeOfImpact * 255 / REACH) : 255
      }
    }
    if (this.axis.z) dipped.uStops.value.needsUpdate = true
  }
}
