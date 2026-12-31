import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { bell } from './bells.ts'
import { banner } from './civic.ts'
import { furnish } from './contents.ts'
import { fit, readingChair } from './fittings.ts'
import { turntable } from './gallery.ts'
import { Machine } from './machine.ts'
import { studyTable } from './readingroom.ts'
import { classArt, lockers, pupilDesk } from './schoolkit.ts'
import { bookcase } from './stacks.ts'
import { school } from './venues.ts'

const maple = 0xcb8445, white = 0xfff3d8, quarter = Math.PI / 2

function board(b: Batch) {
  b.box(3.75, 1.76, .107, 0, 1.612, 0, maple, LOOK.wood, .013)
    .box(3.592, 1.598, .037, 0, 1.612, .059, 0x1e514a, LOOK.matte, .004)
    .box(3.74, .067, .233, 0, .803, .132, maple, LOOK.wood, .009)
    .box(.22, .079, .112, -.807, .872, .145, 0x392e3c, LOOK.matte, .01)
  for (const e of [-1, 1]) {
    b.box(.127, .91, .117, e * 1.651, .464, 0, maple, LOOK.wood, .014)
      .box(.216, .116, .76, e * 1.651, .058, 0, 0x30393c, LOOK.metal, .018)
    for (let i = 0; i < 5; i++) b.box(.843, .009, .005, e * 1.186, 1.119 + i * .182, .08, 0x7ca899, LOOK.matte, 0)
  }
  b.cyl(.018, .018, .115, .488, .858, .154, white, LOOK.matte, 9, { rz: quarter })
  for (const [x, y, tint] of [[-1.464, 1.907, 0xff7f63], [-1.07, 2.011, white], [1.38, 1.586, 0xffcd56]] as const) {
    b.cyl(.042, .042, .022, x, y, .091, tint, LOOK.gloss, 12, { rx: quarter })
  }
}

function blackboard(s: Site) {
  const frame = fit(s, school, -12.88, -5.634, 0, { name: 'Classroom blackboard', model: board, size: [3.75, 2.496, .76], mass: 44,
    shapes: [{ kind: 'box', half: [1.874, .886, .092], at: [0, .362, .012] },
      ...[-1, 1].map(e => ({ kind: 'box' as const, half: [.105, .439, .362] as const, at: [e * 1.651, -.809, 0] as const }))] })
  const m = new Machine(s, frame, 'Blackboard', 'Draw', [0, 1.132, .095])
  m.eyeLevel = 1.371
  const chalk = m.part('chalk', b => b.cyl(.016, .016, .127, 0, 0, 0, white, LOOK.matte, 9, { rx: quarter }))
  // Strokes are ordered so an interrupted drawing can continue at
  // the last mark. The lines and the hand follow the same path.
  type Stroke = readonly [number, number, number, number]
  const cat: Stroke[] = [
    [-.304, .048, -.343, .265], [-.343, .265, -.154, .14], [-.154, .14, .154, .14],
    [.154, .14, .343, .265], [.343, .265, .304, .048], [.304, .048, .275, -.121],
    [.275, -.121, .151, -.249], [.151, -.249, -.151, -.249], [-.151, -.249, -.275, -.121],
    [-.275, -.121, -.304, .048], [-.162, .024, -.126, -.017], [.162, .024, .126, -.017],
    [-.044, -.053, .044, -.053], [0, -.055, 0, -.12], [0, -.12, -.085, -.164], [0, -.12, .085, -.164],
    [-.216, -.067, -.392, -.026], [-.216, -.111, -.38, -.132], [.216, -.067, .392, -.026], [.216, -.111, .38, -.132],
  ]
  const strokes = cat.map(([x, y, u, v], i) => m.part('cat-' + i,
    b => b.box(Math.hypot(u - x, v - y) + .014, .021, .007, 0, 0, 0, i === 12 ? 0xffaca3 : white,
      LOOK.matte, 0, { rz: Math.atan2(v - y, u - x) }), (x + u) / 2, 1.372 + (y + v) / 2, .082))
  let done = 0
  m.resetWith(() => { done = 0 })
  m.use = () => {
    if (m.verb === 'Erase') {
      m.play('scrub')
      for (const piece of strokes) piece.show(false)
      done = 0
      m.stop('Draw')
      return
    }
    const start = done
    m.tool = chalk.show()
    m.run(t => {
      const n = start + t * 9
      while (done < Math.floor(n) && done < strokes.length) {
        if (done % 5 === 0) m.play('squeak', .19)
        strokes[done++]!.show()
      }
      if (done === strokes.length) return m.stop('Erase')
      const [x, y, u, v] = cat[done]!, f = n - done
      chalk.pose(x + (u - x) * f, 1.372 + y + (v - y) * f, .146)
    })
  }
}

export function classrooms(s: Site) {
  const v = school, b = s.scenery, put = furnish(s, v, 0)
  for (const e of [-1, 1]) {
    const turn = -e * quarter
    b.at(v.x + e * 4.189, e === 1 ? 2.394 : 1.26, v.z + 4.132, turn, () => classArt(b, false), e === 1 ? .82 : 1)
    banner(s, school, e < 0 ? 'ROOM  1   ·   ART' : 'ROOM  2   ·   SCIENCE', 3.04, .47, e * 4.219, 3.133, 0, '#225864', turn)
    for (const i of [0, 1]) fit(s, v, e * 3.933, -5.496 + i * 2.55, turn, { name: 'Lockers', size: [2.48, 1.94, .53], model: lockers, mass: 92 })
    for (const end of [-1, 1]) put('monstera', e * 19.856, end * 6.288)
  }
  bell(s, v, 3.126, 4.211, -quarter)
  blackboard(s)
  for (const x of [-17.39, -14.32, -11.44, -8.37]) for (const z of [-2.692, .582, 3.856]) {
    fit(s, v, x, z, 0, { name: 'School desk', model: pupilDesk, size: [1.16, .798, .68], mass: 14 })
    readingChair(s, v, x, z + 1.197, Math.PI)
  }
  put('desk', -8.333, -5.564)
  put('easel', -17.816, -5.495, .245)
  for (const e of [-1, 1]) bookcase(s, v, -20.418, e * 2.464, quarter, 'low', 2 + e)
  turntable(s, v, 12.88, -4.886, 'Solar system', 2)
  for (const e of [-1, 1]) {
    const x = 12.88 + e * 3.998
    for (const z of [-.777, 4.041]) {
      fit(s, v, x, z, 0, { name: 'Study table', model: studyTable, size: [3.36, .78, 1.3], mass: 49 })
      for (const side of [-1, 1]) for (const end of [-1, 1]) readingChair(s, v, x + end * .84, z + side * 1.653, side > 0 ? Math.PI : 0)
    }
    for (const end of [-1, 1]) bookcase(s, v, x + 1.111 * end, -6.423, 0, 'low', 3 + 2 * e + end)
  }
  for (const z of [-2.464, 0, 2.464]) bookcase(s, v, 20.418, z, -quarter, 'tall', 4 + Math.sign(z))
}
