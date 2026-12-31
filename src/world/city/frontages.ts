import type { Site } from '../context.ts'
import { bench } from '../props.ts'
import { bistro } from './bistro.ts'
import { point, type Lot } from './blocks.ts'
import { fit, readingChair } from './fittings.ts'
import { bikes, roses, tree } from './outside.ts'
import { border } from './porches.ts'
import { letterbox } from './post.ts'
import { handTruck, skid } from './skids.ts'

const fences = ['Picket fence', 'Rose hedge', 'Split rail']
const loads = ['Timber pallet', 'Parcels', 'Cable drums']

function garden(s: Site, l: Lot, i: number, side: number) {
  letterbox(s, l, side * 1.663, i)
  const style = (i + l.variant) % 3
  if (i % 5 !== 2) {
    const thick = style === 1 ? .55 : .139, high = style === 2 ? .73 : .813
    fit(s, l, -side * 2.829, l.path - .47, 0, {
      name: fences[style]!, model: (b, d) => border(b, d, style),
      mass: style === 1 ? 86 : 35, price: 114, size: [3.22, high, thick],
    })
  }
  // The front walk is 1.8 m across. Keep both the crown and the
  // flower bed to one side of the gate, including on the diagonals.
  const z = 4 + (l.path - 4) * .532
  const x = side * (i % 3 ? -2.95 : 2.95)
  const p = point(l, x, z)
  if (i % 6 === 3 && l.path > 9) {
    bench(s, [p.x, p.z, l.ry])
  } else {
    const kind = (i + l.variant) % 5
    tree(s, p, kind < 2 ? 'cherry' : kind === 2 ? 'fir' : 'maple', l.ry + .92 * i, .86)
  }
  if (l.path > 9.46 && i % 3 !== 0) {
    const other = point(l, -x, z - .24)
    roses(s, other.x, other.z, l.ry + Math.PI / 2, l.variant)
  }
}

function patio(s: Site, l: Lot, right: number, style: number) {
  const z = 7.492
  fit(s, l, right, z, 0, {
    name: 'Café table', model: (b, d) => bistro(b, d, style), finish: String(style),
    size: [2.08, 2.6, 2.08], mass: 38, price: 210,
    shapes: [
      { kind: 'post', r: .31, h: .08, at: [0, -1.26, 0] },
      { kind: 'post', r: .06, h: 2.39, at: [0, -.1, 0] },
      { kind: 'post', r: .46, h: .074, at: [0, -.557, 0] },
      { kind: 'post', r: 1.021, h: .29, at: [0, 1.024, 0] },
    ],
  })
  for (const e of [-1, 1]) {
    const chair = readingChair(s, l, right + 1.154 * e, z, -1.108 * e)
    chair.entryYaw = l.ry
  }
}

function delivery(s: Site, l: Lot, i: number, side: number) {
  // The 4.5 m loading door is open to vehicles. Stock waits clear of
  // the paint, with space for a van to draw up or reverse through.
  const type = [0, 1, 2, 1, 1, 2][l.variant]!
  const load = (x: number, z: number) => fit(s, l, x * side, z, .04 * side, {
    name: loads[type]!, size: [1.65, 1.31, 1.25], mass: type === 1 ? 53 : 172,
    model: (b, d) => skid(b, d, type),
  })
  load(4.12, 7.22)
  if (i % 3) load(5.96, 7.22)
  if (i % 2) load(-5.38, 8.31)
  fit(s, l, side * 4.91, 8.79, side * .27, {
    name: 'Sack truck', size: [.62, 1.2, .62], mass: 11, model: handTruck,
  })
}

export function frontage(s: Site, l: Lot, i: number) {
  const side = (l.variant + i) % 2 ? 1 : -1
  if (l.use === 'house') return garden(s, l, i, side)
  if (l.use === 'shed') return delivery(s, l, i, side)
  const shop = l.use === 'shop', v = l.variant
  const x = side * (shop ? 3.82 : 4.97)
  const z = shop ? 7.34 : 7.85
  const a = point(l, x, z), b = point(l, -x, z)
  if (shop && (v === 4 || v === 0)) {
    patio(s, l, x, v === 4 ? 1 : 0)
    if (!(i % 3)) return patio(s, l, -x, 2)
  } else if (shop && v === 5) {
    roses(s, a.x, a.z, l.ry, i)
  } else if (i % 2 && v !== 2) {
    bikes(s, a.x, a.z, l.ry)
  } else {
    bench(s, [a.x, a.z, l.ry])
  }
  if (i % 4 === 1 && v !== 5) bikes(s, b.x, b.z, l.ry)
  else roses(s, b.x, b.z, l.ry, v + 1)
}
