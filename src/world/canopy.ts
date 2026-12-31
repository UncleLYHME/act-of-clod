import * as THREE from 'three'
import { makeRng, TAU } from '../core/math.ts'
import { Batch, solid } from '../gfx/batch.ts'
import { silhouettes } from '../gfx/pool.ts'
import { LOOK, variant } from '../gfx/surface.ts'

/** The branch, leaves and snow all follow the same outline. */
export function bough(i: number, variety: number): { angle: number; reach: number; height: number } {
  const angle = i * TAU / 6 + 0.16 * Math.sin(i * 4)
  const lean = Math.cos(angle + variety * 1.7)
  const reach = i === 6 ? 0.07 : 0.87 + 0.1 * Math.sin(i * 7) + 0.11 * lean - (variety === 1 ? 0.12 : 0)
  const height = i === 6 ? (variety === 1 ? 2.08 : 1.62) :
    0.82 + ((i * 5) % 9) * 0.073 + (variety === 1 ? 0.22 : 0) + (variety === 2 ? 0.32 : 0.13) * lean
  return { angle, reach, height }
}
type Bough = (x: number, y: number, z: number, r: number, i: number) => void
export const boughs = (size: number, variety: number, visit: Bough): void => {
  for (let i = 0; i < 7; i++) {
    const { angle, reach, height } = bough(i, variety)
    visit(Math.sin(angle) * reach * size, height * size, Math.cos(angle) * reach * size, (0.78 + ((i * 37) % 10) * 0.02) * size, i)
  }
}

// Share one material for both kinds of tree. Each leaf casts a shadow
// and can be seen from below without a second copy of every triangle.
let leaves: THREE.MeshStandardMaterial | undefined
export interface Crown { sprays: THREE.BufferGeometry; core: THREE.BufferGeometry }

/** Keep the opaque centre in the ordinary batch. Only its back faces
 * cast shadows, even when the sun uses the larger distant silhouette. */
export function layers(near: Batch, mid: Batch, far: Batch, last: Batch): THREE.BufferGeometry {
  const g = near.bake()
  silhouettes.set(g, [mid.bake(), far.bake(), last.bake()])
  return g
}

export function foliageMesh({ sprays, core }: Crown): THREE.Mesh {
  if (!leaves) {
    leaves = variant()
    leaves.side = THREE.DoubleSide
    // Daylight shows through a leaf. Keep the sunlit normal on the
    // underside too, with a little less colour coming through.
    const standard = leaves.onBeforeCompile
    leaves.customProgramCacheKey = () => 'clod-leaves'
    leaves.onBeforeCompile = (shader, renderer) => {
      standard(shader, renderer)
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `
        #undef DOUBLE_SIDED
        #include <normal_fragment_begin>
        if (!gl_FrontFacing) diffuseColor.rgb *= .82;`)
    }
  }
  const mesh = solid(sprays)
  mesh.material = leaves
  mesh.add(solid(core))
  return mesh
}

// A folded spray of leaves.
export function leaflet(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, -0.02, 0, -0.41, 0.08, 0.46, -0.165, 0.05, 0.823, 0.126, 0, 1, 0.37, 0.16, 0.472,
  ], 3))
  g.setIndex([0, 1, 4, 4, 1, 2, 4, 2, 3])
  g.computeVertexNormals()
  return g
}

const LEAF = leaflet(), TIP = LEAF.clone().setIndex([0, 1, 3, 3, 4, 0])
// Beyond the river a leaf only needs its tip and two shoulders.
// Keep all seven clumps and all the visible tips at their original positions.
const SPECK = LEAF.clone().setIndex([1, 3, 4])
const SHADE = new THREE.IcosahedronGeometry(1, 1), LOBE = new THREE.IcosahedronGeometry(1, 0)
const points = SHADE.getAttribute('position')
// Break up the outline of a bough without opening gaps between its faces.
for (let i = 0; i < points.count; i++) {
  const x = points.getX(i), y = points.getY(i), z = points.getZ(i)
  const k = 0.655 + 0.104 * Math.sin(4 * x + 2 * z + 1) + 0.082 * Math.sin(6 * z - y * 2)
  points.setXYZ(i, k * x, k * y * 0.68, k * z)
}

