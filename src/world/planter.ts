import * as THREE from 'three'
import { makeRng, TAU } from '../core/math.ts'
import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Site } from './context.ts'

const BLOOMS = [
  [0xff3349, 0xe9382a, 0xffeee5],
  [0x963faf, 0xde498b, 0xffccb6],
  [0xf88644, 0xffcd42, 0xfff7d9],
]
const bud = new THREE.IcosahedronGeometry(1)
const petal = bud.clone()
const form = petal.getAttribute('position')
for (let i = 0; i < form.count; i++) {
  const x = form.getX(i)
  form.setY(i, form.getY(i) + .61 * x * x)
  form.setZ(i, form.getZ(i) * (.89 + x * .36))
}
petal.computeVertexNormals()

function barrel(b: Batch, colors: number[]): void {
  // Weathered staves on a half cask, with a dark groove between boards.
  b.spin([[0, -.27], [.352, -.27], [.414, .231], [.397, .236], [0, .236]], 0, 0, 0, 0x593b29, LOOK.wood, 18)
  for (let j = 0; j < 18; j++) b.at(0, 0, 0, TAU * j / 18, () => {
    const grain = [0x9d552e, 0xbb7241, 0xae6333, 0xae6e3b, 0x9f592b]
    b.box(.132, .517, .042, 0, 0, .389, grain[j % grain.length]!, LOOK.wood, 0, { rx: .122 })
  })
  for (const y of [-.193, .146]) {
    const radius = .428 + y * .122
    b.cyl(radius + .003, radius - .003, .052, 0, y, 0, 0x465152, LOOK.metal, 18)
    for (let i = 0; i < 6; i++) b.at(0, y, 0, TAU * i / 6, () => {
      b.put(bud, 0x9da58f, LOOK.metal, 0, 0, radius, { s: .017 })
    })
  }
  b.put(bud, 0x37652e, LOOK.matte, 0, .41, 0, { s: [.433, .307, .433] })
  const r = makeRng(colors[0]!)
  for (let i = 0; i < 18; i++) {
    const d = Math.sqrt(i / 18), a = i * 2.4
    b.at(0, 0, 0, a, () => {
      const z = .493 * d, y = .76 - .293 * d * d + r.range(-.037, .058)
      b.cyl(.008, .012, .32, 0, y - .131, z - .086 * d, 0x3e722d, LOOK.matte, 4, { rx: .58 * d })
      for (const e of [-1, 1]) {
        const green = r.pick([0x3e722d, 0x528d33, 0x628d33, 0x89a540])
        b.put(bud, green, LOOK.matte, e * .078, y - .141, z - .08,
          { s: [.092, .047, .16], rx: .83 * d - .32, ry: .6 * e, rz: .39 * e })
      }
      // Five cupped petals around a pale eye. Outer clusters tip over the rim.
      const tint = r.pick([colors[0]!, colors[1]!, colors[i % 3]!])
      const incline = d * 1.58
      for (let k = 0; k < 5; k++) {
        const angle = TAU * k / 5, u = .049 * Math.sin(angle)
        b.put(petal, tint, LOOK.matte, .049 * Math.cos(angle), y + u * Math.sin(incline), z - u * Math.cos(incline),
          { s: [.076, .035, .068], rx: incline, ry: angle })
      }
      b.put(bud, 0xffde60, LOOK.paint, 0, y + .023 * Math.cos(incline), z + .023 * Math.sin(incline), { s: .029 })
    })
  }
}

export function planter(s: Site, x: number, z: number, kind: number): void {
  const color = BLOOMS[kind]!
  s.add({
    name: 'Prize geraniums', cover: 'street', value: 140, nature: 'bolted',
    at: [x, .27, z], ry: z * 3, mass: 32, grip: 84, friction: .86,
    shapes: [{ kind: 'post', r: .417, h: .532 }, { kind: 'ball', r: .357, at: [0, .411, 0] }],
    object: prototype('tub-' + kind, b => barrel(b, color)),
    debris: { bit: 'leaf', color, n: 26 },
    onSmack: (t, { v }) => {
      if (t.state !== 'home') return
      const at = new THREE.Vector3(x, 1, z)
      s.sound.play('paper', { at, k: .51 })
      s.particles.burst('leaf', at, { color, n: 18, size: .081, life: 2.25, spread: .21,
        speed: 1.76, push: v.clone().multiplyScalar(.139).setY(1.01) })
    },
  })
}
