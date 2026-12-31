import { KERB } from '../ground.ts'
import { PETROL } from '../layout.ts'

export interface Forecourt {
  x: number
  z: number
  floor: number
  name: string
  /** Narrow infill forecourts keep the same canopy and four pumps. */
  compact?: boolean
  /** Distance to the street centre at each end, on long blocks. */
  drive?: number
  tower?: 0 | 1 | 2
}

export const original: Forecourt = { ...PETROL, floor: KERB, name: 'Pump & Circumstance' }
/** Step-free, with a straight drive through to the street at either end. */
export const depots: readonly Forecourt[] = [
  { x: 312, z: 156, floor: 0, name: 'Port Excess Fuel', tower: 2 },
  { x: 776, z: -131, floor: 0, name: 'Burnside Motor Co.', tower: 0 },
  { x: 840, z: 220, floor: 0, name: 'Grant Service', tower: 1 },
  { x: 360, z: -274, floor: 0, name: 'Flanders Fuel', tower: 1, compact: true },
  { x: 616, z: -256, floor: 0, name: 'Davis Service', tower: 2, compact: true, drive: 36 },
  { x: 584, z: -17, floor: 0, name: 'Thirteenth Street Fuel', tower: 0, compact: true, drive: 31 },
  { x: 904, z: -238, floor: 0, name: 'Top of the Tank', tower: 2 },
  { x: 969, z: -97, floor: 0, name: 'Pine Park Petrol', tower: 1 },
  { x: 934, z: 60.5, floor: 0, name: 'Taylor Service', tower: 2, compact: true },
  { x: 1034, z: 220, floor: 0, name: 'East Woods Fuel', tower: 0, compact: true },
  { x: 392, z: 252, floor: 0, name: 'Division Petrol', tower: 2, compact: true },
]
