import { Vector3 } from 'three'
import { district } from '../world/city/areas.ts'
import { GARDEN, RIVER } from '../world/city/avenues.ts'
import { listings, type Listing } from '../world/city/listings.ts'
import { ascent, summit, terrain } from '../world/city/terrain.ts'
import { depots } from '../world/fuel/locations.ts'
import { workshops } from '../world/garage/locations.ts'
import { lines, type Line, type Stop as RailStop } from '../world/transit/lines.ts'
import type { Guide } from './guide.ts'
import type { Landmark } from './places.ts'
import type { Point } from './survey.ts'

type Feature = 'peak' | 'book' | 'art' | 'precinct' | 'school' | 'council' | 'quay' |
  'keys' | 'spray' | 'four' | 'market' | 'rose' | 'launch' | 'ball' | 'park' | 'duck' | 'tree'
export type CityIcon = Feature | 'train' | 'repairs' | 'fuel' | 'house' | 'shop' | 'office' | 'shed'

/** Street destinations are independent of the original inspection book.
 * A pin always belongs to one particular entrance, lift or service bay. */
export interface CityStop {
  building: null
  name: string
  front: Vector3
  other?: undefined
  symbol: 'city' | 'repairs' | 'fuel'
  icon: CityIcon
  area: string
  tip: string
  listing?: Listing
  platform?: { line: Line; stop: RailStop }
  pumpIndex?: number
}

function place(icon: CityIcon, name: string, tip: string, x: number, z: number, floor = terrain(x, z)): CityStop {
  return { symbol: icon === 'repairs' || icon === 'fuel' ? icon : 'city', icon, name,
    tip, front: new Vector3(x, floor + .88, z), building: null, area: x < 108 ? 'Old Town' : district(x, z) }
}

const icons = { library: 'book', gallery: 'art', school: 'school', precinct: 'precinct', council: 'council',
  house: 'house', shop: 'shop', office: 'office', shed: 'shed' } as const
export const buildings = listings.map((l): CityStop => ({
  ...place(icons[l.kind], l.name, l.tip, l.front.x, l.front.z), listing: l, area: l.district,
}))

// Aim at the open side of the shaft. The cabin may be upstairs already.
export const platforms = lines.flatMap(line => line.stops.map((stop): CityStop => {
  const { lift, name, side, change } = stop
  const x = lift.x - (line.across ? 0 : side * 1.96), z = lift.z - (line.across ? side * 1.96 : 0)
  const info = change ? 'Change for ' + change + ' by the stairs' : 'Take the lift and pick a direction at the gate'
  return { ...place('train', name, line.name + ' line · ' + info, x, z), platform: { line, stop } }
}))

export const stations = depots.map((d, i): CityStop => ({
  ...place('fuel', d.name, 'Park between the pumps and take a nozzle', d.x, d.z, d.floor), pumpIndex: i + 1,
}))
export const garages = workshops.map(d => place('repairs', d.name, 'Hold the brake between the blue posts', d.x, d.z))

export const highlights = [
  place('quay', 'West Bank landing', 'Press the orange button to call the water taxi', 132.13, -67),
  place('quay', 'East Market landing', 'Walk onto the boat or call it from the ramp', 201.87, -67),
  place('market', 'Alder Street Market', 'Browse the six stalls under the striped canopies', 248, -32),
  place('four', 'Grand Square', 'Drop a disc with the numbered buttons', 344, -2.31),
  place('launch', 'Port Excess crane', 'Work the crane from the amber control stand', 204.56, 162),
  ...buildings.filter(p => p.listing && ['library', 'precinct', 'council', 'gallery', 'school'].includes(p.listing.kind)),
  place('ball', 'School pitch', 'Dribble or smack the ball through the goal', 904, -86.55),
  place('park', 'Pine Park', 'Find a picnic bench under the trees', 904, 2),
  place('duck', 'Duck pond', 'Scatter oats from the feeder', 843.75, -4.7),
  place('keys', 'Bandstand', 'Play the upright piano or try the drums', 881, -19.35),
  place('spray', 'Splash pad', 'Turn the valve beside the frog arch', 951.49, -15.85),
  place('rose', 'Rose Circle', 'Turn the wheel at the south end of the fountain', GARDEN.x, GARDEN.z + 5.9),
  place('tree', 'Woodland walk', 'Follow the green signs around the foothills', 712, 296),
  place('tree', 'Summit trail', 'Follow the orange blazes up the switchbacks', ascent[0][0], ascent[0][1]),
  place('peak', 'Clod Peak', 'Sit on the lookout above the city', summit.x, summit.z, summit.top),
]

export type Stop = Landmark | CityStop

/** A driver can pick a particular site on the other bank from the
 * directory. The short buttons favour an open site on this bank. */
export function nearestFuel(g: Guide): Stop {
  if (g.at.x < RIVER.x) return g.fuel
  let best: Stop | undefined, distance = Infinity
  for (const d of stations) {
    if (!g.available(d)) continue
    const r = d.front.distanceToSquared(g.at)
    if (r < distance) { distance = r; best = d }
  }
  return best ?? g.fuel
}

export function nearestGarage(g: Guide): Stop {
  const { x, z } = g.town.garages.nearest(g.at).place
  return garages.find(d => d.front.x === x && d.front.z === z) ?? g.garage
}

export function outEast(p: Point) {
  return p.x > 109 || p.x > 0 && (p.z < -239 || p.z > 197)
}
