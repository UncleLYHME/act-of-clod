import type { Act } from '../../life/acts.ts'
import type { Order } from '../../life/looks.ts'
import type { TimeId } from '../../rules/conditions.ts'
import { lots, point, type Lot, type Point } from './blocks.ts'

interface Spot extends Point { yaw: number; act: Act }
export interface Post {
  name: string
  stops: readonly Spot[]
  dress: Order
  hours: 'late' | 'day' | 'home' | 'outside' | 'always'
  civic?: boolean
}

type Step = readonly [x: number, z: number, act: Act, heading?: number]
const q = Math.PI / 2
const office = { wear: 'office' } as const
const apron = { garment: 'apron', hat: 'none' } as const
const highVis = { garment: 'hivis', hat: 'hard' } as const
const uniform = { hat: 'police', coat: 0x304572, legs: 0x27314b } as const
const book = { ...office, prop: 'paper' } as const

/** Stops are on the service side of a desk or between displays. A
 * worker never claims an item's activation spot or the door swing. */
function job(name: string, hours: Post['hours'], dress: Order, ...steps: Step[]): Post {
  return { name, hours, dress, stops: steps.map(([x, z, act, yaw = 0]) => ({ x, z, act, yaw })) }
}
const stores = [
  job('Baker', 'day', { ...apron, hat: 'chef' }, [-3.68, -2.67, 'lookout'], [-1.92, -3.95, 'peer', 2 * q]),
  job('Pharmacist', 'late', { ...office, coat: 0xe2e7dd }, [-3.68, .46, 'stand'], [-3.64, -2.89, 'peer', -q]),
  job('Bookseller', 'late', book, [-1.26, -4.62, 'read']),
  job('Record seller', 'late', { hat: 'headphones' }, [2.38, -3.77, 'music']),
  job('Barista', 'late', apron, [-3.08, -2.74, 'lookout'], [-1.73, -3.57, 'scratch', 2 * q]),
  job('Florist', 'day', { ...apron, coat: 0x60854a }, [-2.68, -2.06, 'chat'], [-3.78, -3.5, 'peer', -q]),
  job('Painter', 'day', { garment: 'dungarees', prop: 'brush' }, [3.44, 1.7, 'paint', .38]),
  job('Greengrocer', 'day', apron, [-3.66, 1, 'lookout'], [-3.69, -2.9, 'peer', -q]),
]
const clerk = job('Office worker', 'day', book, [0, -3.86, 'read'])
const packer = job('Dispatch clerk', 'day', highVis, [-4.24, .74, 'lookout'], [-2.86, .74, 'point'])
const reader = job('Neighbour', 'home', { wear: 'home', prop: 'paper' }, [-2.36, 2.66, 'read', .32])
const watcher = job('Neighbour', 'home', { wear: 'home', prop: 'mug' }, [-2.61, 2.68, 'drink'], [-1.69, 1.27, 'gawp', 1.82])

function occupant(l: Lot, index: number): Post {
  const role = l.use === 'shop' ? stores[l.variant]! : l.use === 'office' ? clerk
    : l.use === 'shed' ? packer : index % 3 ? reader : watcher
  const e = l.use === 'house' && index % 2 ? -1 : 1
  return { ...role, stops: role.stops.map(({ x, z, yaw, act }) =>
    ({ ...point(l, e * x, z), yaw: l.ry + e * yaw, act })) }
}

export const visitors = [
  job('Librarian', 'day', { ...office, hat: 'glasses' }, [628.6, -27.55, 'lookout']),
  job('Reader', 'day', { prop: 'paper' }, [639.46, -32.5, 'read', -q], [639.46, -29.31, 'read', -q]),
  job('Teacher', 'day', book, [898.6, -70.3, 'read', -q]),
  job('Science teacher', 'day', office, [909.3, -70.2, 'present', q]),
  job('Gallery guide', 'late', { ...office, garment: 'tie' }, [656.2, 1, 'point', q], [656.2, -2.83, 'peer', q]),
  job('Art lover', 'late', { prop: 'phone' }, [671.8, 1, 'film', -q], [671.8, -2.23, 'peer', q]),
  job('Desk officer', 'always', uniform, [656.5, -26.7, 'lookout', q]),
  job('Police officer', 'day', uniform, [671.5, -26.7, 'chat', -q]),
  job('Councillor', 'day', book, [624.4, -6.6, 'read', q]),
  job('Lobbyist', 'late', { ...office, prop: 'phone' }, [639.6, -6.6, 'call', -q]),
  job('Market shopper', 'outside', { prop: 'bags' }, [246.1, -30.9, 'peer', -q], [246.1, -33, 'lookout', -q]),
  job('Market shopper', 'outside', { prop: 'bags' }, [249.9, -30.9, 'chat', q], [249.9, -33, 'peer', q]),
  job('Red supporter', 'outside', { coat: 0xc13b3a }, [340.8, -1.4, 'cheer', 1.848]),
  job('Yellow supporter', 'outside', { coat: 0xedba22 }, [347.2, -1.4, 'gawp', -1.848]),
  job('Birdwatcher', 'outside', { hat: 'sun', prop: 'phone' }, [850, .83, 'film', Math.PI], [854, .83, 'lookout', -2.7]),
  job('Park runner', 'outside', { shorts: true, hat: 'headphones' }, [846, -34.83, 'stretch'], [849, -34.83, 'jumps']),
]
for (const p of visitors) p.civic = true
export const posts = [...visitors, ...lots.map(occupant)]

/** No change of shift just because the camera turned. */
export function open(p: Post, time: TimeId, stalls: boolean) {
  switch (p.hours) {
    case 'home': case 'always': return true
    case 'late': return time !== 'night'
    case 'day': return time === 'day' || time === 'morning'
    case 'outside': return stalls && time !== 'night'
  }
}