const grown = new Map<string, Crown>()
export function canopy(color: number, size: number, variety: number): THREE.Mesh {
  const key = `${color}|${size}|${variety}`, known = grown.get(key)
  if (known) return foliageMesh(known)
  const b = new Batch(), middle = new Batch(), far = new Batch(), last = new Batch()
  const core = [new Batch(), new Batch(), new Batch(), new Batch()] as const
  const rng = makeRng(329 + variety * 3)
  boughs(size, variety, (x, y, z, r, i) => {
    const hue = new THREE.Color(color).offsetHSL((i % 3 - 1) * 0.017, -0.04, 0)
    core[3].put(LOBE, hue.clone().multiplyScalar(.84), LOOK.matte, x, y, z, { s: [r * .88, r * .59, r * .88], ry: i })
    for (const [view, tint, scale] of [[core[0], 0.47, 1], [core[1], 0.51, 1.03], [core[2], 0.69, 1.11]] as const) {
      view.put(SHADE, hue.clone().multiplyScalar(tint), LOOK.matte, x, y, z, { s: r * scale, ry: i })
    }
    // Two tiers of overlapping fans and a light, upward-growing tip.
    for (let j = 0; j < 37; j++) {
      const h = (j + 0.5) / 37, a = j * 2.4 + i * 0.88, at = r * (0.27 + 0.48 * Math.sin(h * Math.PI) ** 0.65 - 0.12 * h)
      const dx = Math.sin(a) * at, dz = Math.cos(a) * at, dy = (h - 0.47) * r * 1.39
      const bloom = hue.clone().offsetHSL((h - 0.5) * -0.043, 0.03, 0).multiplyScalar(0.71 + h * 0.92)
      const spread = rng.range(0.83, 1.13)
      for (let k = 0; k < 6; k++) {
        const fan = (k - 2.5) * 0.73, length = r * rng.range(0.233, 0.417) * spread
        const tint = bloom.clone().multiplyScalar(rng.range(0.75, 1.14))
        const atY = y + dy + rng.range(-0.054, 0.054) * r, width = length * rng.range(0.83, 1.25)
        const rx = rng.range(-0.54, 0.64) + 0.38 - h * 0.74, ry = a + fan, rz = fan * 0.37 + rng.range(-0.3, 0.3)
        b.put(LEAF, tint, LOOK.matte, x + dx, atY, z + dz, { s: [width, length, length], rx, ry, rz })
        // Thin the same spray in place. Its tip and the gaps between
        // branches stay put as the car approaches.
        if (k === 1 || k === 4) continue
        middle.put(TIP, tint, LOOK.matte, x + dx, atY, z + dz, { s: [width * 1.36, length, length], rx, ry, rz })
        if (k === 0 || k === 5) continue
        far.put(TIP, tint, LOOK.matte, x + dx, atY, z + dz, { s: [width * 1.83, length, length], rx, ry, rz })
        if (k === 2 + j % 2) last.put(SPECK, tint, LOOK.matte, x + dx, atY, z + dz, { s: [width * 2.08, length, length], rx, ry, rz })
      }
    }
  })
  const crown = { sprays: layers(b, middle, far, last), core: layers(...core) }
  grown.set(key, crown)
  return foliageMesh(crown)
}

export function snowcaps(b: Batch, size: number, snow: number, variety: number): void {
  boughs(size, variety, (x, y, z, r, i) => {
    b.put(SHADE, snow, LOOK.matte, x, y + r * 0.42, z, { s: [r * 1.2, r * 0.64, r * 1.2], ry: i })
    for (let k = 0; k < 5; k++) {
      const a = k * TAU / 5 + i
      b.gem(r * 0.33, 1, x + r * 0.71 * Math.sin(a), y + r * (0.23 + 0.1 * Math.cos(a)), z + r * 0.71 * Math.cos(a), snow, LOOK.matte, { s: [1, 0.51, 1.15] })
    }
  })
}
