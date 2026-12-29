import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { sign } from '../../gfx/signs.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'

const CANVAS = 0xffedbe, ASH = 0xb87945, IRON = 0x263942

export interface Pitch {
  name: string
  at: readonly [x: number, z: number, yaw: number]
  width: number
  depth: number
  colour: number
  rise?: number
}

/** A market frame with a striped flysheet, scalloped skirt and a
 * narrow ridge pole. Open ends let visitors walk between stalls. */
export function awning(s: Site, spec: Pitch): void {
  const { name, at: [x, z, yaw], width, depth, colour, rise = 0 } = spec
  const frame = new THREE.Group(), b = new Batch(), shapes: Shape[] = []
  const side = width / 2 - .216, end = depth / 2 - .521
  const roll = 2.816 + rise, angle = .421, slope = depth / (2 * Math.cos(angle))
  const ridge = roll + Math.tan(angle) * depth / 2
  const stripes = 2 * Math.round(width / .86) + 1, size = width / stripes
  for (const e of [-1, 1]) {
    const high = (ridge + roll) / 2, lean = { rx: e * angle }
    for (const k of [-1, 1]) {
      const u = k * side, v = e * end, height = roll + .206
      b.box(.111, height, .111, u, height / 2, v, ASH, LOOK.wood, 0)
        .box(.179, .28, .179, u, .14, v, IRON, LOOK.metal, .012)
        .box(.719, .087, .11, u - k * .232, height - .404, v, ASH, LOOK.wood, 0, { rz: k * .792 })
        .box(.112, .088, .923, u, height - .323, v - e * .293, ASH, LOOK.wood, 0, { rx: -1.021 * e })
        .box(.119, .124, slope, u, high - .083, depth / 4 * e, ASH, LOOK.wood, 0, lean)
        .cyl(.103, .103, .113, u, height - .116, v, IRON, LOOK.metal, 8)
      shapes.push({ kind: 'box', half: [.074, height * .5, .074], at: [u, height * .5, v] })
    }
    b.box(width - .13, .137, .153, 0, roll + .068, end * e, ASH, LOOK.wood, 0)
    for (let j = 0; j < stripes; ++j) {
      const u = (j + .5) * size - width / 2, shade = j % 2 ? CANVAS : colour
      b.box(size, .062, slope, u, high, depth * .25 * e, shade, LOOK.matte, 0, lean)
        .box(size, .211, .049, u, roll - .082, depth * .5 * e, shade, LOOK.matte, 0)
        .cyl(size * .5, size * .5, .046, u, roll - .186, e * depth * .5, shade, LOOK.matte, 14,
          { rx: Math.PI / 2, s: [1, 1, .58] })
    }
    shapes.push({ kind: 'box', half: [width / 2, .045, slope / 2], at: [0, high, depth * .25 * e], rx: angle * e })
    for (let j = -1; j <= 1; ++j) {
      const u = j * width * .317 + e * .22
      b.cyl(.026, .026, .259, u, roll - .103, end * e, IRON, LOOK.rubber, 7)
        .cyl(.069, .147, .107, u, roll - .224, end * e, colour, LOOK.gloss, 12)
        .ball(.084, u, roll - .299, end * e, 0xffc971, LOOK.lamp)
    }
  }
  b.cyl(.073, .073, width + .081, 0, ridge, 0, colour, LOOK.paint, 10, { rz: Math.PI / 2 })
  const w = Math.min(width - .63, 5.34), h = rise > 0 ? .787 : .523
  const v = depth * .5 + .053, y = roll - .321 + h / 2
  b.box(w, h, .093, 0, y, v, IRON, LOOK.paint, .026)
  shapes.push({ kind: 'box', half: [w / 2, h / 2, .051], at: [0, y, v] })
  const signboard = sign([name], w - .091, h - .068, {
    ink: '#fff6d6', bg: '#173e39', border: '#eeb151', backlit: true, res: 158,
  })
  signboard.position.set(0, y, v + .054)
  frame.add(b.mesh(), signboard)
  s.add({ name: name + ' canopy', cover: 'building', nature: 'fixed',
    value: 190, at: [x, 0, z], ry: yaw, object: frame, shapes })
}
