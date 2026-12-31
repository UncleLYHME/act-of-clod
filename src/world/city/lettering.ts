import { Group } from 'three'
import { prototype } from '../../gfx/batch.ts'
import type { Trade } from '../../gfx/emblems.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import { place, type Site } from '../context.ts'
import { address, type Lot } from './blocks.ts'

const enamel = ['#973c30', '#185e4c', '#273458', '#312439', '#633629', '#2c654b', '#2a5596', '#215038']
const marks: (Trade | undefined)[] = ['bread', undefined, 'books', undefined, 'coffee', 'plants', undefined, 'bags']
const shops = [
  ['Rye & Error', 'Late Risers', 'Daily Bread'],
  ['Second Opinion', 'Lozenge & Co', 'Pine Pharmacy'],
  ['Dust Jacket Books', 'Well Read', 'Shelf Life'],
  ['Scuff Records', 'Vinyl Verdict', 'B-Side'],
  ['Spill the Beans', 'Grounds for Appeal', 'Double Shot'],
  ['Stems & Conditions', 'Wild Bunch', 'Late Bloomers'],
  ['Wet Paint', 'Mixed Media', 'Brush Off'],
  ['Small Change', 'Odds & Ends', 'Good Produce'],
] as const

export function tradeName(l: Lot) {
  if (l.use !== 'shop') return address(l)
  const names = shops[l.variant]!
  return names[Math.abs(Math.round(l.x * 2 + l.z)) % names.length]!
}

/** The shared sign atlas takes care of legibility in a drive-by.
 * The lettering, gilded rails and steel back come off together. */
export function lettering(s: Site, l: Lot, index: number) {
  const { variant: v, ry, x, z, use } = l, front = place(x, z, ry)
  const works = use === 'shed', office = use === 'office', shop = use === 'shop'
  const width = works ? 4.38 : office ? 7.46 : 6.85
  const h = works ? .78 : office ? .82 : .69
  const name = tradeName(l), bg = works ? '#22374a' : enamel[v]!
  const group = new Group(), board = prototype('high-street-' + use, b => {
    b.box(width + .12, h + .11, .128, 0, 0, 0, 0x302d3c, LOOK.metal, .024)
    for (const e of [-1, 1]) b.box(width + .09, .039, .158, 0, e * (h / 2 + .016), .004, 0xe0ad59, LOOK.metal, 0)
  })
  const letters = sign([name.toUpperCase()], width, h, { bg, ink: '#fff3cf', trade: shop ? marks[v] : undefined,
    backlit: !works, border: '#f6be66', res: 66 })
  letters.position.z = .069
  group.add(board, letters)
  const at = works ? front(0, 4.7, 6.286) : office ? front(0, 3.39, 6.451) : front(0, 3.826, 6.285)
  s.add({
    name: name + ' sign', nature: 'bolted', cover: 'building', value: 380, at, ry, grip: 74, mass: 20,
    tally: { what: 'signs', id: -2500 - index }, object: group,
    shapes: [{ kind: 'box', half: [width / 2 + .06, h / 2 + .055, .069] }],
    debris: { bit: 'crumb', color: [0x302d3c, 0xffdf93], n: 11 },
  })
  // A second copy faces customers at the till.
  if (works) return
  const till = sign([name.toUpperCase()], 5.48, .55, { bg, ink: '#fff3cf', res: 52 })
  till.position.set(...front(0, 3.116, -5.693))
  till.rotation.y = ry
  s.scene.add(till)
}
