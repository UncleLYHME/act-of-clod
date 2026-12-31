import { MathUtils } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import type { Lot } from './blocks.ts'
import { fit } from './fittings.ts'
import { Machine } from './machine.ts'
import { flag, mailbox } from './porches.ts'

/** The neighbours leave each other directions to things you can try.
 * A second look at the same card still gives the same invitation. */
const notes = [
  ['Play me at Grand Square. You’re red.', 344, -2],
  ['Crane shift open at Port Excess', 205, 162],
  ['Meet me at the Alder Street bookstall', 248, -32],
  ['Take the water taxi west from the market', 202, -67],
  ['Library books due back on Alder', 632, -32],
  ['Vote at City Hall on Alder', 632, -1],
  ['Pass the quiz at the 15th Precinct', 664, -32],
  ['Please DO touch the art at Alder Gallery', 664, -1],
  ['Save me a seat by Rose Circle', 680, 188],
  ['Five-a-side behind Pine Park School', 904, -97],
  ['Bring crumbs to Pine Park pond', 844, -6],
  ['Drummer wanted at Pine Park', 881, -24],
  ['Open the red valve at the splash pad', 949, -17],
  ['Your turn to ring the school bell', 904, -64],
  ['Meet under the star at Burnside Motor Co.', 776, -131],
] as const

function invitation(l: Lot, index: number) {
  const cost = ([, x, z]: typeof notes[number]) => (l.x - x) ** 2 + (l.z - z) ** 2
  return [...notes].sort((a, b) => cost(a) - cost(b))[index % 4]![0]
}

function postcard(b: Batch) {
  b.box(.254, .01, .15, 0, 0, 0, 0xffefc2, LOOK.matte, 0)
    .box(.042, .002, .048, .09, .006, -.04, 0xd54942, LOOK.paint, 0)
    .box(.003, .002, .12, .004, .006, 0, 0xc99853, LOOK.paint, 0)
  for (const z of [-.037, -.012, .013, .038])
    b.box(.086, .002, .007, -.058, .006, z, 0x335363, LOOK.matte, 0)
  for (const z of [.023, .046])
    b.box(.084, .002, .005, .065, .006, z, 0x87694c, LOOK.matte, 0)
}

export function letterbox(s: Site, l: Lot, right: number, index: number) {
  const paint = (l.variant + index) % 4
  const box = fit(s, l, right, l.path - .484, 0, {
    name: 'Letterbox', size: [.48, 1.39, .54], mass: 19, price: 72, finish: String(paint),
    model: (b, draft) => mailbox(b, draft, paint),
    shapes: [
      { kind: 'box', half: [.076, .493, .076], at: [-.03, -.21, -.03] },
      { kind: 'box', half: [.22, .199, .251], at: [-.03, .49, 0] },
    ],
  })
  const read = 'Read mail'
  const label = 'Postcard'
  const m = new Machine(s, box, label, read, [-.03, 1.158, .274])
  const arm = m.part('mail flag', flag, .202, 1.09, -.07)
  const card = m.part('invitation', postcard)
  const text = invitation(l, index)
  let out = false
  m.resetWith(() => {
    out = false
    m.tip = label
    arm.pose(.202, 1.09, -.07).show()
  })
  m.use = () => {
    const taking = !out
    m.play('paper')
    m.run(time => {
      const u = Math.min(1, time / .58)
      const progress = taking ? u : 1 - u
      const lift = MathUtils.smoothstep(progress, .6, 1)
      arm.pose(.202, 1.09, -.07, 0, -1.39 * MathUtils.smoothstep(progress, .08, .76))
      card.pose(-.03, 1.158 + .089 * lift, .175 + .183 * MathUtils.smoothstep(progress, 0, .63),
        0, 1.15 * lift).show(progress > .01)
      if (u < 1) return
      out = taking
      m.tip = out ? text : label
      m.stop(out ? 'Put back' : read)
    })
  }
  return m
}
