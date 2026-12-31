import { Euler, Quaternion, Vector3 } from 'three'
import { TAU } from '../../core/math.ts'
import { notice, type WriteSign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import { place, type Site } from '../context.ts'
import { bell } from './bells.ts'
import { councilDesk, lectern } from './carpentry.ts'
import { banner } from './civic.ts'
import { furnish } from './contents.ts'
import { fit, readingChair } from './fittings.ts'
import { Machine } from './machine.ts'
import { council as hall } from './venues.ts'

const gold = 0xe5b357, green = 0x234c49, oak = 0xae6037
const to = place(hall.x, hall.z, hall.ry)

function cupola(s: Site) {
  const at = new Vector3(...to(0, hall.height + 2.465, 1.88))
  const q = new Quaternion(), e = new Euler(0, hall.ry, 0, 'YXZ')
  const hands = [[.542, .084, 43200], [.79, .063, 3600], [.855, .025, 60]] as const
  const ids = hands.map(([length, width], i) => s.goods.of('hall-hand-' + i, b =>
    b.box(width, length + .12, .026, 0, (length - .12) / 2, -.036 + .032 * i,
      i === 2 ? 0xff5847 : 0xffedbc, LOOK.lamp, .004), at.toArray(), hall.ry, true))
  return () => {
    if (s.eye.distanceToSquared(at) > 205 ** 2) return
    const time = 111 * 60 + s.time
    for (const [i, [, , period]] of hands.entries()) {
      e.z = -time / period * TAU
      s.goods.place(ids[i]!, at, q.setFromEuler(e))
    }
  }
}

const proposals = [
  ['Put a bell on every duck', '1 FOR     3 AGAINST', 'The ducks have objected.'],
  ['Give the library a drive-through', '2 FOR     2 AGAINST', 'Tied. Try the front door.'],
  ['Recognise the traffic cone as a hat', '4 FOR     0 AGAINST', 'Carried. One size fits all.'],
  ['Move Mondays to Friday', '3 FOR     1 AGAINST', 'Carried. Enjoy the long weekend.'],
] as const
const welcome = ['PUBLIC COMMENT', 'Please use the microphone']

/** The public can move a motion. Four lights under the screen show the
 * individual votes as they come in. The clerk leaves the result up. */
export function speakersCorner(s: Site, write: WriteSign) {
  const desk = fit(s, hall, 0, -.673, 0, { name: 'Public lectern', size: [1.12, 1.61, .84], model: lectern, mass: 34 })
  const m = new Machine(s, desk, 'Council microphone', 'Speak', [0, .84, .289])
  m.eyeLevel = 1.676
  const light = m.part('live mic', b => b.ball(.021, 0, 0, 0, 0xff5656, LOOK.lamp), 0, 1.596, .177)
  // The voting board is part of the back wall, independent of the
  // lectern. Losing the microphone before the tally aborts the vote.
  const at = [-1.149, -.383, .383, 1.149].map(x => to(x, 1.846, -6.526))
  const votes = [0x76ff99, 0xff5942].map((c, i) => at.map(p => {
    const id = s.goods.of('vote-' + i, b => b.box(.662, .086, .021, 0, 0, 0, c, LOOK.lamp, .012), p, hall.ry, true)
    s.goods.show(id, false)
    return id
  }))
  let turn = 0
  const clear = () => {
    for (const bank of votes) for (const id of bank) s.goods.show(id, false)
    write(welcome)
  }
  m.power(light)
  m.onPowerLoss = clear
  m.resetWith(() => { turn = 0; clear() })
  m.use = guest => {
    const [motion, tally, result] = proposals[turn]!
    const yes = Number(tally[0])
    turn = (turn + 1) % proposals.length
    clear()
    light.show()
    m.play('pick')
    write(['MOTION', motion])
    let count = 0
    m.run(t => {
      if (count < 4 && t > 1.173 + count * .384) {
        s.goods.show(votes[count < yes ? 0 : 1]![count]!, true)
        m.play('tick')
        count++
      }
      if (t < 2.952) return
      light.show(false)
      write([motion, tally])
      m.play('stamp')
      if (s.eye.distanceToSquared(m.at) < 10 ** 2) guest.say(result)
      m.stop('Speak')
    })
  }
  const { onKnock } = desk.spec
  desk.spec.onKnock = (...args) => { onKnock?.(...args); clear() }
  return m
}

export function chamber(s: Site) {
  const v = hall, b = s.scenery, put = furnish(s, v, 1)
  b.at(v.x, 0, v.z, v.ry, () => {
    for (let i = -21; i <= 21; i++) {
      const n = Math.abs(i)
      b.box(.391, 5.269, .176, i * .391, 2.644, -6.799, n % 3 === 1 ? 0xc37c43 : oak, LOOK.wood, 0,
        { ry: i < 0 ? .198 : -.198 })
    }
    b.box(6.072, 1.437, .148, 0, 2.438, -6.633, green, LOOK.enamel, 0)
      .cyl(.877, .877, .174, 0, 4.104, -6.622, gold, LOOK.metal, 32, { rx: Math.PI / 2 })
      .cyl(.784, .784, .053, 0, 4.104, -6.532, green, LOOK.enamel, 32, { rx: Math.PI / 2 })
    // Brass seal, a bridge under three stars.
    for (const e of [-1, 1]) {
      b.box(.093, .841, .061, e * .326, 4.017, -6.484, gold, LOOK.metal, 0)
      b.box(.060, .424, .059, e * .171, 4.261, -6.483, gold, LOOK.metal, 0, { rz: -e * .81 })
      for (const z of [-1.72, 1.51, 4.74]) {
        b.box(.114, 4.831, 2.966, e * 8.436, 2.432, z, 0xbc7f4f, LOOK.wood, 0)
          .box(.188, 1.698, .166, e * 8.362, 2.878, z, 0xffebb7, LOOK.lamp, 0)
      }
    }
    b.box(1.299, .081, .072, 0, 3.936, -6.467, gold, LOOK.metal, 0)
    for (const e of [-1, 0, 1]) b.box(.085, .085, .037, e * .246, 4.648 - Math.abs(e) * .089, -6.478, gold, LOOK.metal, 0, { rz: Math.PI / 4 })
    b.box(2.728, .012, 8.273, 0, .023, 2.813, green, LOOK.matte, 0)
    for (const e of [-1, 1]) b.box(.041, .008, 8.271, e * 1.23, .033, 2.813, gold, LOOK.matte, 0)
  })
  const sign = notice(welcome, 5.877, 1.039, { bg: '#1b363a', ink: '#fff4c2', backlit: true, res: 118 })
  const board = sign.face()
  board.position.set(...to(0, 2.518, -6.549))
  board.rotation.y = v.ry
  s.scene.add(board)
  speakersCorner(s, sign.write)
  fit(s, v, 0, -3.678, 0, { name: 'Council bench', model: councilDesk, size: [7.48, 1.43, 1.08], mass: 174 })
  for (const x of [-2.7, -.9, .9, 2.7]) readingChair(s, v, x, -5.042, 0)
  for (const e of [-1, 1]) {
    for (const z of [1.176, 3.002, 4.828]) for (const x of [2.242, 3.631, 5.02, 6.409]) readingChair(s, v, e * x, z, Math.PI)
    put('monstera', 7.135 * e, -5.67)
    put('cabinet', 7.672 * e, -3.411, -e * Math.PI / 2)
    banner(s, v, e > 0 ? 'CITY OF CLOD' : 'COUNCIL', 3.571, .622, e * 5.228, 3.204, -6.62, '#275550')
  }
  bell(s, v, 3.991, 8.348, 0)
  return cupola(s)
}
