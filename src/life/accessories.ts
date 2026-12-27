import * as THREE from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'

const INK = 0x222233, BRASS = 0xedbb68

/** Umbrella and balloon are drawn relative to the fist. The shaft tilts
 * towards the shoulder, keeping the rim of the canopy clear of a hat. */
export function umbrella(b: Batch): void {
  b.pipe([[-0.014, -0.06, 0.095], [-0.014, -0.11, 0.072], [-0.014, -0.11, 0.019], [-0.01, -0.077, 0.008], [0.011, 0.089, -0.01]], 0.019, 0x975332, LOOK.wood, 9)
  b.pipe([[0, 0, 0], [0.075, 0.625, -0.07], [0.15, 1.25, -0.14]], 0.012, INK, LOOK.metal, 3)
  b.cyl(0.017, 0.027, 0.092, 0.15, 1.255, -0.14, INK, LOOK.metal, 7)
  b.cyl(0.039, 0.032, 0.08, 0.124, 1.038, -0.117, BRASS, LOOK.metal, 8)
  for (let j = 0; j < 8; j++) {
    const a = j * Math.PI / 4, x = Math.sin(a), z = Math.cos(a)
    b.pipe([[0.124, 1.048, -0.117], [0.15 + x * 0.325, 1.131, -0.14 + z * 0.325],
      [0.15 + x * 0.625, 0.96, -0.14 + z * 0.625]], 0.006, INK, LOOK.metal, 4)
    b.gem(0.018, 0, 0.15 + x * 0.641, 0.953, -0.14 + z * 0.641, BRASS, LOOK.metal)
  }
}

/** The two sides meet at a scalloped hem. Extra height midway between
 * two ribs gives each of the eight panels a little tension. */
export function canopy(b: Batch): void {
  const profile = [[0, 1.204], [.31, 1.153], [.54, 1.045], [.641, .953], [.641, .961], [.54, 1.057], [.31, 1.169], [0, 1.22]]
  const fabric = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 32)
  const p = fabric.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const mid = Math.sin((Math.floor(i / profile.length) % 4) * Math.PI / 4)
    const k = Math.hypot(p.getX(i), p.getZ(i)) / .641
    const tuck = mid * k ** 6
    p.setXYZ(i, p.getX(i) * (1 - .09 * tuck), p.getY(i) + .046 * tuck + .016 * mid * k, p.getZ(i) * (1 - .09 * tuck))
  }
  fabric.computeVertexNormals()
  b.put(fabric, 0xffffff, LOOK.paint, 0.15, 0, -0.14)
}

export function balloon(b: Batch): void {
  b.pipe([[0, 0, 0], [-.069, .52, .03], [-.136, 1.05, 0]], .005, 0xe8d9b7, LOOK.matte, 5)
  b.cyl(.013, .039, .06, -.136, 1.068, 0, 0xb32447, LOOK.gloss, 6)
  b.put(new THREE.SphereGeometry(1, 12, 10), 0xf44761, LOOK.gloss, -.136, 1.344, 0, { s: [.23, .281, .23] })
}

/** Cases and bags are carried low, their handles centred on the palm. */
export function luggage(b: Batch, shopping: boolean): void {
  const x = -.272, y = -.29
  if (shopping) {
    for (const s of [-1, 1]) {
      const z = .115 * s, c = s > 0 ? 0x5fb0c0 : 0xe88fb0
      b.box(.112, .247, .201, x, y - .259, z, c, LOOK.matte, .008)
      b.box(.114, .035, .202, x, y - .152, z, 0xf4e5c3, LOOK.matte, 0)
      b.pipe([[x, y - .144, z * 1.51], [x, y, 0], [x, y - .144, z * .62]], .009, 0x5f4941, LOOK.matte, 6)
    }
  } else {
    b.box(.113, .273, .41, x, y - .225, 0, 0x623534, LOOK.paint, .024)
    b.box(.014, .274, .411, x, y - .225, 0, INK, LOOK.matte, .006)
    b.pipe([[x, y - .103, -.076], [x, y, -.063], [x, y, .063], [x, y - .103, .076]], .016, 0x432838, LOOK.matte, 6)
    for (const s of [-1, 1]) b.box(.049, .023, .051, x, y - .087, s * .138, BRASS, LOOK.metal, .004)
  }
}
