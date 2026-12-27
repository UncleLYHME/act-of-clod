import * as THREE from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'

/** A receding hairline, cut close around the ears. The edge folds back
 * into the skull so there are no gaps when seen from above. */
export function combOver(b: Batch, colour: number): void {
  const count = 52, position: number[] = [], index: number[] = []
  const rows = [0, .06, .21, .52, .8, .95, 1]
  for (const [i, t] of rows.entries()) for (let j = 0; j <= count; j++) {
    const u = 2 * j / count - 1, a = u * (1.72 + .19 * t), ear = Math.abs(u) ** 3
    const lo = -.145 + .083 * ear + .008 * Math.cos(a * 6)
    const hi = .086 + .087 * ear + .011 * Math.sin(a * 5) + .006 * Math.cos(a * 11)
    const y = lo + (hi - lo) * t
    const lift = j === 0 || j === count || !t || t === 1 ? -.015 :
      .013 + .012 * Math.sin(t * Math.PI) + .004 * Math.sin(31 * a + 2 * t)
    const r = Math.sqrt(1 - ((y - .03) / .247) ** 2)
    const turn = a + .037 * Math.sin(t * Math.PI)
    position.push(Math.sin(turn) * (.226 * r + lift), y, -Math.cos(turn) * (.23 * r + lift))
    if (!i || !j) continue
    const v = i * (count + 1) + j
    index.push(v, v - count - 2, v - 1, v, v - count - 1, v - count - 2)
  }
  const g = new THREE.BufferGeometry().setIndex(index)
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.computeVertexNormals()
  b.put(g, colour, LOOK.matte)
  // Five unequal locks, combed from the temple in an arc over the brow.
  for (let i = 0; i < 5; i++) {
    const path: [number, number, number][] = []
    for (let j = 0; j <= 10; j++) {
      const t = j / 10, a = -1.32 + t * (2.31 - .071 * i)
      const z = .118 - i * .036 - .059 * t + .038 * Math.sin(t * Math.PI)
      const r = Math.sqrt(1 - (z / .23) ** 2) + .112 * Math.sin(t * Math.PI) - .05
      path.push([.226 * r * Math.sin(a), .03 + .247 * r * Math.cos(a), z])
    }
    b.pipe(path, .024 - i * .0012, i === 1 ? new THREE.Color(colour).multiplyScalar(1.22) : colour, LOOK.matte, 15)
  }
}

