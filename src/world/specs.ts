import type { Look } from '../gfx/surface.ts'
import type { Cover } from '../rules/cover.ts'

export interface Shop {
  name: string
  color: number
  awning: readonly [number, number]
  signBg: string
  signInk: string
  goods: 'bread' | 'pizza' | 'suits' | 'fish' | 'books' | 'plants'
    | 'coffee' | 'shoes' | 'dinner' | 'tyres' | 'antiques' | 'pub' | 'bags' | 'doughnuts'
}
/** Who lives there decides what is worth stealing. */
export type Tenants = 'flats' | 'offices' | 'hotel' | 'bank' | 'council'

export interface BuildingSpec {
  name: string
  /** Middle of the street front. The front faces local +z, turned by `ry`, which must be a multiple of 90 degrees. */
  x: number
  z: number
  ry: number
  w: number
  d: number
  h: number
  color: number
  trim: number
  look: Look
  /** bare: flat with nothing on it, because somebody is using it. none: something else sits on top. */
  roof: 'flat' | 'mansard' | 'bare' | 'none'
  tenants: Tenants
  shop?: Shop
  /** Share of a storey that has to be sound for it to stand: 0 never falls, 0.5 is solid, 0.9 is one sneeze away. */
  need: number
  /** Nothing either side, so it may fall sideways too, and has windows at the back. */
  detached?: boolean
  /** Height of the lowest floor. For storeys that sit on top of something else. */
  base?: number
  /** What hitting it counts as, when it is not simply a building. */
  cover?: Cover
  /** Ends that touch a neighbour, so windows there would look at brick. */
  blind?: readonly (-1 | 1)[]
}
