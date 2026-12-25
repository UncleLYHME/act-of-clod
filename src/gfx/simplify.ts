import * as THREE from 'three'

/** Numbers for large whole numbers. A Map does the same, but makes something new for every one of them, and this is asked for millions. */
class Table {
  private keys = new Float64Array(0)
  private values = new Int32Array(0)
  private mask = 0
  /** Empty, with room for `most`. */
  clear(most: number): void {
    let size = 16
    while (size < most * 2) size *= 2
    if (this.keys.length < size) {
      this.keys = new Float64Array(size)
      this.values = new Int32Array(size)
    }
    this.mask = size - 1
    this.values.fill(-1, 0, size)
  }
  /** What `key` has, or else `value`, which is what it has from now on. */
  get(key: number, value: number): number {
    const { keys, values, mask } = this
    let i = Math.imul((key | 0) ^ Math.imul((key / 4294967296) | 0, 0x9e3779b1), 0x85ebca6b)
    for (i = (i ^ (i >>> 15)) & mask; values[i] !== -1; i = (i + 1) & mask) if (keys[i] === key) return values[i] as number
    keys[i] = key
    return values[i] = value
  }
}
const CELLS = new Table(), CORNERS = new Table(), HAD = new Table()

/**
 * The same shape with nothing smaller than `cell` metres left in it, for when `cell` is about the size of a pixel.
 * Corners that share a cell become one: the one furthest out, so that a window never sinks into the car it is on.
 * `apart` names an attribute whose values are never mixed, such as the bone a corner belongs to.
 */
export const simplify = (g: THREE.BufferGeometry, cell: number, apart?: string): THREE.BufferGeometry => simplifier(g, apart)(cell)

/** The same for more than one `cell`: most of the work is only done once. */
export function simplifier(g: THREE.BufferGeometry, apart?: string): (cell: number) => THREE.BufferGeometry {
  const index = g.index?.array, pos = g.getAttribute('position').array, normal = g.getAttribute('normal'), nor = normal.array, tilt = normal.itemSize, unit = 1.4 / (normal.normalized ? (nor instanceof Int8Array ? 127 : 32767) : 1)
  if (!index?.length) return () => g.clone()
  const n = normal.count, seen = new Uint8Array(n), used: number[] = []
  for (let i = 0; i < index.length; i++) {
    const v = index[i] as number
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
  /** Which way each corner faces, more or less. */
  const facing = new Uint8Array(n)
  for (const v of used) {
    const a = v * tilt
    facing[v] = (Math.round((nor[a] ?? 0) * unit) + 1) * 9 + (Math.round((nor[a + 1] ?? 0) * unit) + 1) * 3 + Math.round((nor[a + 2] ?? 0) * unit) + 1
  }

  return (cell) => {
    /** Cell of every corner, and the corner that stands for each cell. */
    const home = new Int32Array(n), best: number[] = [], furthest: number[] = []
    CELLS.clear(used.length)
    for (const v of used) {
      const who = parts[v] ?? 0, a = v * 3, at = who * 6
      let key = who, far = 0
      for (let k = 0; k < 3; k++) {
        const x = pos[a + k] ?? 0
        key = key * SPAN + Math.round(x / cell) + SPAN / 2
        far += (x - ((reach[at + k * 2] ?? 0) + (reach[at + k * 2 + 1] ?? 0)) / 2) ** 2
      }
      const c = CELLS.get(key, best.length)
      if (c === best.length) {
        best.push(v)
        furthest.push(far)
      } else if (far > (furthest[c] ?? 0)) {
        best[c] = v
        furthest[c] = far
      }
      home[v] = c
    }
    // what is left of the corners: one for every cell, way of facing and colour
    const at: number[] = [], from: number[] = [], out = new Uint32Array(index.length), many = best.length, placed = new Int32Array(n).fill(-1), place = (v: number): number => {
      const had = placed[v] as number
      if (had >= 0) return had
      const c = home[v] as number, to = CORNERS.get((c * 27 + (facing[v] as number)) * n + (like[v] as number), from.length)
      if (to === from.length) {
        at.push(best[c] ?? v)
        from.push(v)
      }
      return placed[v] = to
    }
    CORNERS.clear(used.length)
    HAD.clear(index.length / 3)
    let m = 0
    for (let i = 0; i < index.length; i += 3) {
      const u = index[i] as number, v = index[i + 1] as number, w = index[i + 2] as number, a = home[u] as number, b = home[v] as number, c = home[w] as number
      if (a === b || b === c || a === c) continue
      // twice the same triangle, looking the same way
      const turn = a < b && a < c ? (a * many + b) * many + c : b < c ? (b * many + c) * many + a : (c * many + a) * many + b
      if (HAD.get(turn, i) !== i) continue
      out[m++] = place(u)
      out[m++] = place(v)
      out[m++] = place(w)
    }
    const small = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(g.attributes)) {
      const size = a.itemSize, all = a.array, array = all.slice(0, from.length * size), source = name === 'position' ? at : from
      for (let i = 0, to = 0; i < source.length; i++) for (let k = 0, s = (source[i] as number) * size; k < size; k++) array[to++] = all[s++] as number
      small.setAttribute(name, new THREE.BufferAttribute(array, size, a.normalized))
    }
    return small.setIndex(new THREE.BufferAttribute(new (from.length > 65535 ? Uint32Array : Uint16Array)(out.subarray(0, m)), 1))
  }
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
