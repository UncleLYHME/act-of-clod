import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { BACK, HIGH, LOW, lines, morrison, STAIR_INSET, STAIR_RUN } from './lines.ts'

/** A straight flight between viaducts. The opening on the west edge
 * of the upper platform is 1.9 m wide at both interchanges. */
export function interchanges(s: Site) {
  const rise = HIGH - LOW, run = STAIR_RUN
  const n = Math.ceil(rise / .19)
  const angle = -Math.atan2(rise, run), h = Math.hypot(run, rise)
  for (const stop of morrison.stops) {
    if (!stop.change) continue
    const cross = lines.find(l => l.name === stop.change)!
    const x = cross.axis - STAIR_INSET, z = morrison.axis + stop.side * (BACK + run / 2)
    const turn = stop.side === 1 ? 0 : Math.PI
    const middle = rise / 2 - .1 / Math.cos(angle)
    const shapes: Shape[] = [{ kind: 'box', half: [.931, .1, h / 2], at: [0, middle, 0],
      rx: angle, treads: { bottom: 0, up: rise / n, count: n, lip: .027 } }]
    const b = s.scenery
    b.at(x, LOW, z, turn, () => {
      b.box(1.86, .2, h, 0, middle, 0, 0x1f595c, LOOK.metal, 0, { rx: angle })
      for (let i = 0; i < n; i++) {
        const along = run * ((i + .5) / n - .5), top = rise * (i + 1) / n
        b.box(1.824, rise / n, run / n, 0, top - .5 * rise / n, along, 0xbfb7a8, LOOK.paving, 0)
          .box(1.823, .011, .056, 0, top + .005, along - .117, 0xffc33e, LOOK.enamel, 0)
      }
      for (const side of [-1, 1]) {
        const p = side * .893
        for (let i = 0; i <= 7; i++)
          b.box(.072, 1.067, .072, p, .479 + rise * i / 7, run * (i / 7 - .5), 0x1f595c, LOOK.metal, 0)
        for (const y of [.06, .57, 1.015])
          b.box(.081, .071, h, p, y + rise / 2, 0, y > 1 ? 0xffc33e : 0x1f595c, LOOK.enamel, 0, { rx: angle })
        shapes.push({ kind: 'box', half: [.04, .45, h / 2], at: [p, rise / 2 + .505, 0], rx: angle })
      }
    })
    s.add({ name: stop.name + ' interchange', at: [x, LOW, z], ry: turn,
      nature: 'fixed', cover: 'street', stairs: true, value: 0, shapes })
  }
}
