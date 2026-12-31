import { KERB } from '../ground.ts'
import { PETROL } from '../layout.ts'

export interface Forecourt {
  x: number
  z: number
  floor: number
  name: string
  tower?: 0 | 1 | 2
}

export const original: Forecourt = { ...PETROL, floor: KERB, name: 'Pump & Circumstance' }
/** Step-free, with a straight drive through to the street at either end. */
export const depots: readonly Forecourt[] = [
  { x: 312, z: 156, floor: 0, name: 'Port Excess Fuel', tower: 2 },
  { x: 776, z: -131, floor: 0, name: 'Burnside Motor Co.', tower: 0 },
  { x: 840, z: 220, floor: 0, name: 'Grant Service', tower: 1 },
]
