import { LOOK } from '../gfx/surface.ts'
import { place } from './context.ts'
import type { BuildingSpec } from './specs.ts'

const E = Math.PI / 2, W = -Math.PI / 2

const BUILDINGS: readonly BuildingSpec[] = [
  { name: 'Clod Mutual HQ', x: 0, z: 47, ry: Math.PI, w: 18, d: 17, h: 15, color: 0xc77f5f, trim: 0xf0e0c0, look: LOOK.brick, roof: 'bare', tenants: 'offices', need: 0 },
  { name: '1 Excess Avenue', x: -9, z: 38, ry: E, w: 16, d: 14, h: 17.5, color: 0xb9553f, trim: 0xefdcb8, look: LOOK.brick, roof: 'flat', tenants: 'flats', need: 0.6, shop: { name: 'Slice of Life', color: 0x3f7f5a, awning: [0xcf3a2f, 0xf5ead2], signBg: '#23553c', signInk: '#ffe9c4', goods: 'pizza' } },
  { name: '3 Excess Avenue', x: -9, z: 22, ry: E, w: 15.8, d: 14, h: 13.6, color: 0xe0b45f, trim: 0xf7ecd2, look: LOOK.plaster, roof: 'mansard', tenants: 'flats', need: 0.62, shop: { name: 'Crumbs', color: 0xa8483f, awning: [0xe8a53c, 0xf5ead2], signBg: '#7d2b26', signInk: '#ffe0a8', goods: 'bread' } },
  { name: '5 Excess Avenue', x: -9, z: 5.2, ry: E, w: 17.4, d: 14, h: 10.4, color: 0x9f6f6a, trim: 0xe5d2b5, look: LOOK.brick, roof: 'flat', tenants: 'flats', need: 0.8, shop: { name: 'Plot Holes Books', color: 0x2f5f7f, awning: [0x3f7f9f, 0xf0e6d2], signBg: '#1f3f5a', signInk: '#ffe9c4', goods: 'books' } },
  { name: '2 Excess Avenue', x: 9, z: 38.5, ry: W, w: 16, d: 14, h: 13.6, color: 0x6fa59a, trim: 0xf5ead2, look: LOOK.plaster, roof: 'mansard', tenants: 'flats', need: 0.62, shop: { name: 'Suits You', color: 0x4a3f6a, awning: [0x6f5f9a, 0xf0e6d2], signBg: '#33294f', signInk: '#ffd98a', goods: 'suits' } },
  { name: '4 Excess Avenue', x: 9, z: 22.4, ry: W, w: 16, d: 14, h: 18, color: 0xc9694a, trim: 0xf0dcb8, look: LOOK.brick, roof: 'flat', tenants: 'offices', need: 0.6, shop: { name: 'Plaice Holder', color: 0x2f7f8a, awning: [0x4fa5b0, 0xf5ead2], signBg: '#1d525a', signInk: '#ffe9c4', goods: 'fish' } },
  { name: '6 Excess Avenue', x: 9, z: 5.2, ry: W, w: 17.6, d: 14, h: 14, color: 0xd98f6a, trim: 0xf7ecd2, look: LOOK.plaster, roof: 'mansard', tenants: 'flats', need: 0.7, shop: { name: 'Root Cause', color: 0x5f7f3f, awning: [0x7fa04a, 0xf5ead2], openBay: true, signBg: '#3c5426', signInk: '#ffe9c4', goods: 'plants' } },
  { name: 'Plaza West', x: -36, z: -52, ry: E, w: 22, d: 13, h: 17, color: 0xd9a06a, trim: 0xf7ecd2, look: LOOK.plaster, roof: 'mansard', tenants: 'offices', need: 0.62, shop: { name: 'Bean Counter', color: 0x6a3f2a, awning: [0xb8713a, 0xf5ead2], signBg: '#4a2a1a', signInk: '#ffd98a', goods: 'coffee' } },
  { name: 'Plaza Mansions', x: -36, z: -76, ry: E, w: 24, d: 13, h: 23, color: 0xb9655a, trim: 0xefdcb8, look: LOOK.brick, roof: 'flat', tenants: 'flats', need: 0.66, shop: { name: 'Second Hand Shoes', color: 0x3f6f5a, awning: [0xd9583f, 0xf5ead2], signBg: '#274838', signInk: '#ffe9c4', goods: 'shoes' } },
  { name: 'Plaza East', x: 36, z: -53, ry: W, w: 24, d: 13, h: 20.6, color: 0x7f8fa5, trim: 0xf0e2c5, look: LOOK.plaster, roof: 'flat', tenants: 'offices', need: 0.62, shop: { name: 'Fork It', color: 0xb8432f, awning: [0xcf4a3f, 0xf5ead2], signBg: '#7a231a', signInk: '#ffe9c4', goods: 'dinner' } },
  { name: 'The Old Bank', x: 36, z: -77, ry: W, w: 22, d: 13, h: 14, color: 0xd9c49a, trim: 0xf7ecd2, look: LOOK.plaster, roof: 'mansard', tenants: 'bank', need: 0.6 },
  { name: 'Town Hall, west wing', x: -21, z: -97, ry: 0, w: 27, d: 13, h: 14, color: 0xe0c08a, trim: 0xf7ecd2, look: LOOK.plaster, roof: 'mansard', tenants: 'council', need: 0.6 },
  { name: 'Town Hall, east wing', x: 21, z: -97, ry: 0, w: 27, d: 13, h: 14, color: 0xe0c08a, trim: 0xf7ecd2, look: LOOK.plaster, roof: 'mansard', tenants: 'council', need: 0.6 },
]

