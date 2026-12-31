import type { Footprint } from './blocks.ts'

export interface Venue extends Footprint {
  name: string
  use: 'library'
  height: number
  ry: number
}

export function venue(use: Venue['use'], name: string, x: number, z: number, w: number, d: number, height: number, ry = 0): Venue {
  return { use, name, x, z, w, d, height, ry, cos: Math.cos(ry), sin: Math.sin(ry) }
}

export const library = venue('library', 'Alder Street Library', 632, -32, 17.6, 15.6, 4.74)
export const venues = [library]
