import { prototype } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { bench } from '../props.ts'
import { ascent, fromPath, summit, terrain } from './terrain.ts'

/** Wide boards extend past the break in the rock. The path comes up
 * through the opening on the south side between the two short rails. */
export function lookout(s: Site) {
  const { x, z, top } = summit
  const timber = 0x8a563a, dark = 0x593d2d, iron = 0x354649
  const rails = [[-.24, -2.5, 5.28], [-2.57, 2.5, .62], [1.73, 2.5, 1.26]] as const
  const shapes: Shape[] = [
    { kind: 'box', half: [2.72, .1, 2.57], at: [-.32, -.06, 0] },
    { kind: 'box', half: [.08, .44, .55], at: [-3, .46, -1.91] },
    { kind: 'box', half: [.08, .44, .55], at: [-3, .46, 1.91] },
  ]
  for (const [a, b, n] of rails) shapes.push({ kind: 'box', half: [n / 2, .46, .08], at: [a, .47, b] })
  const deck = prototype('Clod Peak lookout', b => {
    for (let i = 0; i < 20; i++) {
      const a = -2.904 + .272 * i
      b.box(.266, .14, 5.17, a, -.03, 0, [0xb77c4e, 0xb17a52, 0xb48459][i % 3]!, LOOK.wood, .011)
      for (const v of [-2.2, 2.2]) b.cyl(.022, .022, .007, a, .04, v, iron, LOOK.metal, 6)
    }
    for (const v of [-2.2, 2.2]) {
      b.box(5.45, .24, .23, -.32, -.21, v, dark, LOOK.wood)
      b.box(.29, 1.5, .29, -2.62, -.86, v, dark, LOOK.wood)
    }
    const rail = (n: number) => {
      const count = Math.ceil(n / 1.8)
      for (let i = 0; i <= count; i++) {
        const u = (i / count - .5) * n
        b.box(.138, 1, .138, u, .44, 0, timber, LOOK.wood, .015)
        b.box(.16, .15, .16, u, .129, 0, iron, LOOK.metal, .008)
      }
      b.box(n + .19, .088, .19, 0, .934, 0, 0xc18951, LOOK.wood, .019)
      for (const h of [.33, .6]) b.box(n, .06, .086, 0, h, 0, dark, LOOK.wood, .009)
    }
    for (const [a, v, n] of rails) b.at(a, 0, v, 0, () => rail(n))
    for (const side of [-1, 1]) b.at(-3, 0, side * 1.91, Math.PI / 2, () => rail(1.1))
    b.box(2.28, 1.64, .23, 2.24, .858, 0, 0x244435, LOOK.wood, .055, { ry: -Math.PI / 2 })
    b.box(2.48, .1, .42, 2.24, 1.687, 0, 0xd9ae73, LOOK.wood, .016, { ry: -Math.PI / 2 })
  })
  const plaque = sign(['CLOD PEAK', '56 M'], 1.96, .64, { bg: '#244435', ink: '#ffedcb', res: 126 })
  plaque.position.set(2.12, 1.221, 0)
  plaque.rotation.y = -Math.PI / 2
  deck.add(plaque)
  shapes.push({ kind: 'box', half: [.125, .86, 1.14], at: [2.24, .86, 0] })
  s.add({ name: 'Clod Peak lookout', cover: 'street', nature: 'fixed', value: 90,
    at: [x, top, z], object: deck, shapes, debris: { bit: 'crumb', n: 9, color: [timber, dark] } })
  bench(s, [x + 1.33, z, -Math.PI / 2], top + .04)
}

/** Blazes continue above the tree line so walkers can find the turns
 * on the way down, even when the trail disappears into cloud. */
export function blazes(s: Site) {
  for (let i = 1; i < ascent.length; i++) {
    const [u, v] = ascent[i - 1]!, [a, c] = ascent[i]!, n = Math.hypot(a - u, c - v)
    for (const t of [.27, .83]) {
      const side = i % 2 ? -1.89 : 1.89
      const x = u + (a - u) * t - side * (c - v) / n
      const z = v + (c - v) * t + side * (a - u) / n
      if (fromPath(x, z) < 1.82) continue
      s.add({ name: 'Trail marker', nature: 'bolted', cover: 'street', value: 45, grip: 35, mass: 8,
        at: [x, terrain(x, z) + .617, z], ry: Math.atan2(a - u, c - v),
        shapes: [{ kind: 'post', r: .09, h: 1.24 }],
        object: prototype('summit blaze', b => {
          b.box(.125, 1.46, .125, 0, -.111, 0, 0x724733, LOOK.wood, .012)
          b.box(.138, .35, .138, 0, .392, 0, 0xffeed5, LOOK.matte, .012)
          b.box(.149, .164, .149, 0, .392, 0, 0xe35821, LOOK.matte, .012)
          b.box(.139, .068, .139, 0, .607, 0, 0x274333, LOOK.metal, .012)
        }), debris: { bit: 'crumb', color: [0x724733, 0xd9652d], n: 7 } })
    }
  }
}