/** Behind the office and round the corners. Nobody was meant to come this way. */
const BACK: readonly BuildingSpec[] = [
  { name: '1 Backlash Lane', x: -15.6, z: 70.6, ry: Math.PI, w: 15, d: 12, h: 13.6, color: 0xb9655a, trim: 0xefdcb8, look: LOOK.brick, roof: 'mansard', tenants: 'flats', need: 0.7, detached: true, shop: { name: 'Rear End Repairs', color: 0x3f6f5a, awning: [0xd9583f, 0xf5ead2], signBg: '#274838', signInk: '#ffe9c4', goods: 'tyres' } },
  { name: '3 Backlash Lane', x: 0, z: 70.6, ry: Math.PI, w: 15.6, d: 12, h: 20.8, color: 0x7f8fa5, trim: 0xf0e2c5, look: LOOK.plaster, roof: 'flat', tenants: 'offices', need: 0.7, detached: true, shop: { name: 'Second Thoughts', color: 0x6a3f2a, awning: [0xb8713a, 0xf5ead2], signBg: '#4a2a1a', signInk: '#ffd98a', goods: 'antiques' } },
  { name: '5 Backlash Lane', x: 15.6, z: 70.6, ry: Math.PI, w: 15, d: 12, h: 13.6, color: 0xe0b45f, trim: 0xf7ecd2, look: LOOK.plaster, roof: 'mansard', tenants: 'hotel', need: 0.7, detached: true },
  { name: 'Side Hustle', x: -16.4, z: 64, ry: 0, w: 13, d: 14, h: 10.4, color: 0x6fa59a, trim: 0xf5ead2, look: LOOK.plaster, roof: 'flat', tenants: 'flats', need: 0.75, detached: true },
  { name: 'Side Effects', x: 16.4, z: 64, ry: 0, w: 13, d: 14, h: 10.4, color: 0xc9694a, trim: 0xf0dcb8, look: LOOK.brick, roof: 'flat', tenants: 'offices', need: 0.75, detached: true },
  { name: 'The Dog and Claim', x: -35, z: -1.4, ry: Math.PI, w: 16, d: 12, h: 10.4, color: 0x9f6f6a, trim: 0xe5d2b5, look: LOOK.brick, roof: 'mansard', tenants: 'hotel', need: 0.75, detached: true, shop: { name: 'The Dog and Claim', color: 0x2f5f4a, awning: [0x3f7f5a, 0xf0e6d2], signBg: '#1f3f2f', signInk: '#ffd98a', goods: 'pub' } },
  { name: 'Crossing Mansions', x: 35, z: -1.4, ry: Math.PI, w: 16, d: 12, h: 13.6, color: 0xd9a06a, trim: 0xf7ecd2, look: LOOK.plaster, roof: 'flat', tenants: 'flats', need: 0.75, detached: true, shop: { name: 'Knock Off Shop', color: 0x4a3f6a, awning: [0x6f5f9a, 0xf0e6d2], signBg: '#33294f', signInk: '#ffd98a', goods: 'bags' } },
]

