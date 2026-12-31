import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import type { Footprint } from './blocks.ts'
import type { furnish } from './contents.ts'
import { fit } from './fittings.ts'
import { Machine } from './machine.ts'

const turn = Math.PI / 2, cream = 0xfff3d2, oak = 0xbc7844, ink = 0x2d344b
const paints = [0xd0452d, 0xf5932f, 0xf3c751, 0x56953e, 0x276666, 0x3464b2, 0x8655ac, 0xb84065]
const skies = [[0x669ec3, 0x398b87, 0xf5ba52], [0xf3a179, 0x585277, 0xffdf7f], [0x264c76, 0x1f3958, 0xe8e3bf]]

/** A skyline and an arch bridge, painted from the top of the canvas
 * down. Completed paintings stay on the easel until the next wash. */
function picture(b: Batch, mode: number, row: number) {
  const [sky, water, sun] = skies[mode]!
  const z = .014
  b.box(1.14, .185, .014, 0, 0, 0, row < 3 ? sky! : water!, LOOK.matte, 0)
  if (row === 0) {
    b.cyl(.105, .105, .01, .282, -.026, z, sun!, LOOK.matte, 16, { rx: turn })
    for (const e of [-1, 1]) b.box(.235, .026, .009, -.26 + e * .078, e * .026, z, cream, LOOK.matte, .003)
  }
  if (row === 1) for (let i = -4; i <= 4; i++) {
    const h = .063 + ((i + 6) * 7 % 3) * .045
    b.box(.122, h, .009, i * .122, -.092 + h / 2, z, i % 2 ? 0x4e5773 : ink, LOOK.matte, 0)
    b.box(.037, .021, .011, i * .122, -.048, z + .008, sun!, LOOK.matte, 0)
  }
  if (row === 2) {
    b.box(1.123, .057, .021, 0, .063, z, 0xa7392b, LOOK.matte, 0)
    for (const e of [-1, 1]) {
      b.box(.069, .23, .027, e * .41, -.021, z, 0xb44a36, LOOK.matte, 0)
        .box(.452, .039, .018, e * .201, -.026, z, 0xbd4537, LOOK.matte, 0, { rz: -.282 * e })
    }
  }
  if (row === 3) {
    for (let i = 0; i < 8; i++) b.box(.116, .018, .013, (i - 3.5) * .13, Math.sin(i * 2) * .054, z,
      i === 5 || i === 6 ? sun! : 0x85bcbc, LOOK.matte, 0)
  }
}

function easel(b: Batch, draft: boolean) {
  for (const e of [-1, 1]) {
    b.box(.067, 1.76, .078, .332 * e, .876, .109, oak, LOOK.wood, .008, { rz: e * .143 })
    b.box(.063, .96, .062, .366 * e, .475, -.106, oak, LOOK.wood, .008, { rx: .534 })
  }
  b.box(1.31, .071, .253, 0, .872, .203, oak, LOOK.wood, .012)
    .box(1.22, .811, .061, 0, 1.308, .183, cream, LOOK.matte, .007)
    .box(.295, .073, .159, 0, 1.741, .184, oak, LOOK.wood, .007)
  if (draft) return
  for (const [i, c] of paints.entries()) b.cyl(.037, .031, .028, (i - 3.5) * .12, .917, .282, c, LOOK.gloss, 9)
  b.box(.079, 1.209, .049, 0, 1.25, .051, oak, LOOK.wood, .005)
    .cyl(.041, .04, .061, 0, 1.741, .261, 0xb48d45, LOOK.metal, 10, { rx: turn })
}

function pigments(b: Batch, draft: boolean) {
  b.box(2.392, 1.83, .128, 0, .93, -.249, cream, LOOK.paint, 0)
    .box(2.4, .136, .62, 0, .068, 0, oak, LOOK.wood, 0)
  for (const e of [-1, 1]) b.box(.077, 1.81, .62, e * 1.164, .907, 0, oak, LOOK.wood, 0)
  for (let i = 0; i < 5; i++) {
    const y = .194 + .381 * i
    b.box(2.319, .06, .551, 0, y, .036, oak, LOOK.wood, 0)
    if (draft) continue
    for (let j = 0; j < 8; j++) {
      const x = .279 * (j - 3.5)
      b.cyl(.103, .101, .23, x, y + .145, .112, paints[(8 + j - i) % 8]!, LOOK.enamel, 9)
        .cyl(.11, .11, .029, x, y + .274, .112, cream, LOOK.enamel, 9)
        .box(.107, .083, .02, x, y + .156, .211, cream, LOOK.matte, 0)
    }
  }
}

export function studio(s: Site, room: Footprint, put: ReturnType<typeof furnish>, index: number) {
  const frame = fit(s, room, -1.897, -.646, 0, { name: 'Studio easel', model: easel, size: [1.31, 1.85, .7], mass: 13 })
  const m = new Machine(s, frame, 'Easel', 'Paint', [0, 1.122, .286])
  m.eyeLevel = 1.32
  const brush = m.part('paint brush', b => {
    b.cyl(.02, .015, .256, 0, 0, -.013, 0x9e4824, LOOK.paint, 9, { rx: -turn })
      .box(.056, .033, .071, 0, 0, -.108, 0x9daba8, LOOK.metal, .006)
      .box(.065, .029, .067, 0, 0, -.169, 0x286893, LOOK.paint, .01)
  })
  const paintings = skies.map((_, mode) => Array.from({ length: 4 }, (_, row) =>
    m.part('canvas' + mode + row, b => picture(b, mode, row), 0, 1.581 - row * .184, .225)))
  let k = index
  m.resetWith(() => { k = index })
  m.use = () => {
    const art = paintings[k % paintings.length]!
    if (m.verb === 'Wash') {
      m.play('scrub')
      for (const piece of art) piece.show(false)
      k++
      m.stop('Paint')
      return
    }
    m.tool = brush.show()
    let stroke = -1
    m.run(t => {
      const phase = Math.min(4, t * 2.484), i = Math.min(3, Math.floor(phase))
      if (stroke !== i) {
        stroke = i
        m.play('swish', .35)
      }
      brush.pose(-.46 * Math.cos(phase * Math.PI), 1.581 - .184 * i, .464, .05, -.044)
      if (phase - i > .5) art[i]!.show()
      if (phase >= 4) m.stop('Wash')
    })
  }
  for (const e of [-1, 1]) {
    for (const z of [-3.31, -.711, 1.916]) {
      fit(s, room, e * 5.229, z, -e * turn, { name: 'Paint rack', size: [2.4, 1.86, .638], model: pigments })
    }
    put('statue', e * 4.266, -5.003)
    put('easel', e * 2.765, -5.016)
    put('easel', e * 3.466, 2.809, -.72 * e)
    put('armchair', e * 1.661, 2.844, -e * 2.776)
  }
  put('boardroom', 2.684, -1.338, turn)
  put('statue', 2.672, .414)
  put('counter', 0, -4.664)
  return m
}
