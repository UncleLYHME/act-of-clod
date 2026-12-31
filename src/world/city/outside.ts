import { CircleGeometry, PlaneGeometry } from 'three'
import { LOOK, type Look } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import type { Point } from './blocks.ts'
import { corral } from './corral.ts'
import { fit } from './fittings.ts'
import { picnicTable, roseBed } from './gardenkit.ts'
import { streetTree, type Kind } from './groves.ts'

const sheet = new PlaneGeometry().rotateX(-Math.PI / 2)
const roots = new CircleGeometry(1, 11).rotateX(-Math.PI / 2)
const circle = new CircleGeometry(1, 40).rotateX(-Math.PI / 2)

/** World coordinates for freestanding fittings that share the same
 * action, breaking and reset rules as the ones in buildings. */
export const outside = { x: 0, z: 0, w: 0, d: 0, cos: 1, sin: 0 }

export function pad(s: Site, x: number, z: number, width: number, depth: number, color: number, y = .004, look: Look = LOOK.paving, yaw = 0) {
  s.scenery.put(sheet, color, look, x, y, z, { s: [width, 1, depth], ry: yaw })
}

export function disc(s: Site, x: number, z: number, rx: number, rz: number, color: number, y: number, look: Look = LOOK.matte) {
  s.scenery.put(circle, color, look, x, y, z, { s: [rx, 1, rz] })
}

type Bend = readonly [x: number, z: number]
export function path(s: Site, width: number, points: readonly Bend[], color = 0xe0c8a2, height = .007) {
  for (const [i, [x, z]] of points.entries()) {
    const last = points[i - 1]
    if (!last) continue
    const [u, v] = last
    pad(s, (x + u) / 2, (z + v) / 2, width, Math.hypot(x - u, z - v) + width * .54,
      color, height, LOOK.setts, Math.atan2(x - u, z - v))
  }
}

export function tree(s: Site, p: Point, kind: Kind, yaw = 0, size = 1) {
  const { x, z } = p
  const fir = kind === 'fir', cherry = kind === 'cherry'
  const colour = cherry ? [0xffcad3, 0xe97699] : fir ? [0x397c55, 0x538450] : [0x8da542, 0xb0c45d]
  const model = (draft: boolean) => (b: typeof s.scenery) => b.at(0, 0, 0, 0, () => streetTree(b, draft, kind), size)
  const at = [x, 0, z] as const
  s.goods.of('tree well-' + kind, b => {
    b.put(roots, fir ? 0x736444 : 0x797342, LOOK.grass, 0, .009, 0, { s: [.79, 1, .64] })
    for (let i = 0; i < 19; i++) {
      const a = i * 2.413, u = Math.sin(a) * (.65 + .19 * Math.cos(i)), v = Math.cos(a) * .58
      b.gem(.087, 0, u, .069, v, i % 2 ? 0x689544 : 0x8fa84a, LOOK.matte, { s: [.58, 1.66, .74], rz: -.72 * u })
      if (i % 3 === 1) b.gem(.047, 0, u, .179, v, cherry ? 0xffc2cf : i % 2 ? 0xffebae : 0xffce40, LOOK.matte)
    }
  }, at, yaw, b => b.put(roots, 0x737747, LOOK.grass, 0, .008, 0, { s: [.79, 1, .64] }), 'ground')
  const id = s.goods.of('street-' + kind + size, model(false), at, yaw, model(true), 'street')
  return s.add({
    name: ({ maple: 'Maple', cherry: 'Cherry tree', plane: 'Plane tree', fir: 'Douglas fir' })[kind],
    at, ry: yaw, nature: 'bolted', cover: 'street', value: 345, mass: 270 * size, grip: 390 * size,
    shapes: [
      { kind: 'post', r: (cherry ? .21 : .25) * size, h: 3.75 * size, at: [0, 1.875 * size, 0] },
      { kind: 'ball', r: (fir ? 1.22 : cherry ? 1.48 : 1.86) * size, at: [0, (cherry ? 3.89 : 4.43) * size, 0] },
    ],
    skin: { place: (p, q) => s.goods.place(id, p, q), show: on => s.goods.show(id, on) },
    debris: { bit: 'crumb', color: [0x684533, ...colour], n: 18 },
    onSmack: t => {
      const p = t.body.translation()
      s.particles.burst('paper', { x: p.x, y: p.y + 3 * size, z: p.z }, {
        speed: 1.7, size: .106, life: 1.63, n: 12, color: colour,
      })
    },
  })
}

export function roses(s: Site, x: number, z: number, ry: number, tint: number) {
  return fit(s, outside, x, z, ry, { name: 'Rose bed', finish: String(tint % 3), model: (b, d) => roseBed(b, d, tint),
    size: [3.8, .38, 1.26], mass: 345 })
}

export function bikes(s: Site, x: number, z: number, ry = 0) {
  return fit(s, outside, x, z, ry, { name: 'Cycle rack', model: corral, mass: 91, size: [2.78, 1.06, 1.69],
    shapes: [-1, 0, 1].map(e => ({ kind: 'box', half: [.234, .501, .804], at: [e * 1.12, -.025, 0] })) })
}

export function picnic(s: Site, x: number, z: number, ry = 0) {
  const bench = fit(s, outside, x, z, ry, { name: 'Picnic table', model: picnicTable, mass: 74, size: [2.3, .82, 2.04],
    shapes: [
      { kind: 'box', half: [1.15, .047, .38], at: [0, .363, 0] },
      { kind: 'box', half: [.241, .112, .16], at: [-.14, .53, 0] },
      ...[-1, 1].flatMap(e => [
        { kind: 'box' as const, half: [1.15, .042, .154] as const, at: [0, .028, e * .866] as const },
        { kind: 'box' as const, half: [.046, .38, .68] as const, at: [.8 * e, -.028, 0] as const },
      ]),
    ] })
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    const seat = s.fixtures.add(bench, 'seat', end * .39, .07, side * .866)
    seat.entryYaw = ry + (side < 0 ? Math.PI : 0)
    seat.yaw = ry + (side > 0 ? Math.PI : 0)
  }
  return bench
}
