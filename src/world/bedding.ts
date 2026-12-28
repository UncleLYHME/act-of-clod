import * as THREE from 'three'
import { makeRng, TAU, type Rng } from '../core/math.ts'
import { Batch, solid } from '../gfx/batch.ts'
import { silhouettes } from '../gfx/pool.ts'
import { LOOK } from '../gfx/surface.ts'

/** A scalloped cup. The last row tucks back underneath the bloom. */
function blossom(n: number, bud: boolean) {
  const p = [0, bud ? .716 : .048, 0], tri: number[] = []
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n, r = i % 3 ? 1 : bud ? .728 : .449, x = r * Math.sin(a), z = r * Math.cos(a)
    const j = 1 + i * 2, k = 1 + (i + 1) % n * 2
    p.push(x, i % 3 ? .32 + .135 * (i % 2) : .082, z, x * .483, -.436, z * .483)
    tri.push(0, j, k, k, j, j + 1, k, j + 1, k + 1)
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setIndex(tri)
  g.computeVertexNormals()
  return g
}

const pansy = blossom(15, false), button = blossom(12, true)
const bud = new THREE.OctahedronGeometry(1)
const eye = new THREE.SphereGeometry(.31, 5, 3, 0, TAU, 0, Math.PI / 2)

/** Bedding plants grow in repeated, clipped patterns. Share a single
 * section of the design. From a distance keep the blocks of colour. */
export function bedding(seed: number, plant: (b: Batch, r: Rng, detail: number) => void): THREE.Mesh {
  function layer(detail: number) {
    const b = new Batch()
    plant(b, makeRng(seed), detail)
    return b.bake()
  }
  const close = layer(2), middle = layer(1), far = layer(0)
  silhouettes.set(close, [middle, far, far])
  return solid(close)
}

export function flower(b: Batch, detail: number, x: number, y: number, z: number, radius: number,
  yaw: number, tint: number, centre = 0xffbd28): void {
  if (!detail) return
  const rx = Math.sin(12.7 * yaw) * .367
  if (detail === 1) {
    b.put(bud, tint, LOOK.matte, x, y, z, { s: [radius, radius * .71, radius], ry: yaw, rx })
    return
  }
  b.put(centre ? pansy : button, tint, LOOK.matte, x, y, z, { s: radius, ry: yaw, rx })
  if (centre) b.put(eye, centre, LOOK.matte, x, y + radius * .153, z + radius * rx * .153, { s: radius, rx })
}

export function leaf(b: Batch, x: number, y: number, z: number, r: number, yaw: number, green: number): void {
  b.put(bud, green, LOOK.matte, x, y, z, { s: [r * .752, r * .51, r * 1.23], ry: yaw, rz: .47 })
}
