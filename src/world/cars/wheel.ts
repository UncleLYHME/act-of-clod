import * as THREE from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { carPart, distance } from './views.ts'

function rim(b: Batch, radius: number, style?: string): void {
  const wires = style === 'spokes', steel = style === 'steel', turbine = style === 'turbine'
  const r = radius, alloy = wires ? 0xffb429 : steel ? 0xedefda : turbine ? 0xa7b4c7 : 0xcdd0c8, flat = { rz: Math.PI / 2 }
  // Rounded shoulders, a flat tread, and a rim recessed behind the sidewall.
  b.spin([[r * 0.61, -0.119], [r * 0.83, -0.119], [r * 0.956, -0.104], [r, -0.072],
    [r, 0.072], [r * 0.956, 0.104], [r * 0.83, 0.119], [r * 0.61, 0.119]],
  0, 0, 0, 0x343540, LOOK.tyre, 32, flat)
  b.cyl(r * 0.63, r * 0.63, 0.206, 0, 0, 0, 0x333343, LOOK.rubber, 20, flat)
  b.cyl(r * 0.46, r * 0.46, 0.209, 0, 0, 0, 0x636478, LOOK.metal, 20, flat)
  for (const e of [-1, 1]) {
    b.ring(r * 0.594, 0.015, e * 0.112, 0, 0, alloy, LOOK.metal, { ry: Math.PI / 2 }, 24)
    if (steel) b.cyl(.578 * r, .578 * r, .025, e * .119, 0, 0, alloy, LOOK.gloss, 24, flat)
    const count = wires ? 16 : steel ? 10 : turbine ? 7 : 5
    for (let i = 0; i < count; i++) {
      const a = i * 2 * Math.PI / count
      const y = Math.cos(a) * r, z = Math.sin(a) * r
      if (steel) b.cyl(.025, .025, .007, e * .132, y * .438, z * .438, 0x202631, LOOK.rubber, 10, flat)
      else if (wires) {
        for (const s of [-1, 1]) b.box(.014, r * .464, .011, e * (.119 + .007 * s),
          y * .364, z * .364, alloy, LOOK.metal, .003, { rx: a + .3 * s })
      } else b.box(.028, r * .454, turbine ? .082 : .048, e * .119, y * .359, z * .359,
        alloy, LOOK.metal, turbine ? .009 : 0, { rx: a + (turbine ? e * .336 : 0) })
    }
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * .4
      b.cyl(0.009, 0.009, 0.012, e * 0.138, Math.cos(a) * r * 0.157, Math.sin(a) * r * 0.157, 0x343040, LOOK.metal, 6, flat)
    }
  }
  b.cyl(r * 0.215, r * 0.215, 0.277, 0, 0, 0, alloy, LOOK.metal, 16, flat)
  b.cyl(r * 0.095, r * 0.095, 0.287, 0, 0, 0, 0x484e63, LOOK.metal, 12, flat)
}

/** The rim, the five spokes and the disc between them tile a single
 * face. Overlapping sheets shimmer at a distance with a 24-bit depth
 * buffer. Both faces meet the last ring of the sidewall exactly. */
function alloy(b: Batch, r: number, style?: string): void {
  const near = distance(b) === 1, sides = near ? 20 : 12, rim = .633 * r
  const lip = near ? .122 : .126
  const side = near ? [[rim, -lip], [r * .9, -lip], [r, -.082], [r, .082], [r * .9, lip], [rim, lip]] as const
    : [[rim, -lip], [r, -.094], [r, .094], [rim, lip]] as const
  b.spin(side, 0, 0, 0, 0x343540, LOOK.tyre, sides, { rz: Math.PI / 2 })

  const point = (a: number, radius: number) => new THREE.Vector2(Math.sin(a), Math.cos(a)).multiplyScalar(radius)
  const circle = (radius: number, n: number) => Array.from({ length: n }, (_, i) => point(i * Math.PI * 2 / n, radius))
  const face = new THREE.Shape(circle(rim, sides))
  const gaps = [new THREE.Shape(circle(.09 * r, near ? 10 : 6))]
  for (let i = 0; i < 5; i++) {
    const start = i * Math.PI * .4, end = (i + 1) * Math.PI * .4
    const arc = near ? 4 : 2, points = [point(start + .417, .202 * r)]
    for (let j = 0; j <= arc; j++) points.push(point(start + .118 + j * (end - start - .236) / arc, .546 * r))
    points.push(point(end - .417, .202 * r))
    gaps.push(new THREE.Shape(points))
  }
  face.holes.push(...gaps)
  const silver = new THREE.ShapeGeometry(face), disc = new THREE.ShapeGeometry(gaps)
  for (const e of [-1, 1]) {
    const flat = { ry: e * Math.PI / 2 }
    b.put(silver, style === 'spokes' ? 0xffb429 : style === 'steel' ? 0xedefda : style === 'turbine' ? 0xa7b4c7 : 0xcdd0c8, LOOK.metal, e * lip, 0, 0, flat)
    b.put(disc, near ? 0x55576a : 0x343540, LOOK.metal, e * lip, 0, 0, flat)
  }
}

export function roadWheel(radius: number, style?: string): THREE.Mesh {
  return carPart(`tyre${radius}${style ?? ''}`, b => rim(b, radius, style), b => alloy(b, radius, style))
}
