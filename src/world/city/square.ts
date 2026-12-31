import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { bin } from '../props.ts'
import { fingerpost, pillar } from './fingerpost.ts'
import { disc, pad, roses, tree } from './outside.ts'
import { fourInARow } from './playtable.ts'
import { terraces } from './terrace.ts'

export const SQUARE = { x: 344, z: -2.31 }

function directions(s: Site, x: number, z: number) {
  const at = [x, 0, z] as const
  s.goods.of('directions', b => fingerpost(b, false), at, 0, b => fingerpost(b, true))
  s.add({ name: 'Grand Square fingerpost', nature: 'fixed', value: 1860, at, cover: 'street',
    shapes: [{ kind: 'post', r: .158, h: 4.46, at: [0, 2.23, 0] },
      ...[-1, 1, 1, -1].map((e, i) => ({
        kind: 'box' as const, half: [.88, .18, .06] as const, at: [e * .95, 2.45 + i * .395, 0] as const,
      }))] })
  const labels = ['ALDER MARKET', 'LIBRARY', 'PINE PARK', 'WATER TAXI']
  for (const [i, name] of labels.entries()) {
    const left = i === 0 || i === 3
    for (const side of [-1, 1]) {
      const board = sign([name], 1.342, .248, { bg: '#1c4734', ink: '#ffefd1', res: 120 })
      board.position.set(x + (left ? -.908 : .908), 2.45 + i * .395, z + side * .066)
      if (side < 0) board.rotation.y = Math.PI
      s.scene.add(board)
    }
  }
}

function light(s: Site, x: number, z: number) {
  s.goods.of('stone beacon', b => pillar(b, false), [x, 0, z], 0, b => pillar(b, true))
  const post = s.add({ name: 'Grand Square pillar', nature: 'fixed', cover: 'street', value: 780,
    at: [x, 2.4, z], shapes: [{ kind: 'post', r: .283, h: 4.6, at: [0, -.1, 0] },
      { kind: 'post', r: .47, h: .41, at: [0, -2.195, 0] }] })
  s.lamps.push(post)
}

export function grandSquare(s: Site) {
  const { x, z } = SQUARE
  pad(s, x, -.78, 20.5, 18.86, 0xb5654c, .005, LOOK.setts)
  for (const side of [-1, 1]) {
    pad(s, x + side * 9.94, -.78, .19, 18.78, 0xe5bb90, .009, LOOK.setts)
    pad(s, x, -.78 + side * 9.11, 19.86, .19, 0xe5bb90, .009, LOOK.setts)
  }
  for (const [r, color] of [[4.459, 0xe5bb90], [4.234, 0x914b40], [4, 0xcc7354], [2.23, 0xe6a679], [2, 0x9c5141]] as const)
    disc(s, x, z, r, r, color, .014 - r * .001, LOOK.setts)
  terraces(s, x, z)
  for (const side of [-1, 1]) {
    for (const angle of [.359, .674, 1.013, 1.358]) light(s, x + side * Math.sin(angle) * 9.31, z + Math.cos(angle) * 9.31)
    for (const front of [-8.52, 6.17])
      tree(s, { x: x + side * 8.456, z: front }, 'plane', front)
    roses(s, x + side * 4.932, -8.846, 0, side + 1)
    bin(s, [x + side * 7.775, z - 1.873])
  }
  directions(s, x - 5.872, -5.5)
  return fourInARow(s, x, z)
}
