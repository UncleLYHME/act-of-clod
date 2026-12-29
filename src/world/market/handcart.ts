import { makeRng } from '../../core/math.ts'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'

const OAK = 0xb67847, FIR = 0xebae67, GREEN = 0x387352, IRON = 0x352d31

export function handcart(s: Site, x: number, z: number, ry: number): void {
  const object = prototype('fruit-barrow', b => {
    const r = makeRng(812)
    b.cyl(.057, .057, 1.442, 0, -.265, 0, IRON, LOOK.metal, 11, { rz: Math.PI / 2 })
      .box(1.072, .091, 1.717, 0, -.077, 0, OAK, LOOK.wood, 0)
    for (const e of [-1, 1]) {
      const u = e * .639
      b.ring(.359, .048, u, -.265, 0, IRON, LOOK.rubber, { ry: Math.PI / 2 }, 24)
        .ring(.324, .024, u, -.265, 0, FIR, LOOK.wood, { ry: Math.PI / 2 }, 24)
        .cyl(.093, .088, .164, u, -.265, 0, FIR, LOOK.wood, 10, { rz: Math.PI / 2 })
        .box(.078, .577, .079, e * .431, -.385, .705, GREEN, LOOK.paint, 0)
        .box(.083, .097, 2.632, .432 * e, -.155, .389, GREEN, LOOK.paint, .018, { rx: -.088 })
        .cyl(.047, .049, .364, e * .433, -.03, 1.702, OAK, LOOK.wood, 10, { rx: 1.482 })
      for (let j = 0; j < 6; j++) {
        b.box(.031, .677, .027, u, -.265, 0, GREEN, LOOK.paint, 0, { rx: j * Math.PI / 6 })
      }
      for (const sign of [-1, 1]) b.box(.082, .594, .077, e * .479, .199, sign * .798, GREEN, LOOK.paint, 0)
      for (let j = 0; j < 3; ++j) {
        const h = .045 + .157 * j
        b.box(.044, .134, 1.713, .516 * e, h, 0, j % 2 ? FIR : OAK, LOOK.wood, 0)
          .box(1.072, .132, .049, 0, h, .873 * e, j % 2 ? FIR : OAK, LOOK.wood, 0)
      }
    }
    b.box(.981, .376, 1.602, 0, .165, 0, 0x783121, LOOK.wood, 0)
    for (let j = -3; j <= 3; j++) for (let k = -2; k <= 2; ++k) {
      const u = k * .187 + r.range(-.036, .036), v = j * .223 + r.range(-.041, .041)
      const h = r.range(.44, .524) - Math.abs(u) * .157
      b.gem(.112, 1, u, h, v, r.pick([0xdf3423, 0xad1f16, 0xf85b17]), LOOK.gloss)
      if (r() > .57) b.gem(.059, 0, u + .044, h + .094, v, 0x81a22f, LOOK.paint, { s: [1, .41, .654], rz: .273 })
    }
  })
  s.add({ name: 'Apple cart', value: 285, at: [x, .677, z], ry, nature: 'bolted', cover: 'food', mass: 28, grip: 30,
    shapes: [{ kind: 'box', half: [.543, .352, .88], at: [0, .166, 0] },
      ...[-1, 1].flatMap(e => [
        { kind: 'post' as const, r: .407, h: .118, axis: 'x' as const, at: [e * .634, -.265, 0] as const },
        { kind: 'box' as const, half: [.043, .066, .527] as const, at: [e * .433, -.073, 1.349] as const },
        { kind: 'box' as const, half: [.052, .27, .061] as const, at: [e * .432, -.39, .703] as const },
      ])], object, debris: { bit: 'leaf', color: [0x9cb346, 0xc84021], n: 9 },
    onKnock: t => s.sound.play('clatter', { at: t.home.p, k: .81 }) })
}
