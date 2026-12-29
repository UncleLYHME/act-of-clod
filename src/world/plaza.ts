import { MOTORS } from './cars/motors.ts'
import type { Thing, ThingSpec } from '../physics/thing.ts'
import type { Site } from './context.ts'
import type { Carts } from './franks.ts'
import { KERB } from './ground.ts'
import { bouncyCastle } from './inflatables.ts'
import { picket } from './people.ts'
import { piggy } from './piggy.ts'
import { bench, bin, cafeSet, fruitStall, melon, postbox, sodaMachine, tree } from './props.ts'
import { board } from './signage.ts'
import { lamp } from './streetlight.ts'
import { carSpec, fireworksVan, vanSpec } from './vehicles.ts'

const E = Math.PI / 2, W = -Math.PI / 2

export function* plaza(s: Site, carts: Carts, park: (spec: ThingSpec) => Thing): Generator<void, Thing[]> {
  piggy(s)
  fireworksVan(s, [11.5, KERB, -48.5], -0.7)
  yield
  for (const [x, z, c] of [[-29, -46, 0], [-29.5, -51, 1], [-25.6, -48.4, 0], [-29, -56.5, 1]] as const) cafeSet(s, [x, z, x * 0.7 + z], c ? [0xd9583f, 0xf5ead2] : [0x3f8f8a, 0xf5ead2])
  for (const [x, z] of [[28.5, -47], [27.8, -52.5]] as const) cafeSet(s, [x, z, z], [0xe8b23c, 0xf5ead2])
  fruitStall(s, [19, -60, W], 0xcf3a2f, 'Apple a Day')
  fruitStall(s, [19, -65, W], 0xe0a03c, 'Low-Hanging Fruit')
  fruitStall(s, [19, -70, W], 0x8f5fa5, 'Sour Grapes')
  for (let i = 0; i < 9; i++) melon(s, [15.4 + (i % 3) * 0.52, -73.2 + Math.floor(i / 3) * 0.52], KERB + 0.26)
  for (let i = 0; i < 4; i++) melon(s, [15.66 + (i % 2) * 0.52, -72.94 + Math.floor(i / 2) * 0.52], KERB + 0.64)
  yield
  carts.add(s, [-12, -46, 0.4])
  bouncyCastle(s)
  for (const [x, z] of [[-15, -71], [10, -74], [-13, -88], [12, -89], [-32, -64.5], [32, -65], [-26, -92], [32, -92]] as const) tree(s, [x, z], 1.15)
  yield
  for (const [x, z] of [[-8, -50], [8, -53], [-13.4, -77], [8.5, -78], [-22, -80], [27, -74]] as const) lamp(s, [x, z])
  for (const [x, z, ry] of [[-7.6, -58, E], [7.6, -58, W], [7.6, -66, W], [0, -70.5, Math.PI]] as const) bench(s, [x, z, ry])
  for (const [x, z] of [[-9, -54], [9.4, -69], [-24, -61], [24, -57]] as const) bin(s, [x, z])
  sodaMachine(s, [-33.6, -64, E])
  sodaMachine(s, [33.6, -65, W])
  postbox(s, [-6, -43])
  park(vanSpec([-14, KERB, -80], 1.1, { name: 'Outside broadcast van', color: 0xe8e0d0, band: 0xcf3a2f, value: 1900, motor: MOTORS.broadcast }))
  park(carSpec([7, KERB, -85], -.13, 0xe8b23c, true))
  const skittles = picket(s, -8, -75)
  board(s, { name: 'Strike notice', lines: ['ON STRIKE', 'WE WANT BETTER ODDS'], w: 4.4, h: 1.2, bg: '#f2c23a', ink: '#24345c', at: [-8, 2.1, -81.4], legs: 1.2 })
  return skittles
}
