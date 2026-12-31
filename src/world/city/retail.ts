import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import type { Lot } from './blocks.ts'
import type { furnish } from './contents.ts'
import { stereo } from './entertainment.ts'
import { coffeeBar } from './espresso.ts'
import { fit, readingChair } from './fittings.ts'
import { fruitStand, rootStand } from './produce.ts'
import { baker, barista, grocer, oven, produceScale } from './refreshments.ts'
import { listeningPost, recordBin } from './vinyl.ts'

const turn = Math.PI / 2
type Stock = ReturnType<typeof furnish>

function bistroTable(b: Batch, draft: boolean) {
  b.cyl(.46, .46, .055, 0, .776, 0, 0xd6a570, LOOK.wood, 16)
    .cyl(.41, .41, .035, 0, .731, 0, 0x75452e, LOOK.wood, 16)
    .cyl(.051, .075, .73, 0, .368, 0, 0x243743, LOOK.metal, 9)
    .cyl(.251, .297, .058, 0, .032, 0, 0x22323a, LOOK.metal, 12)
  if (draft) return
  b.cyl(.063, .052, .127, 0, .868, -.092, 0xb94d32, LOOK.gloss, 10)
    .cyl(.012, .012, .164, 0, .97, -.092, 0x2c734a, LOOK.matte, 5)
    .ball(.065, 0, 1.064, -.092, 0xffb627, LOOK.matte)
    .box(.191, .005, .118, .08, .808, .117, 0xffedcd, LOOK.matte, 0, { ry: -.29 })
}

function table(s: Site, l: Lot, x: number, z: number) {
  fit(s, l, x, z, 0, { name: 'Café table', model: bistroTable, size: [.92, .805, .92], mass: 16 })
  for (const e of [-1, 1]) readingChair(s, l, x + e * 1.55, z, -e * turn)
}

export function cafe(s: Site, l: Lot, put: Stock) {
  const bakery = l.variant === 0
  if (bakery) {
    baker(s, fit(s, l, -2.04, -1.59, 0, { name: 'Deck oven', model: oven, size: [1.73, 1.32, 1.16], mass: 113 }))
    put('counter', -4.03, -1.61)
    put('mixer', -4.68, -4.37)
    for (let i = 0; i < 4; i++) put('breadrack', -2.87 + i * 1.69, -5.32)
    put('bagels', 4.56, -4.87)
    put('pizzaoven', -5.01, 3.87, turn)
    table(s, l, -3.219, 1.014)
  } else {
    barista(s, fit(s, l, -2.977, -1.54, 0, { name: 'Coffee bar', model: coffeeBar, size: [3.8, 1.54, 1.22], mass: 82 }))
    put('fridge', -4.87, -5.03)
    put('cake', -4.592, 3.708)
    put('counter', -2.07, -5.053)
    put('coffee', 1.58, -5.123)
    put('sacks', 4.31, -5.061)
    table(s, l, -3.29, 1.252)
  }
  table(s, l, 3.374, -1.985)
  table(s, l, 3.374, 2.542)
  put('monstera', 4.955, .27)
  put('armchair', -1.983, 3.81, 2.33)
}

export function records(s: Site, l: Lot, put: Stock) {
  stereo(s, fit(s, l, -2.738, -.96, 0, { name: 'Record player', size: [2.38, 1.22, .95], model: listeningPost, mass: 49 }))
  for (const e of [-1, 1]) {
    for (const z of [-3.775, -1.73, .315, 2.36]) {
      fit(s, l, 5.117 * e, z, -turn * e, { name: 'Record crate', size: [1.9, 1.31, 1.02], model: recordBin })
    }
    put('speaker', 1.514 * e, -5.18)
  }
  put('drums', 0, -4.79)
  put('desk', 2.59, -2.687)
  put('armchair', -2.353, 3.189, -2.725)
  put('sofa', 2.47, 2.569, -2.95)
  put('gramophone', 3.28, -4.97)
}

export function market(s: Site, l: Lot, put: Stock, index: number) {
  grocer(s, fit(s, l, -2.31, 1.95, 0, { name: 'Market scale', size: [1.51, 1.38, 1], model: produceScale }), 2 + index % 2)
  put('counter', -4.24, 2)
  for (const e of [-1, 1]) {
    for (const z of (e < 0 ? [-3.25, -.51] : [-3.25, -.51, 2.23])) {
      const fruit = e > 0 ? z < 0 : z > -1
      fit(s, l, e * 5.079, z, -e * turn, { name: fruit ? 'Orchard fruit' : 'Market vegetables',
        size: [2.33, 1.23, 1.05], model: fruit ? fruitStand : rootStand })
    }
    put('stock', e * 2.874, -5.356)
    put(e > 0 ? 'sacks' : 'cheese', e * 2.045, -.546, -e * turn)
  }
  put('fishcounter', 0, -4.8)
  put('counter', 2.78, 2.82)
}
