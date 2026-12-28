import * as THREE from 'three'
import { TAU, type Rng } from '../../core/math.ts'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { bedding, leaf } from '../bedding.ts'

type Form = (point: THREE.Vector3, angle: number, height: number) => void

/** Clip the surface to a template, leaving a few tips proud of the
 * shears. Sample the same outline for the leaf sprays and the bush. */
function clip(b: Batch, r: Rng, detail: number, green: number, count: number, form: Form, spiral = false): void {
  const sides = 8 + detail * 6, layers = spiral ? 20 + detail * 14 : 6 + detail * 4
  const p = new THREE.Vector3(), shape = new THREE.BufferGeometry()
  const xyz = [], triangles = []
  for (let i = 0; i <= layers; ++i) for (let j = 0; j < sides; ++j) {
    form(p, TAU * j / sides, i / layers)
    const k = 1 + r.range(-.026, .026)
    if (i && i < layers) { p.x *= k; p.z *= k }
    xyz.push(p.x, p.y, p.z)
    if (!i) continue
    const a = i * sides + j, d = i * sides + (j + 1) % sides
    triangles.push(a - sides, d - sides, a, d - sides, d, a)
  }
  shape.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)).setIndex(triangles)
  shape.computeVertexNormals()
  b.put(shape, green, LOOK.boxwood)
  if (!detail) return
  const tips = detail === 1 ? Math.ceil(count * .25) : count
  for (let i = 0; i < tips; ++i) {
    const yaw = 2.4 * i + r.range(-.057, .057), height = (i + .5) / tips
    form(p, yaw, height)
    const c = new THREE.Color(green).multiplyScalar(r.range(.72, 1.68) * (.65 + height * .88))
    leaf(b, p.x, p.y, p.z, r.range(.026, .053), yaw + 1.42, c.getHex())
  }
}

function oval(b: Batch, r: Rng, detail: number, green: number, count: number, x: number, y: number, z: number,
  width: number, height: number, depth: number, tip = 0) {
  b.at(x, y, z, 0, () => {
    clip(b, r, detail, green, count, (p, a, u) => {
      const d = Math.sin(u * Math.PI), along = d * Math.cos(a)
      p.set(width * d * Math.sin(a), -height * Math.cos(u * Math.PI) + tip * along, depth * along)
    })
  })
}

/** Dark yew spirals lighten at the sunward lip. */
export function corkscrew(): THREE.Mesh {
  return bedding(943, (b, r, detail) => {
    b.cyl(.085, .104, 1.429, 0, .714, 0, 0x61422d, LOOK.wood, 9)
    clip(b, r, detail, 0x437131, 318, (p, a, u) => {
      const h = .302 + 2.606 * u
      const bevel = Math.sqrt(Math.min(1, (1 - u) * 17, u * 22))
      const arc = 2.68 * TAU * u - a
      const radius = (.864 - .628 * u) * bevel * (.535 + .465 * Math.pow(.5 + .5 * Math.cos(arc), .52))
      p.set(Math.sin(a) * radius, h, Math.cos(a) * radius)
    }, true)
    oval(b, r, detail, 0x729134, 39, 0, 2.945, 0, .24, .235, .24)
  })
}

/** Green breast, paler clipped wings and a painted wooden bill. */
export function drake(): THREE.Mesh {
  return bedding(6183, (b, r, detail) => {
    oval(b, r, detail, 0x486924, 147, 0, .867, -.18, .782, .714, 1.21, .17)
    oval(b, r, detail, 0x477e32, 42, 0, 1.387, .517, .361, .521, .428, .17)
    oval(b, r, detail, 0x266049, 81, 0, 1.925, .678, .502, .492, .529, .05)
    oval(b, r, detail, 0x447328, 22, 0, 1.022, -1.248, .461, .266, .466, -.224)
    for (const e of [-1, 1]) {
      oval(b, r, detail, 0x6b8a33, 46, e * .568, .963, -.401, .269, .448, .836, -.146)
    }
  })
}

export function features(): THREE.Mesh {
  const b = new Batch()
  for (const e of [1, -1]) {
    b.gem(.106, 1, e * .383, 2.012, .961, 0xefda98, LOOK.matte)
      .gem(.089, 1, e * .425, 2.019, 1.006, 0x222524, LOOK.gloss)
      .gem(.021, 0, e * .46, 2.065, 1.063, 0xfff5e0, LOOK.glow)
  }
  b.ball(.315, 0, 1.835, 1.307, 0xebad3b, LOOK.wood, { s: [1, .297, 1.213], rx: .092 })
    .ball(.33, 0, 1.739, 1.303, 0xc87828, LOOK.wood, { s: [1, .236, 1.172], rx: .112 })
  for (let i = 0; i < 18; i++) {
    const a = i * TAU / 18
    b.gem(.084, 1, .389 * Math.cos(a), 1.497, .548 + .42 * Math.sin(a), 0xdae798, LOOK.matte)
  }
  return b.mesh()
}
