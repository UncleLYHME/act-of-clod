import * as THREE from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

export const CREAM = 0xffefc9, ROSE = 0xe0345e, MINT = 0x2cc4ae, NAVY = 0x193855, TOFFEE = 0xb86529
const WAFER = 0xe7a040

/** Extrude a five-tooth nozzle around a tightening spiral. The last
 * bit of ice cream comes away from the machine in a little hook. */
function twist(): THREE.BufferGeometry {
  const points: number[] = [], index: number[] = [], steps = 103, sides = 10
  const along = (a: number) => {
    const t = Math.min(1, a), r = .17 * (1 - .91 * t ** 1.94), spin = 5.72 * Math.PI * t
    const curl = Math.max(0, (a - 1) / .22)
    return new THREE.Vector3(Math.sin(spin) * r + .178 * curl ** 1.64,
      .533 + .409 * t + .081 * t ** 6 + .214 * curl - .207 * curl * curl,
      Math.cos(spin) * r + .016 * curl)
  }
  const right = new THREE.Vector3(1, 0, 0)
  for (let i = 0; i <= steps; i++) {
    const a = 1.22 * i / steps, centre = along(a)
    const tangent = along(a + .001).sub(along(Math.max(0, a - .001))).normalize()
    right.addScaledVector(tangent, -right.dot(tangent)).normalize()
    const other = new THREE.Vector3().crossVectors(tangent, right)
    const size = .122 * (1 - .27 * a ** 3) * (1 - THREE.MathUtils.smoothstep(a, 1, 1.24))
    for (let j = 0; j < sides; j++) {
      const angle = j * Math.PI * 2 / sides, r = size * (j % 2 ? .806 : 1)
      points.push(...centre.clone().addScaledVector(right, Math.cos(angle) * r)
        .addScaledVector(other, Math.sin(angle) * r).toArray())
      if (i === steps) continue
      const v = i * sides + j, u = i * sides + (j + 1) % sides
      index.push(v, u, v + sides, v + sides, u, u + sides)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export function cornet(b: Batch, detail: boolean): void {
  b.spin([[.024, 0], [.172, .323], [.224, .353], [.241, .474], [.256, .487], [.252, .517], [0, .517]],
    0, 0, 0, WAFER, LOOK.paint, 16)
  if (detail) {
    for (let i = 0; i < 16; i++) b.at(0, 0, 0, i * Math.PI / 8, () => {
      b.box(.029, .142, .024, 0, .417, .23, 0xf5ba65, LOOK.paint, .006, { rx: .139 })
    })
    b.cyl(.18, .178, .029, 0, .303, 0, TOFFEE, LOOK.paint, 16)
    b.put(twist(), 0xffcdc1, LOOK.matte)
      .ball(.195, 0, .62, 0, 0xffbcb6, LOOK.matte, { s: [.94, 1.52, .94] })
  } else {
    b.spin([[.25, .504], [.278, .559], [.216, .651], [.248, .692], [.131, .79], [.179, .831],
      [.08, .926], [.039, 1.008], [0, 1.017]], 0, 0, 0, 0xffcdc1, LOOK.matte, 10)
  }
  b.box(.077, .449, .061, -.197, .801, -.023, 0x69311e, LOOK.matte, .011, { rz: .35 })
}
