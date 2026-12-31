import { Vector3 } from 'three'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import { bin } from '../props.ts'
import { lamp } from '../streetlight.ts'
import { LANE } from './avenues.ts'
import { gap, point, type Footprint } from './blocks.ts'
import { marketTent } from './canopy.ts'
import { furnish } from './contents.ts'
import { stereo } from './entertainment.ts'
import { coffeeBar } from './espresso.ts'
import { fit } from './fittings.ts'
import { fernStand } from './nursery.ts'
import { pad, picnic, tree } from './outside.ts'
import { fruitStand, rootStand } from './produce.ts'
import { baker, barista, grocer, oven, produceScale } from './refreshments.ts'
import { potting } from './specialists.ts'
import { bookcase } from './stacks.ts'
import { zebra } from './surfacing.ts'
import { listeningPost, recordBin } from './vinyl.ts'

const stalls = [
  ['PRESS & POUR', 0xb14c33], ['LATE RISERS', 0xb16c1e], ['ORCHARD ROW', 0x457438],
  ['B-SIDE', 0x385d88], ['THE BOOK CART', 0x365352], ['STEM CLUB', 0xad4468],
] as const

const booths = stalls.map((_, i): Footprint => {
  const sin = i < 3 ? 1 : -1
  return { x: 248 - 5.75 * sin, z: -38.5 + (i % 3) * 6.5, cos: 0, sin, w: 4.6, d: 4.6, openAir: true }
})

export function underCanvas(p: Vector3) {
  return p.x > 239 && p.x < 257 && p.z > -41 && p.z < -23 && p.y < 3.94 &&
    booths.some(b => gap(b, p.x, p.z) < 0 && p.y < 2.72 - gap(b, p.x, p.z) * 1.22 / 2.3)
}

function canopy(s: Site, l: Footprint, index: number) {
  const [name, color] = stalls[index]!, yaw = l.sin * Math.PI / 2
  const build = (draft: boolean) => (b: typeof s.scenery) => marketTent(b, draft, color)
  const at = [l.x, 0, l.z] as const
  s.goods.of('canvas' + index, build(false), at, yaw, build(true))
  const corners = [new Vector3(0, 3.94, 0)]
  const shapes: Shape[] = []
  for (const e of [-1, 1]) for (const d of [-1, 1]) {
    corners.push(new Vector3(e * 2.3, 2.68, d * 2.3))
    shapes.push({ kind: 'post', r: .052, h: 2.68, at: [e * 2.12, 1.34, d * 2.12] })
  }
  shapes.push({ kind: 'hull', points: corners })
  s.add({ name: 'Market tent', cover: 'street', nature: 'fixed', value: 140, at, ry: yaw, shapes })
  const label = sign([name], 1.63, .276, { ink: '#fff6e0', bg: '#' + color.toString(16), res: 144 })
  const p = point(l, -1.199, 2.28)
  label.rotation.y = yaw
  label.position.set(p.x, 2.567, p.z)
  s.scene.add(label)
}

// Serve both rows from the central aisle. Behind each counter remains a
// strip for the seller. Everything for sale keeps its usual physics.
function counter(s: Site, l: Footprint, i: number) {
  const put = furnish(s, l, i)
  switch (i) {
    case 0:
      put('sacks', -1.2, -1.51)
      put('coffee', 1.18, -1.57)
      barista(s, fit(s, l, 0, .96, 0, { name: 'Coffee bar', model: coffeeBar, size: [3.8, 1.54, 1.22], mass: 82 }))
      break
    case 1:
      put('bagels', -1.45, .99)
      put('breadrack', -.887, -1.67)
      put('breadrack', .887, -1.67)
      baker(s, fit(s, l, .084, .99, 0, { name: 'Deck oven', model: oven, size: [1.73, 1.32, 1.16], mass: 113 }))
      break
    case 2:
      fit(s, l, -1.365, .146, 1.12, { name: 'Orchard fruit', model: fruitStand, size: [2.33, 1.23, 1.05] })
      fit(s, l, .35, -1.526, 0, { name: 'Market vegetables', model: rootStand, size: [2.33, 1.23, 1.05] })
      grocer(s, fit(s, l, .652, 1.18, 0, { name: 'Market scale', size: [1.51, 1.38, 1], model: produceScale }), 3)
      break
    case 3:
      for (const e of [-1, 1]) {
        put('speaker', e * 1.621, .84)
        fit(s, l, e * 1.039, -1.47, 0, { name: 'Record crate', size: [1.9, 1.31, 1.02], model: recordBin })
      }
      stereo(s, fit(s, l, 0, .94, 0, { name: 'Record player', size: [2.38, 1.22, .95], model: listeningPost, mass: 49 }))
      break
    case 4:
      for (const e of [-1, 1]) {
        bookcase(s, l, e * 1.073, 1.16, -e * .127, 'home', e + 7)
        put('bookpile', e * 1.225, -1.54)
      }
      break
    case 5:
      fit(s, l, .781, -1.455, 0, { name: 'Fern stand', model: fernStand, size: [2.27, 2.1, 1.05] })
      put('flowers', -1.12, -1.46)
      potting(s, l, 0, .95, 1)
  }
}

export function farmersMarket(s: Site) {
  pad(s, 248, -32, 21.4, 21.4, 0xc89d7a, .004, LOOK.setts)
  pad(s, 248, -32, 5.82, 21.4, 0xe2c89f, .006)
  for (const [i, l] of booths.entries()) {
    canopy(s, l, i)
    counter(s, l, i)
  }
  for (const z of [-38.5, -25.5]) picnic(s, 248, z)
  for (const e of [-1, 1]) {
    for (const z of [-40, -32, -24]) tree(s, { x: 248 + e * 9.62, z }, 'maple', z * e)
    for (const z of [-41.32, -22.68]) lamp(s, [248 + e * 2.61, z], 0)
    bin(s, [248 + e * 5.73, -32 + e * 9.72])
  }
  zebra(s.scenery, 232, -35.25, false, LANE)
}
