import * as THREE from 'three'
import { Batch } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { WASH } from '../layout.ts'
import { DRUM, IDLE, OVER, SIDE } from './cycle.ts'

const INK = 0x193d5b, DARK = 0x273443, AQUA = 0x03a9b4, TEAL = 0x057b89
const WHITE = 0xfff6db, FOAM = 0xc8fbff, GOLD = 0xffb02d, ZINC = 0x9cb2b8
const { x, z, gate } = WASH
const face = { rx: Math.PI / 2 }, across = { rz: Math.PI / 2 }

/** A drive-through wash, open to the street. The spindle guards are
 * solid, while the flexible parts of the brushes part on contact. */
export function bay(s: Site) {
  const house = new THREE.Group(), b = new Batch(), shapes: Shape[] = []
  const lamps = [new Batch(), new Batch(), new Batch()]
  const block = (w: number, h: number, d: number, u: number, y: number, v: number, ink: number) => {
    b.box(w, h, d, u, y, v, ink, LOOK.gloss, .027)
    shapes.push({ kind: 'box', half: [w / 2, h / 2, d / 2], at: [u, y, v] })
  }
  b.box(6.08, .039, 16.97, 0, .015, 0, 0x506879, LOOK.gloss, 0)
  for (const e of [-1, 1]) {
    const u = 2.734 * e
    // Wet steel wheel tracks and the rubber curb at the outside.
    b.box(.886, .034, 16.82, .81 * e, .026, 0, ZINC, LOOK.metal, 0)
    for (const offset of [-.353, -.289, .289, .353]) {
      b.box(.034, .018, 16.81, .81 * e + offset, .038, 0, DARK, LOOK.rubber, 0)
    }
    b.box(.094, .055, 16.78, 1.46 * e, .027, 0, GOLD, LOOK.gloss, .019)
    block(.179, .232, 15.96, 2.363 * e, .116, 0, GOLD)
    b.box(.204, .121, 15.99, 2.363 * e, .225, 0, INK, LOOK.rubber, .038)
    for (const end of [-gate, gate, SIDE, OVER]) {
      block(.437, 4.62, .433, u, 2.31, end, AQUA)
      b.box(.571, .714, .54, u, .361, end, GOLD, LOOK.paint, .037)
      b.box(.492, .214, .474, u, .777, end, WHITE, LOOK.gloss, .016)
      b.box(.493, .145, .476, u, .977, end, INK, LOOK.gloss, .014)
      b.box(.071, 2.85, .112, u - .215 * e, 2.771, end, FOAM, LOOK.lamp, .017)
    }
    block(.394, .316, 13.36, u, 4.474, 0, TEAL)
    for (const y of [1.05, 4.072]) b.cyl(.042, .042, 13.13, u, y, 0, ZINC, LOOK.metal, 10, face)
    // Blue splash guards stop short of both arches.
    block(.164, 1.13, 5.9, u, .793, -.31, TEAL)
    for (const end of [-1, 1]) {
      b.box(.199, .128, 5.91, u, .932 + end * .117, -.31, end < 0 ? WHITE : GOLD, LOOK.gloss, 0)
    }
    // Fixed vertical spindles and the guides for the moving overhead axle.
    const axis = DRUM * e
    b.cyl(.129, .129, 4.34, axis, 2.2, SIDE, ZINC, LOOK.metal, 12)
    shapes.push({ kind: 'post', r: .132, h: 4.34, at: [axis, 2.2, SIDE] })
    b.cyl(.313, .322, .58, axis, 3.887, SIDE, INK, LOOK.metal, 12)
    for (let k = 0; k < 4; k++) b.cyl(.346, .346, .039, axis, 3.664 + .103 * k, SIDE, AQUA, LOOK.metal, 12)
    b.cyl(.235, .253, .162, axis, 2.823, SIDE, ZINC, LOOK.metal, 12)
    b.cyl(.245, .253, .168, axis, .118, SIDE, GOLD, LOOK.metal, 12)
    block(.223, 2.748, .228, e * 2.366, 2.912, OVER, ZINC)
    b.box(.481, .284, .482, e * 2.366, 1.635, OVER, GOLD, LOOK.gloss, .042)
    // A chevron points into each arch. The exit turns back towards town.
    for (const v of [10.31, 11.61, 12.91, -10.68, -11.98]) {
      b.box(1.42, .02, .308, e * .538, .029, v, v > 0 ? GOLD : WHITE, LOOK.matte, 0, { ry: -.617 * e })
    }
  }
  for (const v of [SIDE, OVER]) block(5.72, .311, .621, 0, 4.393, v, INK)
  for (const e of [-1, 1]) {
    const v = gate * e
    // Grated runoff. Grills run across the whole lane.
    b.box(4.305, .022, .555, 0, .041, v, DARK, LOOK.rubber, 0)
    for (let i = -16; i <= 16; i++) b.box(.064, .013, .541, i * .129, .057, v, ZINC, LOOK.metal, 0)
    block(6.29, .664, .823, 0, 4.692, v, AQUA)
    block(6.61, .136, .96, 0, 5.033, v, GOLD)
    b.box(5.45, .116, .338, 0, 4.362, v, FOAM, LOOK.lamp, .018)
    b.box(5.365, .124, .118, 0, 3.97, v, ZINC, LOOK.metal, .014)
    for (const side of [-1, 1]) {
      const px = side * 2.286
      block(.147, 3.99, .15, px, 2.01, v, GOLD)
      for (let j = 0; j < 4; j++) b.cyl(.068, .104, .132, px - side * .083, .531 + j * .75, v, INK, LOOK.metal, 9, across)
      for (let j = 0; j < 3; j++) b.cyl(.117, .072, .155, side * (.337 + j * .824), 3.866, v, INK, LOOK.metal, 9)
      // Lamps nearest the lane point at the driver on approach.
      block(.53, 1.235, .23, side * 2.701, 1.918, v + e * .294, INK)
      for (let k = -1; k < 2; k++) {
        const y = 1.921 + k * .351
        b.cyl(.17, .17, .102, side * 2.701, y, v + e * .43, DARK, LOOK.rubber, 14, face)
        b.cyl(.133, .135, .026, side * 2.701, y, v + e * .49, k > 0 ? 0x79261f : k < 0 ? 0x125849 : 0x845723, LOOK.gloss, 14, face)
        lamps[k + 1]!.cyl(.134, .134, .018, side * 2.701, y, v + e * .508, k > 0 ? 0xff3939 : k < 0 ? 0x36ed93 : GOLD, LOOK.lamp, 14, face)
      }
    }
    block(4.62, 1.084, .266, 0, 4.931, v + e * .508, INK)
    const panel = sign([e > 0 ? 'SPLASH & DASH' : 'SQUEAKY CLEAN'], 4.49, .973, {
      bg: '#133758', ink: '#fff5d4', border: '#82f2ef', backlit: true, res: 102,
    })
    panel.position.set(0, 4.931, v + e * .656)
    if (e < 0) panel.rotation.y = Math.PI
    house.add(panel)
    for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
      const px = side * [2.526, 2.828, 2.723][j]!, y = [4.69, 5.19, 4.929][j]!, r = [.134,.21,.078][j]!
      b.ball(r, px, y, v + e * .47, FOAM, LOOK.gloss)
      b.ball(r * .24, px + r * .35, y + .48 * r, v + e * (.47 + r * .78), WHITE, LOOK.lamp)
    }
  }
  const moving = new Batch()
  moving.cyl(.128, .128, 4.871, 0, 0, 0, ZINC, LOOK.metal, 14, across)
  for (const e of [-1, 1]) {
    moving.cyl(.21, .21, .136, e * 2.163, 0, 0, INK, LOOK.metal, 12, across)
    moving.box(.396, .59, .441, e * 2.363, 0, 0, GOLD, LOOK.gloss, .056)
  }
  const top = moving.mesh()
  top.position.set(0, IDLE, OVER)
  house.userData.stir = 0
  const signals = lamps.map(b => b.mesh())
  house.add(b.mesh(), top, ...signals)
  let shown = -1
  function signal(index: 0 | 1 | 2): void {
    if (index === shown) return
    shown = index
    for (let i = 0; i < signals.length; i++) signals[i]!.visible = i === index
    house.userData.stir++
  }
  signal(0)
  s.add({ name: 'Splash & Dash', at: [x, 0, z], nature: 'fixed', cover: 'building', value: 0, object: house, shapes })
  return { house, top, signals, signal }
}
