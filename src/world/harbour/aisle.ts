import type * as THREE from 'three'
import { clamp } from '../../core/math.ts'
import type { Carrier } from '../../physics/carry.ts'
import type { Thing } from '../../physics/thing.ts'

/** Pressing into a seat at speed can make the character controller
 * add the ship's velocity twice. Inside the saloon, resolve a planted
 * stride against the same boxes in deck coordinates. Keep the normal
 * controller on the ramps, on top of seats and during jumps. */
export class Aisle implements Carrier {
  readonly hard = true
  readonly body: Thing
  constructor(boat: Thing) { this.body = boat }

  floor(p: THREE.Vector3, underfoot: Thing | null): Carrier | undefined {
    if (underfoot !== this.body) return
    const deck = this.body.body.translation()
    if (p.y - deck.y < 1 && Math.abs(p.z - deck.z) < 2.31 && Math.abs(p.x) < 1.32) return this
  }

  enclose(p: THREE.Vector3, radius: number, half: number, planted: boolean, rise: number): boolean {
    for (const shape of this.body.spec.shapes) {
      if (shape.kind !== 'box' || !shape.at) continue
      const [x, y, z] = shape.at, [w, h, d] = shape.half
      if (y + h <= 0 || y - h > half * 2) continue
      const dx = p.x - clamp(p.x, x - w, x + w), dz = p.z - clamp(p.z, z - d, z + d)
      const length = Math.hypot(dx, dz)
      if (length >= radius || length < .001) continue
      p.x += dx * (radius / length - 1)
      p.z += dz * (radius / length - 1)
    }
    if (!planted || rise > 0 || p.y > half + .07) return false
    p.y = half
    return true
  }
}