/** Hair for sale. Returns false for styles it does not know. */
export function hair(b: Batch, id: string, color: number): boolean {
  const sides = (c: number): void => { for (const s of [-1, 1]) b.ball(0.09, s * 0.17, 0.09, -0.06, c, LOOK.matte, { s: [0.75, 1.3, 1.6] }) }
  switch (id) {
    case 'bald':
      b.ball(0.05, 0.07, 0.235, 0.1, 0xfff0dc, LOOK.gloss, { s: [1.3, 0.35, 0.8] })
      return true
    case 'toupee':
      b.ball(0.2, 0.05, 0.2, -0.01, 0x8a3f1a, LOOK.gloss, { s: [1.15, 0.5, 1.05], rz: -0.3 })
      for (let i = 0; i < 7; i++) b.ball(0.05, -0.13 + i * 0.05, 0.2 - i * 0.012, 0.17, 0x7a3515, LOOK.gloss, { s: [0.8, 1.2, 0.8] })
      return true
    case 'mohawk':
      for (let i = 0; i < 9; i++) {
        const a = -0.85 + i * 0.3
        b.put(new THREE.ConeGeometry(0.05, 0.27, 6), i % 2 ? 0xff4fa0 : 0xe0307f, LOOK.gloss, 0, 0.03 + Math.cos(a) * 0.33, -Math.sin(a) * 0.32, { rx: -a, s: [0.7, 1, 1.4] })
      }
      return true
    case 'mullet':
      b.ball(0.245, 0, 0.08, -0.045, 0xc9963a, LOOK.matte, { s: [1.02, 0.98, 1] })
      for (let i = 0; i < 6; i++) b.ball(0.055, -0.14 + i * 0.056, 0.2, 0.15, 0xd9a84a, LOOK.matte, { s: [0.8, 1.1, 0.8] })
      for (let i = 0; i < 7; i++) b.pipe([[-0.17 + i * 0.057, 0, -0.2], [-0.19 + i * 0.063, -0.18, -0.27], [-0.2 + i * 0.067, -0.36, -0.25 - (i % 2) * 0.03]], 0.038, i % 2 ? 0xc9963a : 0xb8842f, LOOK.matte, 6)
      return true
    case 'quiff':
      sides(0x1f1a22)
      b.ball(0.215, 0, 0.1, -0.08, 0x1f1a22, LOOK.gloss, { s: [1.05, 0.95, 1] })
      for (let i = 0; i < 5; i++) b.ball(0.11 - i * 0.008, 0, 0.24 + i * 0.045, 0.1 + i * 0.035 - i * i * 0.006, 0x2a2430, LOOK.gloss, { s: [1.7 - i * 0.12, 0.8, 1] })
      return true
    case 'afro':
      b.ball(0.36, 0, 0.2, -0.09, 0x2a1c18, LOOK.matte, { s: [1.05, 0.95, 0.95] })
      for (let i = 0; i < 34; i++) {
        const y = 1 - (i / 34) * 1.35, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4
        b.ball(0.075, Math.cos(a) * r * 0.34, 0.2 + y * 0.31, -0.09 + Math.sin(a) * r * 0.31 - 0.02, i % 3 ? 0x2a1c18 : 0x35241e, LOOK.matte)
      }
      return true
    case 'beehive':
      b.spin([[0.23, 0], [0.265, 0.08], [0.25, 0.2], [0.265, 0.25], [0.22, 0.38], [0.225, 0.42], [0.15, 0.54], [0, 0.6]], 0, 0.07, -0.05, 0xd97a3a, LOOK.matte, 22)
      for (const [x, y, z] of [[0.24, 0.4, 0.12], [-0.27, 0.5, 0], [0.12, 0.7, 0.1]] as const) b.ball(0.03, x, y, z, 0xf2c23a, LOOK.gloss, { s: [1, 1, 1.5] }).ball(0.022, x, y, z + 0.03, 0x2b2c38, LOOK.gloss).ball(0.028, x, y + 0.03, z, 0xe8f2f5, LOOK.gloss, { s: [1.5, 0.3, 0.7] })
      return true
    case 'rainbow':
      for (const s of [-1, 1]) for (let i = 0; i < 12; i++) b.ball(0.085, s * (0.24 + ((i * 7) % 5) * 0.022), -0.04 + ((i * 5) % 12) * 0.026, -0.17 + (i / 12) * 0.27, [0xe8505f, 0xf2a03a, 0xf2d23a, 0x5fb85a, 0x4f8fe0, 0x9f6fd0][i % 6] ?? 0, LOOK.matte)
      return true
    case 'rinse':
      b.ball(0.245, 0, 0.085, -0.045, 0x9fb4e6, LOOK.matte, { s: [1.02, 1, 1] })
      for (let i = 0; i < 26; i++) {
        const y = 1 - (i / 26) * 1.15, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, z = Math.cos(a) * r
        // curls everywhere but the face
        if (z > 0.35 && y < 0.55) continue
        b.ball(0.062, Math.sin(a) * r * 0.25, 0.1 + y * 0.225, -0.045 + z * 0.24, i % 2 ? 0x9fb4e6 : 0xb6c6f0, LOOK.matte)
      }
      return true
    case 'mop':
      b.cyl(0.05, 0.07, 0.07, 0, 0.32, -0.01, 0x8a5a30, LOOK.wood, 12).cyl(0.018, 0.018, 0.22, 0.02, 0.45, -0.01, 0xc79a62, LOOK.wood, 8, { rz: -0.12 })
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), low = z > 0.45 ? 0.15 : -0.06 - (i % 3) * 0.05
        b.pipe([[x * 0.05, 0.31, z * 0.05], [x * 0.2, 0.25, z * 0.2], [x * 0.262, 0.14, z * 0.262], [x * 0.285, low, z * 0.285]], 0.036, i % 2 ? 0xe6e2d6 : 0xcfcabb, LOOK.matte, 7)
      }
      return true
    case 'brush':
      b.box(0.36, 0.07, 0.27, 0, 0.265, -0.02, 0xc79a62, LOOK.wood, 0.03)
      for (let x = 0; x < 7; x++) for (let z = 0; z < 5; z++) b.cyl(0.027, 0.02, 0.12, (x - 3) * 0.049, 0.35, -0.02 + (z - 2) * 0.05, (x + z) % 2 ? 0x3f8fd0 : 0x5fa8e0, LOOK.matte, 6)
      return true
    default:
      b.ball(0.1, 0, 0.2, -0.05, color, LOOK.matte)
      return false
  }
}
