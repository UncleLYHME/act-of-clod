import * as THREE from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { carPart, distance } from './views.ts'

function rim(b: Batch, radius: number): void {
  const r = radius, alloy = 0xcdd0c8, flat = { rz: Math.PI / 2 }
  // Rounded shoulders, a flat tread, and a rim recessed behind the sidewall.
  b.spin([[r * 0.61, -0.119], [r * 0.83, -0.119], [r * 0.956, -0.104], [r, -0.072],
    [r, 0.072], [r * 0.956, 0.104], [r * 0.83, 0.119], [r * 0.61, 0.119]],
  0, 0, 0, 0x343540, LOOK.tyre, 32, flat)
  b.cyl(r * 0.63, r * 0.63, 0.206, 0, 0, 0, 0x333343, LOOK.rubber, 20, flat)
  b.cyl(r * 0.46, r * 0.46, 0.209, 0, 0, 0, 0x636478, LOOK.metal, 20, flat)
  for (const e of [-1, 1]) {
    b.ring(r * 0.594, 0.015, e * 0.112, 0, 0, alloy, LOOK.metal, { ry: Math.PI / 2 }, 24)
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4
      b.box(0.028, r * 0.454, 0.048, e * 0.119, Math.cos(a) * r * 0.359, Math.sin(a) * r * 0.359, alloy, LOOK.metal, 0, { rx: a })
      b.cyl(0.009, 0.009, 0.012, e * 0.138, Math.cos(a) * r * 0.157, Math.sin(a) * r * 0.157, 0x343040, LOOK.metal, 6, flat)
    }
  }
  b.cyl(r * 0.215, r * 0.215, 0.277, 0, 0, 0, alloy, LOOK.metal, 16, flat)
  b.cyl(r * 0.095, r * 0.095, 0.287, 0, 0, 0, 0x484e63, LOOK.metal, 12, flat)
}

/** The rim, the five spokes and the disc between them tile a single
 * face. Overlapping sheets shimmer at a distance with a 24-bit depth
 * buffer. Both faces meet the last ring of the sidewall exactly. */
function alloy(b: Batch, r: number): void {
  const near = distance(b) === 1, sides = near ? 20 : 16, rim = .633 * r
  const lip = near ? .122 : .126
  const side = near ? [[rim, -lip], [r * .9, -lip], [r, -.082], [r, .082], [r * .9, lip], [rim, lip]] as const
    : [[rim, -lip], [r, -.094], [r, .094], [rim, lip]] as const
  b.spin(side, 0, 0, 0, 0x343540, LOOK.tyre, sides, { rz: Math.PI / 2 })

  const point = (a: number, radius: number) => new THREE.Vector2(Math.sin(a), Math.cos(a)).multiplyScalar(radius)
  const circle = (radius: number, n: number) => Array.from({ length: n }, (_, i) => point(i * Math.PI * 2 / n, radius))
  const face = new THREE.Shape(circle(rim, sides))
  const gaps = [new THREE.Shape(circle(.09 * r, 10))]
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
    b.put(silver, 0xcdd0c8, LOOK.metal, e * lip, 0, 0, flat)
    b.put(disc, near ? 0x55576a : 0x343540, LOOK.metal, e * lip, 0, 0, flat)
  }
}

export function roadWheel(radius: number): THREE.Mesh {
  return carPart(`tyre${radius}`, b => rim(b, radius), b => alloy(b, radius))
}
