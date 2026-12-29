import type { Vector3 } from 'three'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { chalkboard } from '../streets/board.ts'
import { awning } from '../streets/awning.ts'
import type { Rounds } from '../streets/rounds.ts'
import type { Yards } from '../streets/yards.ts'
import { PRESS, Press } from './press.ts'
import { bushel, pantry } from './stores.ts'
import { handcart } from './handcart.ts'
import { produce } from './produce.ts'

const { x, z, yaw } = PRESS
const side = 5.583

export function windfall(s: Site, yards: Yards): Press {
  yards.flags(x - .281, z, 7.884, 19.21, 0xc39878, LOOK.setts)
  yards.walk(true, z, -73.46, -70.68, 3.26)
  for (const e of [-1, 1]) {
    const v = z + e * side
    yards.walk(true, v, -73.46, -70.68, 2.417)
    awning(s, { name: e < 0 ? 'PICK OF THE BUNCH' : 'FRESH TODAY', at: [x, v, yaw],
      width: 5.364, depth: 4.84, colour: e < 0 ? 0x397d43 : 0xd3671f })
    produce(s, x - 1.271, v, e < 0 ? 0 : 4)
    pantry(s, x + 1.544, v - e * .298, e < 0)
    bushel(s, x - 2.529, v + e * 2.356, e > 0)
    bushel(s, x - 2.36, v + e * 3.18, e < 0)
  }
  awning(s, { name: 'WINDFALL  ·  APPLE PRESS', at: [x, z, yaw], width: 5.64, depth: 5.486, colour: 0xc2322a, rise: .652 })
  // Keep the setts lined up with the tradesman's lane behind the
  // plaza. Stop short of the apple trees on either side of the gate.
  yards.walk(true, -78.949, -62.81, -51.227, 1.913)
  yards.walk(true, -96.2, -73.46, -53.213, 2.838)
  yards.walk(false, -64.191, -94.78, -90.801, 2.017)
  yards.flags(-66.463, -92.798, 2.516, 3.952, 0xad8363, LOOK.setts)
  handcart(s, -66.648, -93.323, -.202)
  handcart(s, -63.62, -73.221, -2.857)
  chalkboard(s, ['TODAY', 'FRESH', 'JUICE'], -71.848, -83.531, -1.327)
  chalkboard(s, ['PICK', 'YOUR', 'OWN'], -56.843, -77.502, -1.916)
  return new Press(s)
}

export function underCanvas(p: Vector3): boolean {
  const u = Math.abs(p.z - z), v = Math.abs(p.x - x)
  if (u >= side + 2.682 || p.y >= 4.81 || (u >= 2.82 && u < side - 2.682)) return false
  return u < 2.82 ? v < 2.743 && p.y < 4.667 - v * .448 : v < 2.42 && p.y < 3.89 - v * .448
}

export function marketDay(s: Site, r: Rounds, press: Press): void {
  r.add(s, { name: 'Greengrocer', dress: { garment: 'apron', coat: 0x803d23, hat: 'cap', build: 3 },
    stops: [[x, z - side - .68, yaw, 'peer', 4.22], [x - .068, z - side + 1.48, yaw, 'scratch', 3.1]],
    welcome: 'present' })
  r.add(s, { name: 'Fruit seller', dress: { garment: 'apron', coat: 0xe18629, hat: 'sun', build: 0 },
    stops: [[x, z + side, yaw, 'lookout', 4.321], [x, z + side - 1.661, yaw, 'chat', 4.533]],
    welcome: 'wave' })
  r.add(s, { name: 'Juice maker', dress: { garment: 'dungarees', coat: 0x427ca5, hat: 'bobble', build: 4 },
    stops: [[x - .211, z + 1.813, -2.681, 'chat']], working: () => press.busy ? 'present' : undefined, welcome: 'wave' })
  r.add(s, { name: 'Orchard hand', dress: { coat: 0xe5e3b2, hat: 'sun', garment: 'dungarees', build: 5 },
    stops: [[-65.381, -93.678, -1.362, 'peer', 2.83, 'none'], [-64.265, -93.982], [-64.193, -96.177],
      [-58.152, -96.24], [-56.599, -88.146], [-57.026, -84.366, yaw, 'peer', 3.082, 'sack'],
      [-56.27, -87.361], [-58.319, -96.208], [-64.116, -96.216], [-64.23, -94.163]], speed: 1.583 })
  r.add(s, { name: 'Market shopper', dress: { coat: 0x9366bc, garment: 'scarf', hat: 'glasses', prop: 'bags' },
    stops: [[x - 2.63, z - side, -yaw, 'peer', 6.2], [x - 3.39, z - side + 1.14],
      [x - 3.33, z + side], [x - 2.61, z + side + .57, -yaw, 'chat', 3.96],
      [x - 3.71, z + side], [x - 3.61, z - side + 1.1]], speed: 1.44 })
}
