import { prototype } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'
import { spindleX, spindleY } from './handles.ts'

/** The two public towers use the same iron straps and through-spindle.
 * Only the escutcheon is fixed. Handles draws both moving levers. */
export function timber(s: Site, name: string, at: [number, number, number], id: number, doorstop = false, knock?: (speed: number) => void): Thing {
  const half = .924, px = spindleX(half), py = spindleY(true)
  const blue = 0x24345c, brass = 0xdca548
  return s.add({
    name, cover: 'building', value: 380, nature: 'bolted', tally: { what: 'doors', id }, at, doorstop,
    mass: 30, grip: 50, shapes: [{ kind: 'box', half: [half, 1.36, .066] }], debris: { bit: 'crumb', color: [0x6a3f2a], n: 16 },
    object: prototype('towerdoor', b => {
      for (let i = 0; i < 7; i++) b.box(.266, 2.72, .13, (i - 3) * .264, 0, 0, i % 2 ? 0x6c3727 : 0x824328, LOOK.wood, .012)
      for (const e of [-1, 1]) {
        b.box(1.72, .13, .174, 0, e * .91, 0, blue, LOOK.metal, .015)
        for (let j = -2; j <= 2; j++) b.cyl(.036, .036, .203, j * .35, e * .91, 0, brass, LOOK.metal, 8, { rx: Math.PI / 2 })
        b.box(.154, .267, .03, px, py - .044, e * .076, blue, LOOK.metal, .013)
        b.cyl(.064, .064, .022, px, py, e * .093, brass, LOOK.metal, 12, { rx: Math.PI / 2 })
        b.cyl(.019, .019, .021, px, py - .109, e * .09, brass, LOOK.metal, 8, { rx: Math.PI / 2 })
      }
    }),
    onKnock: (t, speed) => {
      s.sound.play('door', { at: t.home.p })
      knock?.(speed)
    },
  })
}
