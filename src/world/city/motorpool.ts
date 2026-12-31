import { LOOK } from '../../gfx/surface.ts'
import type { ThingSpec } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { CAR_COLORS, carSpec, vanSpec } from '../vehicles.ts'
import { point } from './blocks.ts'
import { laybys } from './boulevards.ts'
import { pad } from './outside.ts'

/** Side-on parking. Leave either end of the bay free to pull out, and
 * the flush crossing of the pavement clear of posts and raised stops. */
export function motorPool(s: Site, park: (car: ThingSpec) => void) {
  for (const [i, p] of laybys.entries()) {
    const { x, z, ry, w, d } = p
    const line = (u: number, v: number, length: number, depth: number) => {
      const c = point(p, u, v)
      pad(s, c.x, c.z, length, depth, 0xf6edcf, .013, LOOK.matte, ry)
    }
    pad(s, x, z, w, d, 0x777784, .004, LOOK.asphalt, ry)
    for (const e of [-1, 1]) {
      line(3.5 * e, 0, .097, 3.27)
      for (const j of [-1, 1]) line(3.5 * e, j * 1.635, 1.04, .097)
    }
    line(0, -2.12, w - .62, .1)
    const heading = ry + (i % 2 ? 1 : -1) * Math.PI / 2
    const at = [x, 0, z] as const
    if (i === 2 || i === 4 || i === 15) {
      park(vanSpec(at, heading, { name: 'Delivery van', color: 0xe6b751, band: 0x27625a, value: 1580 }))
    } else {
      const taxi = i === 1 || i === 8
      park(carSpec(at, heading, taxi ? 0xe8b23c : CAR_COLORS[i % CAR_COLORS.length]!, taxi))
    }
  }
}
