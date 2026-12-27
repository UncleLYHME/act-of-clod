import * as THREE from 'three'
import { makeRng, TAU } from '../core/math.ts'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'

type Bough = (x: number, y: number, z: number, r: number, i: number) => void
const boughs = (size: number, visit: Bough): void => {
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 6 + 0.16 * Math.sin(i * 4), k = i === 6 ? 0 : (0.88 + 0.09 * Math.sin(i * 7)) * size
    const y = (i === 6 ? 1.66 : 0.82 + ((i * 5) % 9) * 0.073) * size
    visit(Math.sin(a) * k, y, Math.cos(a) * k, (0.78 + ((i * 37) % 10) * 0.02) * size, i)
  }
}

// A folded spray of leaves. The back is visible from the pavement, the top from the sling.
function leaflet(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, -0.02, 0, -0.41, 0.08, 0.46, -0.165, 0.05, 0.823, 0.126, 0, 1, 0.37, 0.16, 0.472,
  ], 3))
  const faces = [0, 1, 4, 4, 1, 2, 4, 2, 3]
  g.setIndex(faces)
  g.computeVertexNormals()
  g.setIndex([...faces, ...faces.reverse()])
  return g
}

const LEAF = leaflet()
const SHADE = new THREE.IcosahedronGeometry(1, 1)
const points = SHADE.getAttribute('position')
// Break up the outline of a bough without opening gaps between its faces.
for (let i = 0; i < points.count; i++) {
  const x = points.getX(i), y = points.getY(i), z = points.getZ(i)
  const k = 0.655 + 0.104 * Math.sin(4 * x + 2 * z + 1) + 0.082 * Math.sin(6 * z - y * 2)
  points.setXYZ(i, k * x, k * y * 0.68, k * z)
}

export function canopy(b: Batch, color: number, size: number, variety: number): void {
  const rng = makeRng(329 + variety * 3)
  boughs(size, (x, y, z, r, i) => {
    const hue = new THREE.Color(color).offsetHSL((i % 3 - 1) * 0.017, -0.04, 0)
    b.put(SHADE, hue.clone().multiplyScalar(0.47), LOOK.matte, x, y, z, { s: r, ry: i })
    // Two tiers of overlapping fans and a light, upward-growing tip.
    for (let j = 0; j < 37; j++) {
      const h = (j + 0.5) / 37, a = j * 2.4 + i * 0.88, at = r * (0.27 + 0.48 * Math.sin(h * Math.PI) ** 0.65 - 0.12 * h)
      const dx = Math.sin(a) * at, dz = Math.cos(a) * at, dy = (h - 0.47) * r * 1.39
      const bloom = hue.clone().offsetHSL((h - 0.5) * -0.043, 0.03, 0).multiplyScalar(0.71 + h * 0.92)
      const spread = rng.range(0.83, 1.13)
      for (let k = 0; k < 6; k++) {
        const fan = (k - 2.5) * 0.73, length = r * rng.range(0.233, 0.417) * spread
        const tint = bloom.clone().multiplyScalar(rng.range(0.75, 1.14))
        b.put(LEAF, tint, LOOK.matte, x + dx, y + dy + rng.range(-0.054, 0.054) * r, z + dz, {
          s: [length * rng.range(0.83, 1.25), length, length],
          rx: rng.range(-0.54, 0.64) + 0.38 - h * 0.74, ry: a + fan, rz: fan * 0.37 + rng.range(-0.3, 0.3),
        })
      }
    }
  })
}

export function snowcaps(b: Batch, size: number, snow: number): void {
  boughs(size, (x, y, z, r, i) => {
    b.put(SHADE, snow, LOOK.matte, x, y + r * 0.42, z, { s: [r * 1.2, r * 0.64, r * 1.2], ry: i })
    for (let k = 0; k < 5; k++) {
      const a = k * TAU / 5 + i
      b.gem(r * 0.33, 1, x + r * 0.71 * Math.sin(a), y + r * (0.23 + 0.1 * Math.cos(a)), z + r * 0.71 * Math.cos(a), snow, LOOK.matte, { s: [1, 0.51, 1.15] })
    }
  })
}
