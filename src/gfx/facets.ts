import * as THREE from 'three'
import { reach } from './bounds.ts'

/** Everything in a shape that faces the same way. */
export interface Facet {
  /** Three to a triangle. Part of the `room` that was given. */
  corners: Int32Array
  /** Null for whatever is round or crooked, which can be seen from anywhere. */
  way: readonly [number, number, number] | null
}

const WAYS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const
/** Every way there is, and none of them. */
export const MOST = WAYS.length + 1
/** Fewer triangles than this are not worth asking for separately. */
const SCRAP = 40

/** Which of the six ways each corner looks, or -1. Once for all the shapes that share the corners. */
export function facing(normal: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Int8Array {
  // plain numbers in plain arrays: a street has a million corners, and a phone does this with the brakes on
  const { array, itemSize } = normal, flat = (normal.normalized ? (array instanceof Int8Array ? 127 : 32767) : 1) * 0.999, out = new Int8Array(normal.count).fill(-1)
  for (let v = 0, a = 0; v < out.length; v++, a += itemSize) for (let k = 0; k < 3; k++) {
    const x = array[a + k] as number
    if (x > flat) out[v] = k * 2
    else if (x < -flat) out[v] = k * 2 + 1
  }
  return out
}

/**
 * Takes a shape apart by the way its faces look. A graphics card works out where every corner goes before it notices
 * that it is looking at the back of something, and most of a street is the back of something.
 * `list` has three corners to a triangle, `looks` comes from `facing`, and the answer is written in `room`.
 */
export function facets(list: Uint32Array, looks: Int8Array, room: Int32Array): Facet[] {
  // the first is for whatever looks nowhere in particular
  const count = new Int32Array(MOST), way = new Int8Array(list.length / 3)
  for (let f = 0, i = 0; i < list.length; f++, i += 3) {
    const k = looks[list[i] as number] as number, to = k >= 0 && looks[list[i + 1] as number] === k && looks[list[i + 2] as number] === k ? k + 1 : 0
    way[f] = to
    count[to] = (count[to] as number) + 1
  }
  // the six ways one after the other, then the rest, and the scraps behind that
  const at = new Int32Array(MOST), out: Facet[] = []
  let end = 0
  WAYS.forEach((w, i) => {
    const n = count[i + 1] ?? 0
    if (n < SCRAP) return
    at[i + 1] = end
    out.push({ corners: room.subarray(end, end += n * 3), way: w })
  })
  const rest = end
  end += (count[0] ?? 0) * 3
  at[0] = rest
  WAYS.forEach((_, i) => {
    const n = count[i + 1] ?? 0
    if (n >= SCRAP) return
    at[i + 1] = end
    end += n * 3
  })
  if (end > rest) out.push({ corners: room.subarray(rest, end), way: null })
  for (let f = 0, i = 0; i < list.length; f++, i += 3) {
    const k = way[f] as number, to = at[k] as number
    room[to] = list[i] as number
    room[to + 1] = list[i + 1] as number
    room[to + 2] = list[i + 2] as number
    at[k] = to + 3
  }
  return out
}

/** The box and the ball it fits in. Only worth drawing for an eye that is further along its way than `from`. */
export function extent({ corners, way: w }: Facet, place: Float32Array): { box: THREE.Box3; ball: THREE.Sphere; from: number } {
  const { box, ball } = reach(corners, place), { min, max } = box
  // whichever side of the box is nearest
  return { box, ball, from: w ? Math.min(min.x * w[0], max.x * w[0]) + Math.min(min.y * w[1], max.y * w[1]) + Math.min(min.z * w[2], max.z * w[2]) : -Infinity }
}

/**
 * A new place for each of `n` corners, so that those that are drawn together lie together. A graphics card fetches corners
 * by the handful, and a list that picks one here and one there pays for all the others as well.
 * `views` are the same corners taken apart from closer by and from further away. Corners in exactly the same lists end up
 * in one run, in the order they had, and every list is made of whole runs.
 */
export function together(views: readonly (readonly Facet[])[], n: number): Uint32Array {
  // which way it looks, and one bit for each view that has it: among those that look that way, and among the crooked
  const bits = views.length, runs = MOST << (bits * 2), used = new Uint16Array(n), start = new Uint32Array(runs + 1), to = new Uint32Array(n)
  views.forEach((sides, view) => {
    for (const { corners, way } of sides) {
      const bit = way ? ((WAYS.findIndex((w) => w === way) + 1) << (bits * 2)) | (1 << (bits + view)) : 1 << view
      for (let i = 0; i < corners.length; i++) used[corners[i] as number] = (used[corners[i] as number] as number) | bit
    }
  })
  for (let v = 0; v < n; v++) start[(used[v] as number) + 1] = (start[(used[v] as number) + 1] as number) + 1
  for (let k = 0; k < runs; k++) start[k + 1] = (start[k + 1] as number) + (start[k] as number)
  for (let v = 0; v < n; v++) {
    const k = used[v] as number, at = start[k] as number
    to[v] = at
    start[k] = at + 1
  }
  return to
}
