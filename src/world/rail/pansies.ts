import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

// The petals overlap at the throat, then curl outwards as they open.
// Alternate high and low lips so the overlap casts a small shadow.
function corolla() {
  const xyz: number[] = [], tri: number[] = []
  for (let petal = 0; petal < 5; ++petal) {
    const a = TAU * petal / 5, lift = [.17, .04, -.06, .02, .098][petal]!
    const point = (x: number, y: number, z: number) => {
      xyz.push(x * Math.cos(a) + z * Math.sin(a), y + z * lift, z * Math.cos(a) - x * Math.sin(a))
    }
    const o = xyz.length / 3
    point(0, .099, .543)
    point(0, -.185, .449)
    for (let j = 0; j < 9; j++) {
      const t = TAU * j / 9, c = Math.cos(t), s = Math.sin(t)
      point(.506 * s * (1 + c * .21), .143 + .138 * c + .09 * s * s, .531 + .498 * c)
      const p = o + 2 + j, q = o + 2 + (j + 1) % 9
      tri.push(o, p, q, o + 1, q, p)
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)).setIndex(tri)
  g.computeVertexNormals()
  return g
}

const open = corolla()
const heart = new THREE.SphereGeometry(.248, 7, 4)
const cushion = new THREE.SphereGeometry(1, 6, 4)
const bud = new THREE.OctahedronGeometry(1)

export function pansy(b: Batch, detail: number, p: THREE.Vector3, w: number, yaw: number, tint: number) {
  const { x, y, z } = p, rx = .387 * Math.sin(yaw * 13.81)
  if (!detail) {
    b.gem(.172, 0, x, y, z, tint, LOOK.matte, { s: [1, .672, 1] })
    return
  }
  // The soil is 11 cm below the planting origin.
  const h = (y + .119) * .5
  b.put(detail === 1 ? bud : cushion, 0x486a24, LOOK.matte, x, y - h, z, { s: [w * 1.38, h, w * 1.43], ry: yaw })
  if (detail === 1) {
    b.put(bud, tint, LOOK.matte, x, y, z, { s: [w, w * .632, w], ry: yaw, rx })
    return
  }
  b.put(open, tint, LOOK.matte, x, y, z, { s: w, ry: yaw, rx })
  b.put(heart, 0xffb627, LOOK.matte, x, y + .124 * w, z, { s: w, rx })
}
