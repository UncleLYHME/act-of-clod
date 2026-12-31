import { Vector3 } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { notice, sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import { Four, type Counter } from '../../rules/four.ts'
import type { Site } from '../context.ts'
import { bridgePrint, dropCounter, dropFrame } from './dropframe.ts'
import { Machine } from './machine.ts'

const column = (i: number) => (i - 3) * .6
const level = (i: number) => 1.18 + .39 * i
const face = { bg: '#0b353a', ink: '#fff0cf', res: 148, backlit: true }
const places = [0, 1, 2, 3, 4, 5, 6]

function controls(b: Batch) {
  for (const x of [-1.67, 1.67]) {
    b.box(.285, .111, .632, x, .0555, 0, 0x7a462e, LOOK.wood, .014)
      .box(.194, .86, .36, x, .43, 0, 0xbe8852, LOOK.wood, .017)
      .box(.238, .085, .39, x, .196, 0, 0xc89441, LOOK.metal, .01)
  }
  b.box(4.34, .224, .566, 0, .841, 0, 0x217677, LOOK.enamel, .028)
    .box(4.22, .027, .52, 0, .955, 0, 0xffe9bc, LOOK.enamel, .011)
    .box(4.16, .026, .018, 0, .78, .289, 0xe7a245, LOOK.metal, 0)
  for (const i of places) {
    b.cyl(.166, .19, .082, column(i), 1, 0, 0x124649, LOOK.gloss, 14)
      .cyl(.137, .144, .085, column(i), 1.067, 0, 0xf95c37, LOOK.gloss, 14)
  }
}

/** A separate rail keeps the whole match in sight over the buttons.
 * The numbered columns still line up from the steps. */
export function fourInARow(s: Site, x: number, z: number) {
  const back = z - 4.94
  const at = [x, .018, z] as const
  s.goods.of('play rail', controls, at)
  s.goods.of('play frame', b => dropFrame(b, false), [x, .018, back], 0, b => dropFrame(b, true))
  s.goods.of('bridge print', bridgePrint, [x, .018, back])
  const corner = sign(['GRAND SQUARE'], 3.868, .48, { bg: '#143e47', ink: '#fff0ca', res: 96 })
  corner.position.set(x, 3.207, back - .29)
  corner.rotation.y = Math.PI
  s.scene.add(corner)
  s.add({ name: 'Grand Square scoreboard', nature: 'fixed', at: [x, .018, back], cover: 'street', value: 740,
    shapes: [{ kind: 'box', half: [2.33, 1.815, .36], at: [0, 1.815, 0] }] })
  const panel = s.add({ name: 'Four in a row', onKnock: t => { t.knocked = false }, nature: 'fixed', at, cover: 'street', value: 140,
    shapes: [{ kind: 'box', half: [2.17, .513, .286], at: [0, .513, 0] }] })
  const marquee = notice(['FOUR IN A ROW'], 3.754, .29, face)
  const title = marquee.face()
  title.position.set(x, 3.473, back + .163)
  s.scene.add(title)
  for (const i of places) {
    const num = sign([String(i + 1)], .143, .164, { bg: '#ffbd48', ink: '#143f43', res: 183 })
    num.position.set(x + column(i), .86, back + .366)
    s.scene.add(num)
    const key = sign([String(i + 1)], .16, .157, { bg: '#ed4526', ink: '#fff1d6', res: 183 })
    key.rotation.x = -Math.PI / 2
    key.position.set(x + column(i), 1.133, z)
    s.scene.add(key)
  }
  const game = new Four()
  const rail = places.map(i => new Machine(s, panel, 'Four in a row', 'Drop ' + (i + 1), [column(i), 1.116, 0]))
  const umpire = rail[0]!
  const pieces = new Map<Counter, number>()
  const chips = Array.from({ length: 42 }, (_, i) => {
    const tint = i % 2 ? 0xfcb221 : 0xf14237
    return umpire.part('disc ' + tint, b => dropCounter(b, tint))
  })
  const next = () => {
    marquee.write([game.turns ? 'YOUR TURN    •    RED' : 'FOUR IN A ROW    •    PLAY RED'])
    for (const [i, key] of rail.entries()) key.stop(game.open(i) ? 'Drop ' + (i + 1) : undefined)
  }
  function clear() {
    pieces.clear()
    for (const chip of chips) chip.show(false)
    game.reset()
    next()
  }
  function finish() {
    const { line } = game
    const text = !line ? 'DRAW' : line[0]!.player === 'red' ? 'RED WINS' : 'GOLD WINS'
    marquee.write([text + '    •    PLAY AGAIN?'])
    umpire.play(text === 'RED WINS' ? 'fanfare' : 'toll', .51)
    const winners = line?.map(p => chips[pieces.get(p)!]!)
    for (const button of rail) button.stop('Clear')
    if (winners) umpire.run(t => {
      for (const tile of winners) tile.show(t > 1.62 || t % .52 < .29)
      if (t > 1.62) umpire.stop('Clear')
    }, 'Clear')
  }
  function deal(piece: Counter) {
    const chip = chips[game.turns - 1]!, y = level(piece.row)
    pieces.set(piece, game.turns - 1)
    const left = column(piece.col), slot = back - z + .178
    const drop = Math.sqrt((3.29 - y) / 9)
    let landed = false
    chip.pose(left, 3.29, slot).show()
    umpire.run(t => {
      if (t < drop) {
        chip.pose(left, 3.29 - t * t * 9, slot)
        return
      }
      if (!landed) {
        umpire.play('tick', .71)
        chip.pose(left, y, slot)
        landed = true
      }
      if (t < drop + .31) return
      if (game.finished) finish()
      else if (game.player === 'gold') {
        marquee.write(['GOLD PLAYS'])
        deal(game.drop(game.reply()!)!)
      } else next()
    })
  }
  umpire.resetWith(clear)
  rail.forEach((key, i) => {
    key.watch = new Vector3(x, 2.06, back)
    key.use = () => {
      if (game.finished) return clear()
      const play = game.drop(i)
      if (!play) return
      for (const button of rail) button.stop()
      key.play('ding', .44)
      marquee.write(['RED    •    ' + (i + 1)])
      deal(play)
    }
  })
  return { game, rail }
}
