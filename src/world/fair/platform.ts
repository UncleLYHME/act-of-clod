import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { notice } from '../../gfx/signs.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { WHEEL } from './revolution.ts'
import { GOLD, IVORY, OCEAN, RED } from './wheelwork.ts'

const { z, floor } = WHEEL
const TREAD = 0x344655, LAMP = 0xffd681

export function platform(s: Site): void {
  const b = new Batch(), g = new THREE.Group(), shapes: Shape[] = []
  const run = 4.323, apron = 1.83, start = -1.189, front = start - apron, slope = Math.atan2(-floor, run)
  const d = Math.hypot(floor, run), cy = floor / 2 - .086 / Math.cos(slope)
  b.box(2.74, .172, d, 0, cy, front - run / 2, TREAD, LOOK.metal, 0, { rx: slope })
  b.box(2.741, floor, apron, 0, floor / 2, start - apron / 2, OCEAN, LOOK.paint, .021)
  shapes.push({ kind: 'box', half: [1.37, .086, d / 2], at: [0, cy, front - run / 2], rx: slope },
    { kind: 'box', half: [1.37, floor / 2, apron / 2], at: [0, floor / 2, start - apron / 2] })
  for (let j = 0; j < 24; j++) {
    const t = (j + .5) / 24
    b.box(2.54, .014, .06, 0, floor * t, front - run * (1 - t), 0x84969b, LOOK.metal, 0, { rx: slope })
  }
  for (let j = 0; j < 8; j++) b.box(2.738, .027, .211, 0, floor, start - .114 - .225 * j, j ? TREAD : GOLD, LOOK.paint, 0)
  for (const e of [-1, 1]) {
    const x = e * 1.239
    b.box(.144, .034, d, x, floor / 2, front - run / 2, GOLD, LOOK.paint, 0, { rx: slope })
    for (let j = 0; j <= 4; j++) {
      const y = floor * Math.min(1, j / 3), u = front - run * (1 - j / 3)
      b.cyl(.047, .075, 1.055 + y, x, (1.055 + y) * .5, u, RED, LOOK.gloss, 9)
      b.gem(.096, 1, x, 1.053 + y, u, LAMP, LOOK.lamp)
    }
    for (const h of [1.027, .512]) {
      b.box(.084, .084, d, x, floor / 2 + h, front - run / 2, IVORY, LOOK.gloss, .015, { rx: slope })
      b.box(.084, .084, apron, x, floor + h, start - apron / 2, IVORY, LOOK.gloss, .015)
    }
    shapes.push({ kind: 'box', half: [.075, .543, d / 2], at: [x, floor / 2 + .526, front - run / 2], rx: slope },
      { kind: 'box', half: [.075, .52, apron / 2], at: [x, floor + .52, start - apron / 2] })
    const end = front - run
    b.box(.168, 3.577, .168, 1.338 * e, 1.788, end, OCEAN, LOOK.gloss, .018)
    shapes.push({ kind: 'box', half: [.091, 1.796, .091], at: [1.338 * e, 1.788, end] })
    for (let j = 0; j < 7; j++) b.box(.173, .15, .173, 1.338 * e, j * .4 + .378, end, IVORY, LOOK.gloss, 0)
    b.gem(.147, 1, 1.338 * e, 3.77, end, LAMP, LOOK.lamp)
  }
  b.box(4.151, .992, .29, 0, 3.127, front - run, RED, LOOK.gloss, .125)
  shapes.push({ kind: 'box', half: [2.064, .49, .149], at: [0, 3.127, front - run] })
  for (const e of [-1, 1]) {
    const sign = notice([e < 0 ? 'ALL ABOARD' : 'WAY OUT'], 3.787, .68, { bg: '#c62535', ink: '#fff7d6', backlit: true, res: 101 }).face()
    sign.position.set(0, 3.127, front - run + e * .151)
    sign.rotation.y = e < 0 ? Math.PI : 0
    g.add(sign)
    for (let i = -9; i <= 9; i++) b.gem(.071, 1, .201 * i, 3.127 + e * .4, front - run - .152, LAMP, LOOK.lamp)
  }
  // Keep approaching traffic outside the sweep of the cars.
  const fence = (x: number, u: number, w: number, angle = 0) => {
    b.at(x, 0, u, angle, () => {
      b.box(w, .29, .161, 0, .21, 0, OCEAN, LOOK.paint, 0)
      b.box(w, .14, .135, 0, 1.434, 0, IVORY, LOOK.gloss, .025)
      const count = Math.round(w / .234)
      for (let i = 0; i <= count; i++) {
        const px = (i / count - .5) * w, post = i % 8 === 0
        b.box(post ? .123 : .051, 1.385, post ? .129 : .048, px, .731, 0, post ? OCEAN : RED, LOOK.gloss, 0)
        if (post) b.gem(.094, 1, px, 1.541, 0, GOLD, LOOK.glow)
      }
    })
    shapes.push({ kind: 'box', half: [w / 2, .753, .076], at: [x, .75, u], ry: angle })
  }
  fence(0, 3.81, 32)
  for (const e of [-1, 1]) {
    fence(16 * e, 0, 7.62, Math.PI / 2)
    fence(8.642 * e, -3.81, 14.734)
  }
  g.add(b.mesh())
  s.add({ name: 'Boarding ramp', nature: 'fixed', at: [0, 0, z], object: g, shapes, cover: 'street', value: 120 })
}
