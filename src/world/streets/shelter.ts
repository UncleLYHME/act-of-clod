import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Shape, Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'

const CHARCOAL = 0x33333b, STONE = 0x998374, TRIM = 0xffe6af

export interface Shed {
  x: number
  z: number
  yaw: number
  span: number
  depth: number
  paint: number
  roof: number
  name: string
  board: string
}

/** An open timber loading bay. Leave both ends clear so porters can
 * carry goods from the street to the yard without using the road. */
export function shelter(s: Site, spec: Shed): Thing {
  const { x, z, yaw, span, depth, paint, roof, name, board } = spec
  const g = new THREE.Group(), b = new Batch(), shapes: Shape[] = []
  const u = span / 2, v = depth / 2, angle = .44, over = v + .671
  const ridge = 3.42 + Math.tan(angle) * v, length = over / Math.cos(angle)
  for (const e of [-1, 1]) {
    for (const side of [-1, 1]) {
      b.box(.242, 3.51, .242, e * u, 1.755, side * v, paint, LOOK.wood, .015)
        .box(.41, .51, .405, e * u, .255, side * v, STONE, LOOK.paving, .018)
        .box(.327, .128, .331, e * u, .541, side * v, CHARCOAL, LOOK.metal, .013)
        .box(1.329, .154, .175, e * (u - .471), 2.799, side * v, paint, LOOK.wood, 0, { rz: -.718 * e })
        .box(.143, .164, 1.316, e * u, 2.784, side * (v - .483), paint, LOOK.wood, 0, { rx: .736 * side })
      shapes.push({ kind: 'box', half: [.158, 1.671, .158], at: [e * u, 1.671, side * v] })
    }
    const slope = { rx: e * angle }, h = ridge - Math.sin(angle) * length / 2
    b.box(span + .817, .174, length, 0, h, e * over / 2, roof, LOOK.paint, 0, slope)
      .box(span + .789, .297, .162, 0, 2 * h - ridge, e * over, TRIM, LOOK.paint, .01)
      .box(span + .52, .24, .261, 0, 3.18, e * v, paint, LOOK.wood, 0)
      .box(.224, .179, depth + 1.26, e * u, 3.271, 0, paint, LOOK.wood, 0)
      .box(.167, ridge - 3.286, .137, e * u, (ridge + 3.286) / 2, 0, TRIM, LOOK.wood, 0)
    shapes.push({ kind: 'box', half: [u + .39, .115, length / 2], at: [0, h, e * over / 2], rx: e * angle },
      { kind: 'box', half: [u + .23, .127, .13], at: [0, 3.18, e * v] })
    for (let k = -8; k <= 8; ++k)
      b.box(.049, .058, length, k * (span + .76) / 16, h + .087, e * (over / 2 + .038), roof, LOOK.metal, 0, slope)
    for (const side of [-1, 1]) {
      b.box(.133, .197, length, side * (u + .396), h, e * over / 2, TRIM, LOOK.wood, 0, slope)
        .box(.187, .203, length, side * u, h - .133, e * over / 2, paint, LOOK.wood, 0, slope)
    }
    const l = e * u * .62
    b.cyl(.031, .031, ridge - 3.084, l, (ridge + 3.084) / 2, 0, CHARCOAL, LOOK.rubber, 8)
      .cyl(.159, .345, .173, l, 3.077, 0, paint, LOOK.gloss, 16)
      .ball(.151, l, 2.964, 0, 0xffd269, LOOK.lamp)
    const width = Math.min(4.526, span - 1.33)
    b.box(width + .096, .636, .099, 0, 2.725, e * (v + .741), CHARCOAL, LOOK.wood, .014)
    shapes.push({ kind: 'box', half: [width / 2, .319, .058], at: [0, 2.725, e * (v + .741)] })
    const title = sign([board], width, .56, { bg: '#183942', ink: '#ffedb8', border: '#f9b655', backlit: true, res: 116 })
    title.position.set(0, 2.725, e * (v + .798))
    title.rotation.y = e < 0 ? Math.PI : 0
    g.add(title)
  }
  b.cyl(.133, .133, span + .987, 0, ridge + .027, 0, roof, LOOK.gloss, 12, { rz: Math.PI / 2 })
  g.add(b.mesh())
  return s.add({ name, nature: 'fixed', at: [x, 0, z], ry: yaw, cover: 'building', shapes, value: 460, object: g })
}

/** Movable lengths of post-and-rail fence with their own end posts. */
export function fence(s: Site, x: number, z: number, length: number, yaw = 0, paint = 0xf5deae): void {
  const n = Math.ceil(length / 2.36), b = new Batch()
  for (let i = 0; i <= n; i++) {
    const u = (length - .133) * (i / n - .5)
    b.box(.138, 1.136, .138, u, 0, 0, paint, LOOK.wood, .015)
      .cyl(.024, .111, .088, u, .606, 0, paint, LOOK.wood, 4, { ry: Math.PI / 4 })
  }
  for (const y of [.391, -.082]) b.box(length, .141, .069, 0, y, .091, paint, LOOK.wood, .009)
  s.add({ name: 'Paddock fence', value: 135, nature: 'bolted', cover: 'street', at: [x, .568, z], ry: yaw, grip: 42, mass: 16,
    shapes: [{ kind: 'box', half: [length / 2, .561, .097] }], object: b.mesh(),
    debris: { bit: 'crumb', color: [paint, 0xa86940], n: 8 }, onKnock: t => s.sound.play('crack', { at: t.body.translation() }) })
}
