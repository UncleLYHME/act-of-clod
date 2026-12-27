import { BufferGeometry, Float32BufferAttribute } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import type { Tint } from './item.ts'

const SOIL = 0x4c3727, STEM = 0x59813b
const LEAF: Look = [0.43, 0, 0.13, 0]
const greens = [0x256348, 0x5f9f41, 0x39874b, 0x91b842] as const

/** Two halves of a leaf, each folded down along the midrib. The outer
 * edge can sweep forward past the next rib to make the splits. */
function leaf(palm: boolean): BufferGeometry {
  const rows: [number, number][] = [[0, 0.018]]
  if (palm) {
    for (let i = 1; i < 12; i++) {
      const t = i / 12, breadth = 0.014 + 0.104 * Math.sin(Math.PI * Math.pow(t, 0.68))
      rows.push([t - 0.037, breadth], [t + 0.029, breadth * 0.94], [t + 0.038, 0.009])
    }
  } else rows.push([0.002, 0.11], [0.07, 0.157], [0.17, 0.164], [0.225, 0.041],
    [0.247, 0.173], [0.36, 0.167], [0.416, 0.042], [0.45, 0.152], [0.56, 0.126],
    [0.596, 0.037], [0.66, 0.104], [0.73, 0.087], [0.768, 0.03], [0.83, 0.061])
  rows.push([1, 0.002])
  const v: number[] = [], idx: number[] = []
  for (const side of [-1, 1]) for (const face of [-1, 1]) {
    for (const [i, [t, x]] of rows.entries()) {
      const a = v.length / 3
      const y = palm ? 0.63 * t - 0.91 * t * t : 0.28 * t - 0.47 * t * t
      const z = t * (palm ? 0.555 : 0.33)
      const sweep = palm ? 1.07 : 0.61 * Math.tanh(7 * t - 1)
      v.push(0, y, z, side * x, y - x * (palm ? 0.64 : 0.33), z + sweep * x)
      if (i === 0) continue
      if (side * face > 0) idx.push(a - 2, a, a - 1, a - 1, a, a + 1)
      else idx.push(a - 2, a - 1, a, a - 1, a + 1, a)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(v, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
const SPLIT = leaf(false), FROND = leaf(true)

function pot(b: Batch, radius: number, floor: number, height: number, tone: number): void {
  const y = floor + height
  b.cyl(radius, radius * 0.75, height - 0.046, 0, floor + (height - 0.046) / 2, 0, tone, LOOK.gloss, 16)
  b.cyl(radius + 0.014, radius + 0.012, 0.071, 0, y - 0.0355, 0, tone, LOOK.gloss, 16)
  b.cyl(radius, radius, 0.017, 0, y - 0.083, 0, 0xffde92, LOOK.paint, 16)
  b.cyl(radius - 0.024, radius - 0.024, 0.024, 0, y - 0.009, 0, SOIL, LOOK.matte, 16)
}

export function monstera(b: Batch, [clay]: Tint): void {
  pot(b, 0.266, -0.9, 0.434, clay)
  b.cyl(0.018, 0.024, 1.134, 0, 0.094, 0, 0x95683d, LOOK.wood, 7)
  for (let i = 0; i < 12; i++) {
    const tall = i / 11, scale = 0.83 + 0.044 * (i % 4), height = -0.13 + tall * 0.903
    const reach = 0.171 - 0.102 * tall
    b.at(0, 0, 0, i * 2.4, () => {
      b.pipe([[0, height - 0.337, 0], [0, height - 0.068, reach * 0.46], [0, height, reach]], 0.012, STEM, LOOK.matte, 4)
      b.put(SPLIT, greens[i % 4]!, LEAF, 0, height, reach, { s: scale, rx: 0.39 - 0.57 * tall, rz: 0.21 * Math.sin(i * 4) })
    })
  }
}

export function palm(b: Batch, [clay]: Tint): void {
  pot(b, 0.326, -1.08, 0.358, clay)
  b.pipe([[0, -0.78, 0], [0.06, -0.3, 0], [0.02, 0.3, 0], [-0.038, 0.76, 0]], 0.064, 0xa36b39, LOOK.wood, 9)
  for (let i = 0; i < 11; i++) {
    const t = i / 10
    b.cyl(0.064, 0.076, 0.038, Math.sin(t * 3.93) * 0.055, -0.635 + t * 1.361, 0, 0x805032, LOOK.wood, 8)
  }
  for (let i = 0; i < 10; i++) {
    const high = i >= 6
    b.at(-0.038, 0.744, 0, i * 2.4, () => {
      b.put(FROND, greens[(i + 2) % 4]!, LEAF, 0, 0, 0, { rx: high ? -0.68 : 0.062 * (i % 3), s: high ? 0.755 : 0.955 })
    })
  }
  b.ball(0.096, -0.038, 0.754, 0, 0x6b8933, LEAF)
  b.ball(0.086, 0.041, 0.667, 0.081, 0x6a4028, LOOK.matte, { s: [1, 1.25, 1] })
}
