import * as THREE from 'three'
import { TAU } from '../core/math.ts'
import { solid } from '../gfx/batch.ts'
import { looks, tints, type Look } from '../gfx/surface.ts'

export interface RingSpec {
  /** Position along the limb, 0 at the root and 1 at the tip. */
  t: number
  r: number
  color: number
  look: Look
}
const SIDES = 10
/** Once round, for all of them. */
const ROUND = Array.from({ length: SIDES + 1 }, (_, k) => [Math.cos((k / SIDES) * TAU), Math.sin((k / SIDES) * TAU)]).flat()
const T = new THREE.Vector3(), T2 = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), P = new THREE.Vector3()

/** A two-segment limb drawn as one bendy tube. */
export class NoodleLimb {
  readonly mesh: THREE.Mesh
  private readonly rings: readonly RingSpec[]
  private readonly pos: THREE.BufferAttribute
  private readonly nor: THREE.BufferAttribute

  constructor(rings: readonly RingSpec[]) {
    this.rings = rings
    const n = rings.length * (SIDES + 1)
    const color = new Float32Array(n * 3), look = new Float32Array(n * 4)
    const index: number[] = []
    const c = new THREE.Color()
    rings.forEach((ring, i) => {
      c.set(ring.color)
      for (let k = 0; k <= SIDES; k++) {
        const v = i * (SIDES + 1) + k
        color.set([c.r, c.g, c.b], v * 3)
        look.set(ring.look, v * 4)
        if (i && k) index.push(v, v - SIDES - 2, v - 1, v, v - SIDES - 1, v - SIDES - 2)
      }
    })
    const g = new THREE.BufferGeometry()
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', this.pos)
    g.setAttribute('normal', this.nor)
    g.setAttribute('color', tints(color))
    g.setAttribute('aLook', looks(look))
    g.setIndex(index)
    this.mesh = solid(g)
    this.mesh.frustumCulled = false
  }

  /** Bend through root, joint and tip. `side` fixes the twist of the tube. */
  update(a: THREE.Vector3, m: THREE.Vector3, b: THREE.Vector3, side: THREE.Vector3): void {
    // straight into the lists: this is five hundred corners in every frame
    const nor = this.nor.array, pos = this.pos.array
    this.rings.forEach((ring, i) => {
      const t = ring.t
      // a parabola pulled towards the joint, so the elbow stays an elbow but never creases
      const w0 = (1 - t) ** 2, w1 = 2 * t * (1 - t), w2 = t * t, pull = 1.7, sum = w0 + w1 * pull + w2
      P.set(0, 0, 0).addScaledVector(a, w0 / sum).addScaledVector(m, (w1 * pull) / sum).addScaledVector(b, w2 / sum)
      T.subVectors(m, a).normalize()
      T2.subVectors(b, m).normalize()
      T.lerp(T2, t).normalize()
      X.copy(side).addScaledVector(T, -side.dot(T)).normalize()
      Y.crossVectors(T, X)
      for (let k = 0; k <= SIDES; k++) {
        const cx = ROUND[k * 2] ?? 0, cy = ROUND[k * 2 + 1] ?? 0, v = (i * (SIDES + 1) + k) * 3
        const nx = X.x * cx + Y.x * cy, ny = X.y * cx + Y.y * cy, nz = X.z * cx + Y.z * cy
        nor[v] = nx
        nor[v + 1] = ny
        nor[v + 2] = nz
        pos[v] = P.x + nx * ring.r
        pos[v + 1] = P.y + ny * ring.r
        pos[v + 2] = P.z + nz * ring.r
      }
    })
    this.pos.needsUpdate = true
    this.nor.needsUpdate = true
  }
}
