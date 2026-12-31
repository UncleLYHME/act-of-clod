import { BufferGeometry, Float32BufferAttribute } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { reach } from './extent.ts'
import { ascent, COLUMNS, fromPath, level, NORTH, ROWS, STEP, WEST } from './terrain.ts'

type V = readonly [x: number, y: number, z: number]
const { min, max, abs, sin, cos } = Math

/** Clip a painted trail to individual faces. A flat ribbon over a
 * bumpy surface both floats on the inside and vanishes on the outside. */
function clip(face: V[], side: (p: V) => number) {
  const result: V[] = []
  let last = face.at(-1)!, before = side(last)
  for (const point of face) {
    const next = side(point)
    if (before < 0 !== next < 0) {
      const t = before / (before - next)
      result.push([last[0] + (point[0] - last[0]) * t, last[1] + (point[1] - last[1]) * t,
        last[2] + (point[2] - last[2]) * t])
    }
    if (next >= 0) result.push(point)
    last = point
    before = next
  }
  return result
}

const corridor = (r: number) => ascent.slice(1).map(([a, b], i) => {
  const [x, z] = ascent[i]!, n = Math.hypot(a - x, b - z), u = (a - x) / n, v = (b - z) / n
  const front = (p: V) => u * (p[0] - x) + v * (p[2] - z)
  const across = (p: V) => -v * (p[0] - x) + u * (p[2] - z)
  return [
    (p: V) => front(p) + r, (p: V) => n + r - front(p),
    (p: V) => across(p) + r, (p: V) => r - across(p),
    ...[-1, 1].flatMap(side => [
      (p: V) => front(p) + side * across(p) + r * Math.SQRT2,
      (p: V) => n - front(p) + side * across(p) + r * Math.SQRT2,
    ]),
  ]
})

const paths = [corridor(1.36), corridor(1.22)]

function track(out: number[], face: V[], layer: number) {
  const trails = paths[layer]!
  for (const edges of trails) {
    let polygon = face
    for (const edge of edges) {
      polygon = clip(polygon, edge)
      if (polygon.length < 3) break
    }
    for (let k = 2; k < polygon.length; k++) {
      for (const p of [polygon[0]!, polygon[k - 1]!, polygon[k]!]) out.push(p[0], p[1] + .014 + .014 * layer, p[2])
    }
  }
}

const grass = [0x809d62, 0x7d9960, 0x738f5a, 0x698d59, 0x719255]
const heath = [0x9ea264, 0x8e985e, 0x9b995f, 0x959964]
const stone = [0x716560, 0x817570, 0x766966, 0x968682, 0x958678]
const granite = [0x727689, 0x85808a, 0x626377, 0x847f81, 0x736e75]
const snow = [0xeeeae0, 0xe1e7ef, 0xd8e1e8, 0xf6f2e8]

/** Snow settles in hollows. Tall rock faces stay exposed while
 * sheltered foothills keep their green well up the mountainside. */
function colour(a: V, b: V, c: V) {
  const x = (a[0] + b[0] + c[0]) / 3, y = (a[1] + b[1] + c[1]) / 3, z = (a[2] + b[2] + c[2]) / 3
  const slope = (max(a[1], b[1], c[1]) - min(a[1], b[1], c[1])) / STEP
  const height = y + 2.87 * sin(x * .31) + 1.73 * cos(z * .14) + 1.14 * cos(x - z * .37)
  const palette = height > 41 + 5 * slope && slope < 1.33 ? snow
    : height > 34 || slope > .91 ? granite
    : height > 28 || slope > .68 ? stone
    : height > 19 ? heath : grass
  const tint = palette[Math.floor(abs(174.7 * sin(x * .161 + z))) % palette.length]!
  return tint
}

function surface(points: number[], index?: number[]) {
  const geo = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3))
  if (index) geo.setIndex(index)
  else geo.computeVertexNormals()
  return geo
}

/** One welded collider. Duplicate only the visible vertices, for flat
 * lighting. Draw the range in small sections to cull the opposite bank. */
export function hills(b?: Batch) {
  const positions: number[] = [], edges: number[] = []
  const vertices = new Int32Array(COLUMNS * ROWS).fill(-1)
  function vertex(index: number, p: V) {
    let id = vertices[index]!
    if (id < 0) {
      id = vertices[index] = positions.length / 3
      positions.push(...p)
    }
    edges.push(id)
  }
  const span = 16
  for (let j = 0; j < ROWS - 1; j += span) for (let i = 0; i < COLUMNS - 1; i += span) {
    const faces = new Map<number, number[]>(), route: number[][] = [[], []]
    const face = (a: V, c: V, d: V) => {
      const paint = colour(a, c, d)
      let list = faces.get(paint)
      if (!list) faces.set(paint, list = [])
      list.push(...a, ...c, ...d)
    }
    for (let v = j; v < min(ROWS - 1, j + span); v++) for (let u = i; u < min(COLUMNS - 1, i + span); u++) {
      const x = WEST + u * STEP, z = NORTH + v * STEP
      const y = level(u, v), right = level(u + 1, v), low = level(u, v + 1), end = level(u + 1, v + 1)
      const mountain = max(y, right, low, end) > 0, trail = fromPath(x, z) < 8
      if ((!mountain && !trail) || reach(x, z) > 1.061) continue
      const a: V = [x, y, z], c: V = [x + STEP, right, z], d: V = [x, low, z + STEP], e: V = [x + STEP, end, z + STEP]
      if (mountain) {
        const k = u + v * COLUMNS
        vertex(k, a); vertex(k + COLUMNS, d); vertex(k + 1, c)
        vertex(k + 1, c); vertex(k + COLUMNS, d); vertex(k + 1 + COLUMNS, e)
        if (b) { face(a, d, c); face(c, d, e) }
      }
      if (trail && b) {
        route.forEach((strip, k) => {
          track(strip, [a, d, c], k)
          track(strip, [c, d, e], k)
        })
      }
    }
    if (!b) continue
    for (const [paint, points] of faces)
      b.put(surface(points), paint, grass.includes(paint) || heath.includes(paint) ? LOOK.grass : LOOK.matte)
    for (const [k, strip] of route.entries())
      if (strip.length) b.put(surface(strip), k ? 0xd9b88d : 0xb69267, LOOK.grass)
  }
  return surface(positions, edges)
}

export function mountains(s: Site) {
  const geometry = hills(s.scenery)
  return s.add({
    name: 'Cascade Range', nature: 'fixed', cover: 'street', value: 20, at: [0, 0, 0],
    bounce: 0, friction: .8, shapes: [{ kind: 'mesh', geometry, smooth: true }],
    debris: { bit: 'puff', n: 5, color: [0xb89f78] },
  })
}
