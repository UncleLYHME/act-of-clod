import { prototype, type Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import { BITS } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import type { Site } from './context.ts'

const BLACK = 0x2b2c38, IVORY = 0xf5efe0, WOOD = 0x9b5429, GOLD = 0xe5ad56
export const KEYS = [BLACK, BLACK, IVORY, WOOD] as const

function keyboard(b: Batch): void {
  b.box(1.91, .149, .324, 0, -.037, 0, BLACK, LOOK.gloss, .032)
  for (let i = 0; i < 21; i++) {
    b.box(.077, .043, .257, (i - 10) * .08, .05, .038, IVORY, LOOK.gloss, .004)
    if (i % 7 !== 2 && i % 7 !== 6) b.box(.044, .037, .159, (i - 9.5) * .08, .087, -.017, 0x171522, LOOK.gloss, .007)
  }
  for (const side of [-1, 1]) b.box(.085, .153, .3, side * .9, .044, 0, BLACK, LOOK.gloss, .025)
}
function leg(b: Batch): void {
  b.spin([[.099, .39], [.07, .24], [.058, -.224], [.08, -.29], [.072, -.35]], 0, 0, 0, BLACK, LOOK.gloss, 10)
  b.cyl(.08, .071, .058, 0, -.34, 0, GOLD, LOOK.metal, 10)
  b.cyl(.048, .048, .074, 0, -.385, 0, 0x181824, LOOK.rubber, 9, { rz: Math.PI / 2 })
}
function frame(b: Batch): void {
  b.cyl(.98, .98, .42, 0, 0, -.1, BLACK, LOOK.gloss, 24, { s: [1, 1, .92] })
    .box(1.95, .42, .75, 0, 0, .42, BLACK, LOOK.gloss, .05)
    .cyl(.904, .904, .05, 0, .205, -.12, WOOD, LOOK.wood, 24, { s: [1, 1, .92] })
    .box(1.82, .032, .04, 0, .164, .798, GOLD, LOOK.metal, .005)
  for (let j = -6; j <= 6; ++j) b.box(.016, .02, 1.468 - Math.abs(j) * .076, j * .107, .232, -.108, GOLD, LOOK.metal, 0)
}
const feet = [[-.7, .55], [.7, .55], [0, -.75]] as const

export function grand(b: Batch): void {
  frame(b)
  b.at(0, .05, .888, 0, () => keyboard(b))
  b.cyl(.98, .98, .067, .28, .62, -.1, 0x33354a, LOOK.gloss, 24, { rz: .75, s: [.95, 1, .9] })
  b.pipe([[.78, .24, .34], [.78, 1.079, .34]], .027, GOLD, LOOK.metal, 6)
  for (const [x, z] of feet) b.at(x, -.59, z, 0, () => leg(b))
  b.pipe([[-.9, .1, .4], [0, .95, 0], [.9, .1, -.4]], .03, 0xc9a06a, LOOK.matte, 8)
  b.ball(.079, 0, .95, 0, 0xc9a06a, LOOK.matte)
}

/** The recognisable parts stay where they landed, even after other
 * accidents have reused every small piece in the shared rubble pool. */
export function wreckage(s: Site) {
  const part = (name: string, mass: number, half: [number, number, number], offset: [number, number, number], draw: (b: Batch) => void) => {
    const t = s.add({
      name, cover: 'street', nature: 'loose', offstage: true, rubble: true, groups: BITS, value: 0,
      at: [0, -46, 0], mass, shapes: [{ kind: 'box', half }], friction: .87, damping: 1.68, bounce: .09,
      object: prototype(name, draw),
    })
    t.remove()
    return { t, offset }
  }
  return [
    part('Piano case', 142, [.93, .21, .86], [0, 0, 0], frame),
    part('Loose keyboard', 19, [.953, .11, .16], [0, .05, .888], keyboard),
    part('Piano lid', 28, [.87, .047, .815], [.28, .62, -.1],
      b => b.cyl(.98, .98, .067, 0, 0, 0, 0x33354a, LOOK.gloss, 24, { s: [.95, 1, .9] })),
    ...feet.map(([x, z]) => part('Piano leg', 6, [.066, .408, .066], [x, -.59, z], leg)),
  ]
}

export function scatter(parts: ReturnType<typeof wreckage>, piano: Thing): void {
  const { body } = piano, rotation = piano.home.q.clone().copy(body.rotation()), centre = piano.home.p.clone().copy(body.translation())
  const v = body.linvel()
  for (const [i, { t, offset }] of parts.entries()) {
    const delta = centre.clone().set(...offset).applyQuaternion(rotation)
    const start = centre.clone().add(delta)
    start.y = Math.max(.65, start.y)
    t.appear(start)
    t.body.setRotation(rotation, true)
    t.body.setLinvel({ x: v.x * .36 + delta.x * 3, y: i ? 2.6 + i * .17 : .83, z: v.z * .36 + delta.z * 3 }, true)
    t.body.setAngvel({ x: i ? i + .7 : -.71, y: i % 2 ? 2 : -1, z: i === 2 ? 4.4 : delta.z * 4 }, true)
    t.sync()
  }
}
