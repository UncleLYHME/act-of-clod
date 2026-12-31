import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { fit } from './fittings.ts'
import { Machine } from './machine.ts'
import type { Venue } from './venues.ts'

const iron = 0x364657, bronze = 0xd48c36

function belfry(b: Batch) {
  b.box(2.346, .139, 1.231, 0, .07, 0, iron, LOOK.metal, .012)
    .box(2.147, .21, 1.044, 0, .226, 0, 0xd9c198, LOOK.plaster, .03)
    .box(2.331, .098, 1.154, 0, .373, 0, 0xf4deb5, LOOK.plaster, .012)
  for (const e of [-1, 1]) {
    b.box(.132, 1.791, .169, e * .885, 1.31, 0, iron, LOOK.metal, .02)
      .box(.778, .12, 1.075, e * .78, .476, 0, iron, LOOK.metal, .01)
      .cyl(.139, .139, .254, e * .885, 2.115, 0, bronze, LOOK.metal, 16, { rz: Math.PI / 2 })
    for (const end of [-1, 1]) {
      b.box(.089, 1.555, .095, e * .885, 1.223, end * .222, iron, LOOK.metal, 0, { rx: -end * .295 })
    }
  }
  b.cyl(.061, .061, 2.126, 0, 2.115, 0, iron, LOOK.metal, 12, { rz: Math.PI / 2 })
    .box(.484, 1.093, .11, .864, .96, .49, iron, LOOK.enamel, .024)
    .cyl(.126, .126, .048, .864, 1.273, .567, bronze, LOOK.metal, 16, { rx: Math.PI / 2 })
    .cyl(.092, .092, .09, .864, 1.273, .595, 0xd8402a, LOOK.gloss, 16, { rx: Math.PI / 2 })
}

function casting(b: Batch) {
  b.box(1.592, .211, .208, 0, 0, 0, 0x844024, LOOK.wood, .02)
    .cyl(.082, .082, .42, 0, -.13, 0, bronze, LOOK.metal, 12)
    .spin([[.441, -1.075], [.551, -1.092], [.569, -1.036], [.489, -.948], [.388, -.801], [.302, -.402],
      [.274, -.299], [.212, -.23], [.111, -.2], [0, -.183], [0, -.264], [.185, -.315], [.257, -.419],
      [.329, -.807], [.441, -1.075]], 0, 0, 0, bronze, LOOK.metal, 30)
  for (const [y, r] of [[-.416, .306], [-.483, .32], [-.958, .507]] as const) {
    b.ring(r, .023, 0, y, 0, 0x995a21, LOOK.metal, { rx: Math.PI / 2 }, 28)
  }
}

export function bell(s: Site, room: Venue, x: number, z: number, turn: number) {
  const school = room.use === 'school'
  const name = school ? 'Recess bell' : 'City bell'
  const stand = fit(s, room, x, z, turn, { name, size: [2.346, 2.247, 1.231], model: belfry, mass: 185,
    shapes: [
      { kind: 'box', half: [1.173, 1.123, .616] },
      { kind: 'box', half: [.564, .373, .201], at: [0, .082, -.81] },
    ] })
  const m = new Machine(s, stand, name, 'Ring', [.864, 1.273, .636])
  m.eyeLevel = 1.644
  const bell = m.part('bell body', casting, 0, 2.115, 0)
  const tongue = m.part('bell clapper', b => {
    b.cyl(.025, .039, .876, 0, -.439, 0, iron, LOOK.metal, 10)
      .ball(.115, 0, -.929, 0, iron, LOOK.metal)
  }, 0, 1.826, 0)
  const pose = (a: number, c: number) => {
    bell.pose(0, 2.115, 0, 0, a)
    tongue.pose(0, 2.115 - .289 * Math.cos(a), -.289 * Math.sin(a), 0, c)
  }
  m.resetWith(() => { pose(0, 0); bell.show(); tongue.show() })
  m.use = () => {
    let next = 0
    m.run(t => {
      const k = Math.exp(-t * 1.2), phase = t * 5.1
      pose(.674 * Math.sin(phase) * k, .713 * Math.sin(phase - .743) * k)
      if (t >= .19 + next * Math.PI / 5.1 && next < 3) {
        m.play(school ? 'bell' : 'toll', .84 - .22 * next++)
      }
      if (t > 3.64) {
        pose(0, 0)
        m.stop('Ring')
      }
    })
  }
}
