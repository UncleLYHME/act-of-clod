import * as THREE from 'three'
import type { Hair, Hat } from './body.ts'

const { sin, cos, PI } = Math
const ease = THREE.MathUtils.smoothstep

/** Hats cover the crown. Leave room for the ends of long hair and bunches. */
export function underHat(cut: Hair, hat: Hat): Hair {
  if (hat === 'balaclava') return 'bald'
  if (hat === 'none' || hat === 'glasses' || hat === 'headphones') return cut
  return cut === 'bald' || cut === 'ring' || cut === 'long' || cut === 'pigtails' ? cut : 'short'
}

/** Grow a cap outwards from the same ellipsoid as the face. Its bottom
 * edge follows the temples, clears the eyebrows and tucks into the skin. */
export function haircut(cut: 'short' | 'fringe' | 'ring'): THREE.BufferGeometry {
  const sides = 16, rows = 7
  const g = new THREE.SphereGeometry(1, sides, rows, 0, 2 * PI, cut === 'ring' ? 0.2 : 0, 2.9)
  const p = g.getAttribute('position')
  for (let j = 0; j <= sides; j++) {
    const a = 2 * PI * (j % sides) / sides, x = -cos(a), z = sin(a)
    const front = ease(z, 0.03, 0.83), back = ease(-z, 0.02, 1)
    let edge = 1.44 - front * (0.64 + 0.059 * sin(3 * a + 1.5)) + back * 0.69
    if (cut === 'fringe') edge += front * (0.13 + 0.036 * sin(7 * a))
    if (cut === 'ring') edge = 1.47 + back * 0.58
    for (let i = 0; i <= rows; i++) {
      const k = Math.min(1, i / (rows - 1))
      let angle = edge * k
      let extra = 0.022 + k * 0.006
      if (cut === 'fringe') extra += 0.035 * k * k
      if (cut === 'ring') {
        angle = (1.07 + Math.max(0, z) * 0.4 - back * 0.14) * (1 - k) + edge * k
        extra = -0.019 + 0.054 * Math.sin(k * PI) * (1 - ease(z, 0.2, 0.56))
      }
      if (i === rows) extra = -0.022
      const radius = (0.2185 + extra) * sin(angle)
      p.setXYZ(i * (sides + 1) + j, radius * x, 0.56 + (0.244 + extra) * cos(angle), radius * z)
    }
  }
  g.computeVertexNormals()
  // Join the seam at the left ear and all the points at the crown.
  const normals = g.getAttribute('normal'), normal = new THREE.Vector3()
  for (let i = 0; i <= rows; i++) {
    const first = i * (sides + 1), stride = !i && cut !== 'ring' ? 1 : sides
    normal.setScalar(0)
    for (let j = first; j <= first + sides; j += stride) normal.add(new THREE.Vector3().fromBufferAttribute(normals, j))
    normal.normalize()
    for (let j = first; j <= first + sides; j += stride) normals.setXYZ(j, normal.x, normal.y, normal.z)
  }
  return g
}

/** Round curls from one continuous surface. The wide silhouette rolls
 * under at the ears and follows a higher hairline above the brow. */
export function curls(): THREE.BufferGeometry {
  const profile = [[0.26, 0.99], [0.52, 0.945], [0.74, 0.86], [0.89, 0.73], [0.98, 0.56],
    [1, 0.39], [0.98, 0.225], [0.91, 0.085], [0.81, 0.005], [0.68, -0.022], [0.38, 0]] as const
  const points = [0, 0.978, -0.034], triangles: number[] = [], n = 36
  for (const [i, [radius, level]] of profile.entries()) for (let j = 0; j < n; j++) {
    const a = 2 * PI * (j + (i % 2) * 0.35) / n
    const front = ease(cos(a), -0.12, 0.93), edge = 0.466 + 0.251 * front
    const wave = 0.011 * sin(8 * a + 0.92 * i) + 0.007 * cos(12 * a - i * 1.86)
    const r = (0.35 - 0.047 * front) * radius + wave
    const y = edge + (0.978 - edge) * level + wave * (2 * level - 1)
    points.push(r * sin(a), y, r * cos(a) - 0.034)
    const p = 1 + i * n + j, next = j === n - 1 ? p + 1 - n : p + 1
    if (i) triangles.push(p - n, p, next, p - n, next, next - n)
    else triangles.push(0, p, next)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  g.setIndex(triangles)
  g.computeVertexNormals()
  return g
}