/** Condemned, one either side of the crossing, and still taking bookings. */
const CONDEMNED: readonly BuildingSpec[] = [
  { name: 'Hotel Precarious', x: 33.5, z: -14.4, ry: 0, w: 15, d: 12, h: 24, color: 0xc9705a, trim: 0xf5e2c0, look: LOOK.brick, roof: 'flat', tenants: 'hotel', need: 0.94, detached: true },
  { name: 'Flatpack Court', x: -33.5, z: -14.4, ry: 0, w: 15, d: 12, h: 20.8, color: 0x8fa9a0, trim: 0xf0e6d2, look: LOOK.plaster, roof: 'flat', tenants: 'flats', need: 0.94, detached: true },
  { name: 'Regional head office', x: -16, z: -14.2, ry: 0, w: 14, d: 23.8, h: 8.4, color: 0xc9a08a, trim: 0xefe0c4, look: LOOK.plaster, roof: 'none', tenants: 'offices', need: 0, detached: true },
  { name: 'Regional head office', x: -16, z: -14.2, ry: 0, w: 14, d: 23.8, h: 23, base: 13, color: 0xc9a08a, trim: 0xefe0c4, look: LOOK.plaster, roof: 'flat', tenants: 'offices', need: 0, detached: true },
  { name: 'Glazed & Confused', x: 9.2, z: -26.1, ry: W, w: 23.8, d: 14, h: 6.2, color: 0xe89aa8, trim: 0xf5e2c2, look: LOOK.plaster, roof: 'none', tenants: 'flats', need: 0, detached: true, cover: 'food', shop: { name: 'Glazed & Confused', color: 0xe89aa8, awning: [0xe89aa8, 0xf5ead2], signBg: '#7a2f3f', signInk: '#ffe9c4', goods: 'doughnuts' } },
]

/** Ends that are up against another building get no windows. */
const neighbours = (list: readonly BuildingSpec[]): BuildingSpec[] => list.map((b) => ({ ...b, blind: ([-1, 1] as const).filter((e) => {
  const [x, , z] = place(b.x, b.z, b.ry)(e * (b.w / 2 + 0.6), 0, -3)
  return list.some((o) => {
    if (o === b) return false
    const dx = x - o.x, dz = z - o.z, lx = dx * Math.cos(o.ry) - dz * Math.sin(o.ry), lz = dx * Math.sin(o.ry) + dz * Math.cos(o.ry)
    return Math.abs(lx) < o.w / 2 && lz < 0 && lz > -o.d
  })
}) }))

export const PLANS: readonly BuildingSpec[] = neighbours([...BUILDINGS, ...BACK, ...CONDEMNED])

/** Stable directory order, north to south. The tower over the regional office shares its entrance. */
const streets = PLANS.filter(s => !s.base).sort((a, b) => a.z - b.z || a.x - b.x)
export const fieldNumber = (spec: BuildingSpec): number => streets.indexOf(spec) + 1
