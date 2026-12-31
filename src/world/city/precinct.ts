import type { Batch } from '../../gfx/batch.ts'
import { notice, type WriteSign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import { place, type Site } from '../context.ts'
import { banner } from './civic.ts'
import { furnish } from './contents.ts'
import { fit, readingChair } from './fittings.ts'
import { Machine } from './machine.ts'
import { lockers } from './schoolkit.ts'
import { police } from './venues.ts'

const navy = 0x183659, blue = 0x23719b, white = 0xf0eee3, gold = 0xffbf46, steel = 0x536474
const to = place(police.x, police.z, police.ry)
const questions = [
  ['Three bridges cross the river.', true, 'All three have footways.'],
  ['Nitrous fills up at the pump.', false, 'Refill at Clod Customs.'],
  ['The piano has right of way.', false, 'Keep clear of falling pianos.'],
  ['The library is on Alder Street.', true, 'Just across 15th.'],
  ['A book can be a projectile.', true, 'Mind the hardbacks.'],
  ['Every driver stops for a duck.', false, 'A crossing is no guarantee.'],
  ['The city has its own bell.', true, 'Try ringing it at City Hall.'],
] as const

function buttons(b: Batch) {
  b.box(2.377, .09, .816, 0, .045, 0, steel, LOOK.metal, .01)
    .box(2.175, .967, .55, 0, .563, 0, navy, LOOK.enamel, .026)
    .box(2.461, .086, .805, 0, 1.064, 0, blue, LOOK.enamel, .02)
    .box(.426, .012, .085, 0, 1.107, -.166, navy, LOOK.matte, .006)
  for (const e of [-1, 1]) {
    const x = e * .673
    b.cyl(.164, .178, .042, x, 1.128, .226, steel, LOOK.metal, 16)
      .cyl(.141, .141, .052, x, 1.174, .226, e < 0 ? 0x009970 : 0xe14334, LOOK.gloss, 16)
    if (e > 0) {
      for (const side of [-1, 1]) b.box(.194, .008, .037, x, 1.201, .226, white, LOOK.lamp, 0, { ry: .785 * side })
    } else {
      b.box(.101, .008, .036, x - .046, 1.201, .256, white, LOOK.lamp, 0, { ry: -.785 })
        .box(.17, .008, .036, x + .031, 1.201, .22, white, LOOK.lamp, 0, { ry: .941 })
    }
  }
}

function badge(b: Batch) {
  b.cyl(.027, .027, .19, 0, -.131, 0, steel, LOOK.metal, 10)
  b.cyl(.182, .182, .028, 0, 0, 0, gold, LOOK.metal, 20, { rx: Math.PI / 2 })
    .cyl(.157, .157, .031, 0, 0, .004, navy, LOOK.enamel, 20, { rx: Math.PI / 2 })
  for (let i = 0; i < 5; ++i) {
    const a = i * Math.PI * .4
    b.cyl(.006, .077, .136, .063 * Math.sin(a), .063 * Math.cos(a), .022, gold, LOOK.lamp, 4, { rz: -a })
  }
}

/** Both switches share a console. While the clerk grades a question
 * neither switch offers a second guess. */
export function cadetTest(s: Site, write: WriteSign) {
  const at = to(0, .018, -3.216)
  s.goods.of('quiz', buttons, at, police.ry)
  const thing = s.add({ name: 'Cadet test', cover: 'contents', value: 230, at, ry: police.ry, nature: 'fixed',
    shapes: [{ kind: 'box', half: [1.23, .559, .414], at: [0, .559, 0] }] })
  const switches = [-1, 1].map(e => new Machine(s, thing, 'Cadet test', e < 0 ? 'True' : 'False', [e * .673, 1.204, .226]))
  const prize = switches[1]!.part('cadet badge', badge, 0, 1.33, -.166)
  let n = 0, score = 0
  const offer = () => {
    switches[0]!.stop('True')
    switches[1]!.stop('False')
    write(['CADET TEST     ' + (n + 1) + ' / ' + questions.length, questions[n]![0], 'TRUE             FALSE'])
  }
  switches[1]!.resetWith(() => { n = score = 0; offer() })
  switches.forEach((m, i) => {
    m.eyeLevel = 1.624
    m.use = () => {
      const [, answer, reason] = questions[n]!, correct = answer === (i === 0)
      for (const button of switches) button.stop()
      if (correct) score++
      write([correct ? 'CORRECT' : 'WRONG', reason, score + ' out of ' + ++n])
      m.play(correct ? 'ding' : 'denied', .54)
      const finished = n === questions.length
      m.run(t => {
        if (finished && t > 1.754 && n) {
          const success = score >= 5
          if (success) prize.show()
          write([success ? 'BADGE EARNED' : 'TRY AGAIN', score + ' out of ' + questions.length, 'Next test shortly'])
          m.play(success ? 'fanfare' : 'stamp', .54)
          n = score = 0
        }
        if (t > (finished ? 5.434 : 1.685)) offer()
      })
    }
  })
  return switches
}

function evidence(b: Batch, draft: boolean) {
  b.box(2.145, 2.548, .035, 0, 1.274, -.292, navy, LOOK.metal, 0)
  for (const e of [-1, 1]) {
    b.box(.072, 2.548, .619, e * 1.069, 1.274, 0, steel, LOOK.metal, .01)
  }
  for (let row = 0; row <= 4; ++row) {
    const y = .093 + row * .606
    b.box(2.127, .071, .633, 0, y, 0, steel, LOOK.metal, .01)
    if (row === 4) break
    for (const i of [-1, 0, 1]) {
      const x = .662 * i
      b.box(.589, .361, .502, x, y + .218, .044, row % 2 ? 0xbca885 : 0xd3cdb6, LOOK.matte, .012)
      if (!draft) b.box(.627, .091, .541, x, y + .411, .048, white, LOOK.matte, .012)
        .box(.279, .132, .009, x, y + .202, .301, white, LOOK.matte, 0)
        .box(.1, .368, .01, x + .199, y + .242, .32, gold, LOOK.matte, 0)
        .box(.229, .023, .014, x, y + .236, .31, navy, LOOK.matte, 0)
    }
  }
}

export function precinct(s: Site) {
  const b = s.scenery, v = police, put = furnish(s, police, 2)
  b.at(v.x, 0, v.z, v.ry, () => {
    for (let i = -26; i <= 26; i++) {
      b.box(.305, 4.174, .093, i * .319, 2.087, -7.317, i % 3 === 1 ? 0xba7743 : 0xd69659, LOOK.wood, 0)
    }
    b.box(16.855, .698, .077, 0, 3.422, -7.232, navy, LOOK.paint, 0)
      .box(16.855, .059, .102, 0, 3.044, -7.232, blue, LOOK.paint, 0)
      .box(5.25, 2.164, .198, 0, 1.891, -7.137, navy, LOOK.enamel, .034)
      .box(3.93, .013, 10.486, 0, .023, 1.871, 0x596f7b, LOOK.matte, 0)
    for (const e of [-1, 1]) {
      const x = 5.644 * e
      b.cyl(.856, .856, .121, x, 2.162, -7.205, navy, LOOK.enamel, 28, { rx: Math.PI / 2 })
        .ring(.722, .031, x, 2.162, -7.132, gold, LOOK.metal, {}, 30)
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * .4
        b.cyl(.02, .299, .59, x + .303 * Math.sin(a), 2.162 + .303 * Math.cos(a), -7.101, gold, LOOK.metal, 4, { rz: -a })
      }
    }
  })
  banner(s, v, '15TH PRECINCT', 5.41, .567, 0, 3.427, -7.175, '#183659')
  const display = notice(['CADET TEST'], 5.018, 1.944, { bg: '#12273b', ink: '#f9f1ce', res: 126, backlit: true })
  const panel = display.face()
  panel.position.set(...to(0, 1.892, -7.025))
  s.scene.add(panel)
  cadetTest(s, display.write)
  for (const e of [-1, 1]) {
    fit(s, police, -7.868, -3.652 + e * 1.277, Math.PI / 2, { name: 'Duty lockers', model: lockers, size: [2.48, 1.94, .53], mass: 86 })
    fit(s, police, 7.749, -3.652 + e * 1.159, -Math.PI / 2, { name: 'Evidence', model: evidence, size: [2.21, 2.548, .636], mass: 48 })
    put('desk', e * 4.741, -3.627)
    readingChair(s, police, e * 4.741, -4.921, 0)
    put('counter', e * 4.736, -.283)
    for (const x of [3.262, 4.663, 6.064]) readingChair(s, police, e * x, 4.627, Math.PI)
    put('monstera', e * 7.374, 6.281)
  }
}
