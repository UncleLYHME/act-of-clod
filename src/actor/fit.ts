import * as THREE from 'three'

const SIDES = 30, STEP = (Math.PI * 2) / SIDES

/** How far something sticks out in each of `SIDES` directions at one height. */
export type Girth = readonly number[]
export interface Touch {
  at: THREE.Vector3
  /** Heading of the surface there, for things that lie flat on it. */
  ry: number
}

/** Measures what somebody has on, so that a bandage goes round the outside of it instead of underneath. */
export class Fit {
  private readonly tris: number[] = []

  constructor(meshes: readonly THREE.Mesh[]) {
    for (const m of meshes) {
      const p = m.geometry.getAttribute('position'), index = m.geometry.index
      for (let i = 0, n = index?.count ?? p.count; i < n; i++) {
        const v = index ? index.getX(i) : i
        this.tris.push(p.getX(v) + m.position.x, p.getY(v) + m.position.y, p.getZ(v) + m.position.z)
      }
    }
  }

  /** Tape measure at height `y`. Things further out than `reach`, such as horns and handles, are left to stick through. */
  girth(y: number, reach: number): Girth | null {
    const out = new Array<number>(SIDES).fill(-Infinity), t = this.tris
    let any = false
    for (let i = 0; i < t.length; i += 9) for (let e = 0; e < 3; e++) {
      const a = i + e * 3, b = i + ((e + 1) % 3) * 3, ya = t[a + 1] ?? 0, yb = t[b + 1] ?? 0
      if (ya < y === yb < y) continue
      const k = (y - ya) / (yb - ya), x = (t[a] ?? 0) + ((t[b] ?? 0) - (t[a] ?? 0)) * k, z = (t[a + 2] ?? 0) + ((t[b + 2] ?? 0) - (t[a + 2] ?? 0)) * k
      if (Math.hypot(x, z) > reach) continue
      any = true
      for (let s = 0; s < SIDES; s++) out[s] = Math.max(out[s] ?? 0, x * Math.cos(s * STEP) + z * Math.sin(s * STEP))
    }
    return any ? out : null
  }

  /** First thing in the way of a line. */
  touch(from: THREE.Vector3, dir: THREE.Vector3): Touch | null {
    const ray = new THREE.Ray(from, dir), t = this.tris, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), P = new THREE.Vector3()
    let best: THREE.Vector3 | null = null, near = Infinity
    const n = new THREE.Vector3()
    for (let i = 0; i < t.length; i += 9) {
      A.fromArray(t, i)
      B.fromArray(t, i + 3)
      C.fromArray(t, i + 6)
      if (!ray.intersectTriangle(A, B, C, false, P)) continue
      const d = P.distanceTo(from)
      if (d >= near) continue
      near = d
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

/** One turn of gauze pulled tight. `slope` tips it sideways. Null where there is nothing to go round. */
export function turn(fit: Fit, y: number, height: number, reach: number, pad: number, slope = 0): THREE.BufferGeometry | null {
  const loops: [number, Girth | null, number][] = [-1, -1, 0, 1, 1].map((e, i) => {
    const at = y + (e * height) / 2
    return [at, fit.girth(at, reach), i === 0 || i === 4 ? -0.012 : e ? pad : pad * 1.4]
  })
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
