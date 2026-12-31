import { lots, point, shops, tradeName, type Footprint, type Lot } from './blocks.ts'
import { district } from './areas.ts'
import { venues, type Venue } from './venues.ts'

export type ListingKind =
  | 'house' | 'shop' | 'office' | 'shed'
  | 'library' | 'gallery' | 'school' | 'precinct' | 'council'

export interface Listing {
  name: string
  address: string
  district: string
  tip: string
  kind: ListingKind
  trade: string
  front: { x: number; z: number }
  room: Footprint
}

const shopTips = [
  'Bake rolls in the deck oven',
  'Take a health check at the kiosk',
  'Take a hardback from the shelves',
  'Play a record at the listening station',
  'Brew an espresso at the coffee bar',
  'Grow a flower on the potting bench',
  'Paint the bridge on the easel',
  'Weigh apples on the market scale',
] as const

const venueDetails: Record<Venue['use'], { kind: ListingKind; tip: string; address: string }> = {
  library: { kind: 'library', tip: 'Borrow a book from the stacks', address: '632 Alder' },
  school: { kind: 'school', tip: 'Ring the recess bell', address: '904 Stark' },
  police: { kind: 'precinct', tip: 'Try the seven-question police quiz', address: '664 Alder' },
  council: { kind: 'council', tip: 'Take a vote in the council chamber', address: '633 Alder' },
  gallery: { kind: 'gallery', tip: 'Spin the sculptures on their turntables', address: '665 Alder' },
}

const lotTip = (l: Lot): string => l.use === 'house'
  ? 'Read the postcard in the letterbox'
  : l.use === 'office'
    ? 'Run the photocopier and clear the jam'
    : l.use === 'shed'
      ? 'Start the dispatch belt'
      : shopTips[l.variant]!

const along = (l: Lot): number =>
  (l.x - l.street.x) * l.street.dx + (l.z - l.street.z) * l.street.dz

const side = (l: Lot): number =>
  Math.sign((l.x - l.street.x) * -l.street.dz + (l.z - l.street.z) * l.street.dx) || 1

const usedAddresses = new Set(Object.values(venueDetails).map(v => v.address))
const addresses = new Map<Lot, string>()
const roads = new Map<string, Lot[]>()

for (const l of lots) {
  const road = l.street.name
  const group = roads.get(road)
  if (group) group.push(l)
  else roads.set(road, [l])
}

for (const [road, group] of roads) {
  group.sort((a, b) =>
    a.street.x - b.street.x || a.street.z - b.street.z || along(a) - along(b) ||
    side(a) - side(b) || a.x - b.x || a.z - b.z)
  let odd = 1, even = 2
  for (const l of group) {
    const positive = side(l) > 0
    let n = positive ? odd : even
    while (usedAddresses.has(n + ' ' + road)) n += 2
    if (positive) odd = n + 2
    else even = n + 2
    const value = n + ' ' + road
    addresses.set(l, value)
    usedAddresses.add(value)
  }
}

const door = (r: Footprint, offset: number): { x: number; z: number } =>
  point(r, 0, r.d / 2 + offset)

const lotListing = (l: Lot): Listing => ({
  name: tradeName(l),
  address: addresses.get(l)!,
  district: district(l.x, l.z),
  tip: lotTip(l),
  kind: l.use,
  trade: l.use === 'shop' ? shops[l.variant]! : l.use,
  front: door(l, l.use === 'shed' ? .65 : .4),
  room: l,
})

const venueListing = (v: Venue): Listing => {
  const details = venueDetails[v.use]
  return {
    name: v.name,
    address: details.address,
    district: district(v.x, v.z),
    tip: details.tip,
    kind: details.kind,
    trade: v.use,
    front: door(v, .4),
    room: v,
  }
}

export const listings: Listing[] = [
  ...lots.map(lotListing),
  ...venues.map(venueListing),
]
