import * as THREE from 'three'

/** Everything in a shape that faces the same way. Only worth drawing for an eye that is further along `way` than `from`. */
export interface Facet {
  geometry: THREE.BufferGeometry
  /** Null for whatever is round or crooked, which can be seen from anywhere. */
  way: readonly [number, number, number] | null
  from: number
}

const WAYS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const
/** Fewer triangles than this are not worth asking for separately. */
const SCRAP = 40

/**
 * Takes a shape apart by the way its faces look. A graphics card works out where every corner goes before it notices
 * that it is looking at the back of something, and most of a street is the back of something.
 */
export function facets(g: THREE.BufferGeometry): Facet[] {
  const index = g.index?.array, p = g.getAttribute('position').array, normal = g.getAttribute('normal'), raw = normal.array, wide = normal.itemSize
  if (!index?.length) return []
  // plain numbers in plain arrays: a street has a million corners, and a phone does this with the brakes on
  const flat = (normal.normalized ? (raw instanceof Int8Array ? 127 : 32767) : 1) * 0.999, faces = index.length / 3, corner = new Int8Array(normal.count).fill(-1), face = new Int8Array(faces), sizes = [0, 0, 0, 0, 0, 0]
  for (let v = 0, a = 0; v < corner.length; v++, a += wide) for (let k = 0; k < 3; k++) {
    const x = raw[a + k] ?? 0
    if (x > flat) corner[v] = k * 2
    else if (x < -flat) corner[v] = k * 2 + 1
  }
  for (let f = 0, i = 0; f < faces; f++, i += 3) {
    const k = corner[index[i] ?? 0] ?? -1
    face[f] = k >= 0 && corner[index[i + 1] ?? 0] === k && corner[index[i + 2] ?? 0] === k ? k : -1
    if (face[f] === k && k >= 0) sizes[k] = (sizes[k] ?? 0) + 1
  }
  const places = new Int32Array(normal.count).fill(-1), out: Facet[] = [], rest: number[] = []
  const gather = (k: number, into: number[]): number[] => {
    for (let f = 0, i = 0; f < faces; f++, i += 3) if (face[f] === k) into.push(index[i] ?? 0, index[i + 1] ?? 0, index[i + 2] ?? 0)
    return into
  }
  gather(-1, rest)
  WAYS.forEach((way, k) => {
    const n = sizes[k] ?? 0
    if (!n) return
    if (n < SCRAP) return void gather(k, rest)
    const tris = gather(k, []), [x, y, z] = way
    let from = Infinity
    for (const v of tris) from = Math.min(from, (p[v * 3] ?? 0) * x + (p[v * 3 + 1] ?? 0) * y + (p[v * 3 + 2] ?? 0) * z)
    out.push({ geometry: pick(g, tris, places), way, from })
  })
  if (rest.length) out.push({ geometry: pick(g, rest, places), way: null, from: -Infinity })
  return out
}

/** Only these triangles, and only the corners they use. `places` holds nothing but -1, before and after. */
function pick(g: THREE.BufferGeometry, tris: readonly number[], places: Int32Array): THREE.BufferGeometry {
  const index = new Uint32Array(tris.length), used: number[] = []
  for (let i = 0; i < tris.length; i++) {
    const v = tris[i] ?? 0
    let to = places[v] ?? -1
    if (to < 0) {
      places[v] = to = used.length
      used.push(v)
    }
    index[i] = to
  }
  const out = new THREE.BufferGeometry()
  for (const [name, a] of Object.entries(g.attributes)) {
    const from = a.array, n = a.itemSize, array = from.slice(0, used.length * n)
    for (let i = 0, to = 0; i < used.length; i++) for (let k = 0, at = (used[i] ?? 0) * n; k < n; k++) array[to++] = from[at++] ?? 0
    out.setAttribute(name, new THREE.BufferAttribute(array, n, a.normalized))
  }
  for (const v of used) places[v] = -1
  return out.setIndex(new THREE.BufferAttribute(index, 1))
}
