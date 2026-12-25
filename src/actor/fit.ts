import * as THREE from 'three'

const SIDES = 30, STEP = (Math.PI * 2) / SIDES
const COS = Float64Array.from({ length: SIDES }, (_, s) => Math.cos(s * STEP)), SIN = Float64Array.from({ length: SIDES }, (_, s) => Math.sin(s * STEP))

/** How far something sticks out in each of `SIDES` directions at one height. */
export type Girth = readonly number[]
export interface Touch {
  at: THREE.Vector3
  /** Heading of the surface there, for things that lie flat on it. */
  ry: number
}

/**
 * Measures what somebody has on, so that a bandage goes round the outside of it instead of underneath. Every measurement
 * is written down, because taking one means going over every corner of their clothes: the meshes must not change shape.
 */
export class Fit {
  private readonly meshes: readonly THREE.Mesh[]
  /** Corners of all triangles in a row, for as long as there is something left to measure. */
  private tris: Float64Array | null = null
  private readonly girths = new Map<string, Girth | null>()
  private readonly touches = new Map<string, Touch | null>()

  constructor(meshes: readonly THREE.Mesh[]) {
    this.meshes = meshes
  }

  /** Clothes off the hanger. Anything that measures does this by itself. */
  unfold(): Float64Array {
    if (this.tris) return this.tris
    const all = this.meshes.map((m) => ({ p: m.geometry.getAttribute('position'), index: m.geometry.index, at: m.position }))
    const out = new Float64Array(all.reduce((n, { p, index }) => n + (index?.count ?? p.count) * 3, 0))
    let k = 0
    for (const { p, index, at } of all) for (let i = 0, n = index?.count ?? p.count; i < n; i++) {
      const v = index ? index.getX(i) : i
      out[k++] = p.getX(v) + at.x
      out[k++] = p.getY(v) + at.y
      out[k++] = p.getZ(v) + at.z
    }
    return this.tris = out
  }
  /** Back on the hanger: what has been measured is known, and the corners are half a megabyte. */
  fold(): void {
    this.tris = null
  }

  /** Tape measure at height `y`. Things further out than `reach`, such as horns and handles, are left to stick through. */
  girth(y: number, reach: number): Girth | null {
    const key = `${y} ${reach}`
    let g = this.girths.get(key)
    if (g === undefined) this.girths.set(key, g = this.tape(y, reach))
    return g
  }
  private tape(y: number, reach: number): Girth | null {
    const out = new Array<number>(SIDES).fill(-Infinity), t = this.unfold()
    let any = false
    for (let i = 0; i < t.length; i += 9) for (let e = 0; e < 3; e++) {
      const a = i + e * 3, b = i + ((e + 1) % 3) * 3, ya = t[a + 1] ?? 0, yb = t[b + 1] ?? 0
      if (ya < y === yb < y) continue
      const k = (y - ya) / (yb - ya), x = (t[a] ?? 0) + ((t[b] ?? 0) - (t[a] ?? 0)) * k, z = (t[a + 2] ?? 0) + ((t[b + 2] ?? 0) - (t[a + 2] ?? 0)) * k
      if (Math.hypot(x, z) > reach) continue
      any = true
      for (let s = 0; s < SIDES; s++) out[s] = Math.max(out[s] ?? 0, x * (COS[s] ?? 0) + z * (SIN[s] ?? 0))
    }
    return any ? out : null
  }

  /** First thing in the way of a line, which goes straight along one of the axes. */
  touch(from: THREE.Vector3, dir: THREE.Vector3): Touch | null {
    const key = [...from, ...dir].join(' ')
    let t = this.touches.get(key)
    if (t === undefined) this.touches.set(key, t = this.poke(from, dir))
    return t
  }
  private poke(from: THREE.Vector3, dir: THREE.Vector3): Touch | null {
    const ray = new THREE.Ray(from, dir), t = this.unfold(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), P = new THREE.Vector3()
    let best: THREE.Vector3 | null = null, near = Infinity
    const n = new THREE.Vector3(), o = from.toArray(), [j = 0, k = 0] = [0, 1, 2].filter((k) => dir.getComponent(k) === 0), u = o[j] ?? 0, v = o[k] ?? 0
    for (let i = 0; i < t.length; i += 9) {
      // nearly all of it is off to one side
      const a = t[i + j] ?? 0, b = t[i + 3 + j] ?? 0, c = t[i + 6 + j] ?? 0
      if ((a < u && b < u && c < u) || (a > u && b > u && c > u)) continue
      const d = t[i + k] ?? 0, e = t[i + 3 + k] ?? 0, f = t[i + 6 + k] ?? 0
      if ((d < v && e < v && f < v) || (d > v && e > v && f > v)) continue
      A.fromArray(t, i)
      B.fromArray(t, i + 3)
      C.fromArray(t, i + 6)
      if (!ray.intersectTriangle(A, B, C, false, P)) continue
      const far = P.distanceTo(from)
      if (far >= near) continue
      near = far
      best = P.clone()
      n.crossVectors(B.sub(A), C.sub(A))
      if (n.dot(dir) > 0) n.negate()
    }
    return best && { at: best, ry: Math.atan2(n.x, n.z) }
  }
}

/** Point on a girth in the direction of heading `ry` (0 is the front). */
export function edge(g: Girth, ry: number, pad: number): [number, number] {
  const x = Math.sin(ry), z = Math.cos(ry)
  let r = Infinity
  g.forEach((h, s) => {
    const c = x * Math.cos(s * STEP) + z * Math.sin(s * STEP)
    if (c > 0.05) r = Math.min(r, h / c)
  })
  return [x * (r + pad), z * (r + pad)]
}

/** Where one turn of gauze has to be measured: its lower edge, its middle and its upper edge. */
export const levels = (y: number, height: number): [number, number, number] => [y - height / 2, y, y + height / 2]

/** One turn of gauze pulled tight. `slope` tips it sideways. Null where there is nothing to go round. */
export function turn(fit: Fit, y: number, height: number, reach: number, pad: number, slope = 0): THREE.BufferGeometry | null {
  const [low, middle, high] = levels(y, height), loops: [number, Girth | null, number][] = [low, low, middle, high, high].map((at, i) => [at, fit.girth(at, reach), i === 0 || i === 4 ? -0.012 : i === 2 ? pad * 1.4 : pad])
  const position: number[] = [], index: number[] = []
  for (const [at, g, out] of loops) {
    if (!g) return null
    for (let s = 0; s < SIDES; s++) {
      const a = s * STEP, b = a + STEP, h = (g[s] ?? 0) + out, k = (g[(s + 1) % SIDES] ?? 0) + out
      const x = (h * Math.sin(b) - k * Math.sin(a)) / Math.sin(STEP), z = (k * Math.cos(a) - h * Math.cos(b)) / Math.sin(STEP)
      position.push(x, at + x * slope, z)
    }
  }
  for (let l = 0; l < loops.length - 1; l++) for (let s = 0; s < SIDES; s++) {
    const a = l * SIDES + s, b = l * SIDES + ((s + 1) % SIDES)
    index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}
