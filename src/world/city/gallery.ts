import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { banner } from './civic.ts'
import { furnish } from './contents.ts'
import { fit } from './fittings.ts'
import { kinetic } from './kinetics.ts'
import { woodcut } from './prints.ts'
import { Machine } from './machine.ts'
import { gallery, type Venue } from './venues.ts'

const gold = 0xd7a957, bone = 0xf2e6ce, ink = 0x332839
const half = Math.PI / 2, center = -.13

function base(b: Batch) {
  b.box(1.76, .074, 1.76, 0, .037, 0, ink, LOOK.paint, 0)
    .box(1.86, .674, 1.86, 0, .411, 0, bone, LOOK.plaster, .011)
    .box(1.876, .026, 1.876, 0, .757, 0, gold, LOOK.metal, .006)
    .cyl(.41, .41, .039, 0, .789, center, ink, LOOK.metal, 24)
    .box(.51, .252, .024, 0, .553, .942, ink, LOOK.metal, .015)
    .cyl(.094, .094, .039, 0, .553, .969, gold, LOOK.metal, 18, { rx: half })
    .cyl(.067, .067, .042, 0, .553, .988, 0xf05037, LOOK.gloss, 16, { rx: half })
}

/** A plinth and a second, smaller collider over the moving artwork.
 * The switch is low so a visitor's hand doesn't go through the work. */
export function turntable(s: Site, v: Venue, x: number, z: number, title: string, variant: number) {
  const thing = fit(s, v, x, z, 0, { name: 'Exhibition plinth', size: [1.86, 1.6, 1.86], model: base, mass: 95,
    price: 1740, shapes: [
      { kind: 'box', half: [.933, .385, .933], at: [0, -.415, 0] },
      { kind: 'post', r: .34, h: .51, at: [0, .225, center] },
      { kind: 'post', r: variant === 1 ? .519 : .699, h: 1.344, at: [0, 1.119, center] },
    ] })
  const m = new Machine(s, thing, title, 'Spin', [0, .553, 1.009])
  m.eyeLevel = variant === 1 ? 1.747 : 1.669
  const piece = m.part('kinetic-' + variant, b => kinetic(b, variant), 0, .808, center)
  const power = m.part('rotation light', b => b.ball(.027, 0, 0, 0, 0x63feac, LOOK.lamp), .172, .555, .954)
  let angle = 0
  m.power(power)
  m.resetWith(() => {
    angle = 0
    piece.pose(0, .808, center).show()
  })
  m.use = () => {
    const spin = m.verb === 'Spin'
    power.show(spin)
    m.play('latch', .55)
    if (!spin) return m.stop('Spin')
    m.run((t, h) => {
      angle = (angle + h * (1.272 + variant * .256)) % (Math.PI * 2)
      if (t === 0 || s.eye.distanceToSquared(m.at) < 55 ** 2) piece.pose(0, .808, center, angle)
    }, 'Stop')
  }
  return m
}

export function hangGallery(s: Site) {
  const b = s.scenery, v = gallery
  const put = furnish(s, v, 3)
  b.at(v.x, 0, v.z, v.ry, () => {
    for (const side of [-1, 1]) {
      b.box(.081, 4.973, 13.981, side * 8.463, 2.498, 0, bone, LOOK.plaster, 0)
      for (const i of [-1, 0, 1]) {
        b.at(side * 8.374, 2.106, 4.46 * i, -side * half, () => woodcut(b, i + (side > 0 ? 1 : 4)))
        b.cyl(.14, .117, .29, side * 6.38, 4.544, 4.46 * i, ink, LOOK.metal, 10, { rz: side * .67 })
          .ball(.076, side * 6.469, 4.414, 4.46 * i, bone, LOOK.lamp)
      }
      b.box(1.274, .012, 10.392, side * 3.392, .024, -.559, 0xba8264, LOOK.wood, 0)
      b.box(.034, .013, 10.398, side * 2.85, .029, -.559, gold, LOOK.metal, 0)
      b.at(4.96 * side, 2.296, -6.901, 0, () => woodcut(b, side < 0 ? 6 : 7))
    }
  })
  banner(s, v, 'IN MOTION', 5.114, .974, 0, 3.606, -6.939, '#502e47')
  turntable(s, v, 0, -3.856, 'Red-eye flight', 1)
  turntable(s, v, -4.445, -.417, 'Undertow', 0)
  turntable(s, v, 4.445, -.417, 'Nine to five', 2)
  for (const e of [-1, 1]) {
    put('monstera', e * 7.197, -5.677)
    put('sofa', e * 4.467, 4.635, Math.PI)
    put('armchair', e * 6.729, 3.758, -e * 2.187)
  }
}
