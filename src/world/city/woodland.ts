import { BufferGeometry, CircleGeometry, Float32BufferAttribute } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { STUDIO } from '../layout.ts'
import { axis, rim, SIDES } from './extent.ts'
import type { Plant } from './greenway.ts'

const ground = new CircleGeometry(1, 10).rotateX(-Math.PI / 2)

/** Ferns grow out from the shaded side of a tree well. Keep the low
 * leaves on the ground when a passing car knocks the trunk loose. */
export function understory(s: Site, p: Plant, i: number) {
  const style = i % 3, berry = style === 1, moss = [0x618351, 0x73874b, 0x799057][style]!
  function floor(b: Batch, draft: boolean) {
    b.put(ground, moss, LOOK.grass, .03, -.008, .02, { s: [1.56, 1, 1.21] })
    for (const side of [-1, 1]) {
      const x = side * .97, z = side * .35
      if (draft) {
        b.gem(.39, 0, x, .172, z, 0x417449, LOOK.matte, { s: [1.36, .95, 1.24] })
        continue
      }
      for (let j = 0; j < 9; j++) {
        const a = j * 2.401, radius = .26 + .074 * Math.sin(j * 7.1)
        const dx = Math.cos(a), dz = Math.sin(a)
        b.gem(.21, 0, x + radius * dx, .18, z + radius * dz, j % 2 ? 0x487b42 : 0x589041, LOOK.matte,
          { s: [.57, 1.42, .86], ry: -a, rz: -.86 * (1 + .23 * Math.sin(j)) })
        if (j % 2 || style === 0 && side === 1) continue
        b.gem(.065, 0, x + dx * .372, .394 + .047 * Math.sin(a), z + dz * .372,
          berry ? 0xbe4643 : j % 3 ? 0xeec665 : 0xfff5d8, LOOK.matte)
      }
    }
    if (!draft) {
      for (let j = 0; j < 6; j++) {
        const a = j * 1.88
        b.gem(.187, 0, Math.sin(a) * 1.49, .013, Math.cos(a) * 1.09,
          j % 2 ? 0x8d937e : 0x868578, LOOK.matte, { s: [1.15, .53, .82], ry: a })
      }
    }
  }
  s.goods.of('forest floor ' + style, b => floor(b, false), [p.x, 0, p.z], p.angle, b => floor(b, true), 'ground')
}

/** Four inks on the inside of the studio wall, below the join with
 * the curved ceiling. Trace its flat panels so no edge pokes through. */
export function cascades(b: Batch) {
  const { sin, cos } = Math
  let arc = 0
  for (let i = 0; i < SIDES; i++) {
    const a = rim(i, 1), c = rim(i + 1, 1)
    const length = Math.hypot(c.x - a.x, c.z - a.z)
    if (Math.max(a.x, c.x) < 71) continue
    const steps = Math.ceil(length / 1.42)
    function ink(color: number, inset: number, height: (d: number) => number) {
      const points: number[] = [], triangles: number[] = []
      for (let j = 0; j <= steps; j++) {
        const t = j / steps
        const x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t
        const dx = axis(x) - x, dz = STUDIO.z - z, k = inset / Math.hypot(dx, dz)
        const y = Math.max(-.08, Math.min(1, (x - 74) / 48) * height(arc + length * t))
        points.push(x + dx * k, -.18, z + dz * k, x + dx * k, y, z + dz * k)
        const n = 2 * j
        if (n) triangles.push(n - 2, n - 1, n, n - 1, n + 1, n)
      }
      const ridge = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)).setIndex(triangles)
      ridge.computeVertexNormals()
      b.put(ridge, color, LOOK.matte)
    }
    const peak = (d: number) => 17 + sin(d * .043) * 3.1 + cos(d * .197) * 1.36 + sin(d * .27) * .81 +
      10.6 * Math.max(0, 1 - Math.abs(d % 283 - 141.5) / 34)
    ink(0xeee6ce, .055, peak)
    ink(0x84a4b0, .105, d => Math.min(peak(d), 20 + 1.31 * sin(.87 * d) + sin(d * 1.1)))
    ink(0x577d89, .157, d => 10.9 + sin(d * .061) * 3.1 + sin(d * .23) + .46 * sin(d))
    ink(0x376259, .21, d => 5.92 + cos(.092 * d) * 1.66 + sin(1.13 * d) + .78 * cos(d * 1.86))
    arc += length
  }
}
