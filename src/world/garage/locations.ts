import { REPAIRS } from '../layout.ts'

export interface Garage { x: number; z: number; name: string; drive?: number }

export const originalGarage: Garage = { ...REPAIRS, name: 'Rear End Repairs' }

/** Leave room for a tow truck to unload with its cab facing south.
 * All the East Bank lifts have a drive through to a second road. */
export const workshops: readonly Garage[] = [
  { x: 265, z: -238, name: 'Davis Tyres' },
  { x: 581, z: -202, name: 'Sandy Auto' },
  { x: 615, z: -97, name: 'Ankeny Repairs' },
  { x: 901, z: -274, name: 'Everett Garage' },
  { x: 966, z: -166, name: 'Burnside Tyres' },
  { x: 742, z: 60.5, name: 'Main Street Motors' },
  { x: 838, z: 92, name: 'Hawthorne Garage' },
  { x: 901, z: 220, name: 'Grant Tyres' },
  { x: 361, z: 252, name: 'Division Repairs' },
  { x: 264, z: 236, name: 'Quay Garage', drive: 32 },
]
