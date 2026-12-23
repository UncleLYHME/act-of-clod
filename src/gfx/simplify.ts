import * as THREE from 'three'

/**
 * The same shape with nothing smaller than `cell` metres left in it, for when `cell` is about the size of a pixel.
 * Corners that share a cell become one: the one furthest out, so that a window never sinks into the car it is on.
 * `apart` names an attribute whose values are never mixed, such as the bone a corner belongs to.
 */
export function simplify(g: THREE.BufferGeometry, cell: number, apart?: string): THREE.BufferGeometry {
  const index = g.index?.array, pos = g.getAttribute('position').array, normal = g.getAttribute('normal'), nor = normal.array, tilt = normal.itemSize, unit = 1.4 / (normal.normalized ? (nor instanceof Int8Array ? 127 : 32767) : 1)
  if (!index?.length) return g.clone()
  const n = normal.count, seen = new Uint8Array(n), used: number[] = []
  for (let i = 0; i < index.length; i++) {
    const v = index[i] ?? 0
    if (seen[v]) continue
    seen[v] = 1
    used.push(v)
  }
  const parts = apart ? kinds(used, n, [g.getAttribute(apart)]) : new Int32Array(n), like = kinds(used, n, Object.entries(g.attributes).filter(([k]) => k !== 'position' && k !== 'normal').map(([, a]) => a))
  /** Six numbers for each part: how far it reaches. */
  const reach: number[] = []
  for (const v of used) for (let k = 0, at = (parts[v] ?? 0) * 6, a = v * 3; k < 3; k++, at += 2, a++) {
    const x = pos[a] ?? 0
    reach[at] = Math.min(reach[at] ?? Infinity, x)
    reach[at + 1] = Math.max(reach[at + 1] ?? -Infinity, x)
  }
  /** Cell of every corner, and the corner that stands for each cell. */
  const cells = new Map<number, number>(), home = new Int32Array(n), best: number[] = [], furthest: number[] = []
  for (const v of used) {
    const who = parts[v] ?? 0, a = v * 3, at = who * 6
    let key = who, far = 0
    for (let k = 0; k < 3; k++) {
      const x = pos[a + k] ?? 0
      key = key * SPAN + Math.round(x / cell) + SPAN / 2
      far += (x - ((reach[at + k * 2] ?? 0) + (reach[at + k * 2 + 1] ?? 0)) / 2) ** 2
    }
    let c = cells.get(key)
    if (c === undefined) {
      cells.set(key, c = best.length)
      best.push(v)
      furthest.push(far)
    } else if (far > (furthest[c] ?? 0)) {
      best[c] = v
      furthest[c] = far
    }
    home[v] = c
  }
  // what is left of the corners: one for every cell, way of facing and colour
  const corners = new Map<number, number>(), at: number[] = [], from: number[] = [], out: number[] = [], had = new Set<number>(), many = best.length, place = (v: number): number => {
    const c = home[v] ?? 0, a = v * tilt, key = ((c * 27 + (Math.round((nor[a] ?? 0) * unit) + 1) * 9 + (Math.round((nor[a + 1] ?? 0) * unit) + 1) * 3 + Math.round((nor[a + 2] ?? 0) * unit) + 1)) * n + (like[v] ?? 0)
    let to = corners.get(key)
    if (to === undefined) {
      corners.set(key, to = from.length)
      at.push(best[c] ?? v)
      from.push(v)
    }
    return to
  }
  for (let i = 0; i < index.length; i += 3) {
    const u = index[i] ?? 0, v = index[i + 1] ?? 0, w = index[i + 2] ?? 0, a = home[u] ?? 0, b = home[v] ?? 0, c = home[w] ?? 0
    if (a === b || b === c || a === c) continue
    // twice the same triangle, looking the same way
    const turn = a < b && a < c ? (a * many + b) * many + c : b < c ? (b * many + c) * many + a : (c * many + a) * many + b
    if (had.has(turn)) continue
    had.add(turn)
    out.push(place(u), place(v), place(w))
  }
  const small = new THREE.BufferGeometry()
  for (const [name, a] of Object.entries(g.attributes)) {
    const size = a.itemSize, all = a.array, array = all.slice(0, from.length * size), source = name === 'position' ? at : from
    for (let i = 0, to = 0; i < source.length; i++) for (let k = 0, s = (source[i] ?? 0) * size; k < size; k++) array[to++] = all[s++] ?? 0
    small.setAttribute(name, new THREE.BufferAttribute(array, size, a.normalized))
  }
  return small.setIndex(out)
}
/** Cells from one end of the largest thing in town to the other. */
const SPAN = 1 << 14

/** A number for each corner: the same for corners that have the same values. */
function kinds(used: readonly number[], n: number, list: readonly { array: ArrayLike<number>; itemSize: number }[]): Int32Array {
  const out = new Int32Array(n), known = new Map<string, number>()
  let last = -1
  const same = (a: number, b: number): boolean => {
    for (const { array, itemSize: k } of list) for (let i = 0; i < k; i++) if (array[a * k + i] !== array[b * k + i]) return false
    return true
  }
  for (const v of used) {
    // neighbours nearly always look alike, and that is quicker to see than to look up
    if (last < 0 || !same(v, last)) {
      let key = ''
      for (const { array, itemSize: k } of list) for (let i = 0; i < k; i++) key += `${array[v * k + i]},`
      const had = known.get(key)
      if (had === undefined) known.set(key, out[v] = known.size)
      else out[v] = had
    } else out[v] = out[last] ?? 0
    last = v
  }
  return out
}
