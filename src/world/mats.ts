import * as THREE from 'three'
import { clamp } from '../core/math.ts'
import { deflection, MAT_DEPTH } from '../physics/rebound.ts'
import type { ThingSpec } from '../physics/thing.ts'
import type { Site } from './context.ts'

interface Dent { t: number; force: number; x: number; z: number }
const here = new THREE.Vector3()
const point = new THREE.Vector3()

/** The fabric is one moving surface. Neighbours can land at three
 * different points without moving a turret or stretching a steel leg. */
class Fabric {
  private readonly dents: Dent[] = []
  private readonly mat: THREE.Mesh
  private readonly rest: THREE.BufferAttribute
  private readonly normals: THREE.BufferAttribute
  private dirty = false
  private last = -Infinity
  private readonly radius: number

  constructor(mat: THREE.Mesh, radius: number) {
    this.mat = mat
    this.radius = radius
    // Dynamic vertices must stay out of the shared pool of rigid parts.
    mat.renderOrder = 1
    this.rest = mat.geometry.getAttribute('position').clone()
    this.normals = mat.geometry.getAttribute('normal').clone()
  }

  press(world: THREE.Vector3, t: number, speed: number): void {
    const p = this.mat.worldToLocal(point.copy(world))
    this.dents.push({ x: p.x, z: p.z, t, force: speed })
    if (this.dents.length > 6) this.dents.shift()
  }

  hooks(s: Site): Pick<ThingSpec, 'onStrike' | 'onReset' | 'flexible'> {
    return {
      flexible: true,
      onStrike: (_, hit) => {
        if (hit.speed < 2 || s.time - this.last < .17) return 0
        this.last = s.time
        this.press(hit.at, s.time, hit.speed)
        s.sound.play('boing', { at: hit.at, k: clamp(hit.speed / 8, .28, 1.2) })
        return 0
      },
      onReset: () => {
        this.dents.length = 0
        this.last = -Infinity
        if (this.dirty) this.flex(0)
      },
    }
  }

  draw(t: number, eye: THREE.Vector3): void {
    while (this.dents.length && t - this.dents[0]!.t > .61) this.dents.shift()
    if (!this.dirty && (!this.dents.length || this.mat.getWorldPosition(here).distanceToSquared(eye) > 46 ** 2)) return
    this.flex(t)
  }

  private flex(t: number): void {
    const { mat, rest, normals, dents, radius } = this
    const positions = mat.geometry.getAttribute('position'), ns = mat.geometry.getAttribute('normal')
    const depths = dents.map(d => MAT_DEPTH * deflection(t - d.t, d.force))
    const k = 1 / (radius * radius)
    for (let i = 0; i < rest.count; i++) {
      const x = rest.getX(i), y = rest.getY(i), z = rest.getZ(i)
      let depth = 0, dx = 0, dz = 0
      for (let j = 0; j < dents.length; j++) {
        const d = dents[j]!, u = x - d.x, v = z - d.z
        const weight = Math.max(0, 1 - (u * u + v * v) * k)
        const force = depths[j]! * weight * weight
        depth += force * weight
        dx += 6 * k * u * force
        dz += 6 * k * v * force
      }
      // Carry the original curved highlights round the slope of the dent.
      const ny = normals.getY(i)
      point.set(normals.getX(i) - dx * ny, ny, normals.getZ(i) - dz * ny).normalize()
      positions.setY(i, y - Math.min(.29, depth))
      ns.setXYZ(i, point.x, point.y, point.z)
    }
    positions.needsUpdate = ns.needsUpdate = true
    this.dirty = dents.length > 0
  }
}

export class Mats {
  private readonly beds: Fabric[] = []
  castle?: Fabric
  fit(mat: THREE.Mesh, radius: number): Fabric {
    const bed = new Fabric(mat, radius)
    this.beds.push(bed)
    return bed
  }
  draw(t: number, eye: THREE.Vector3): void {
    for (const bed of this.beds) bed.draw(t, eye)
  }
}
