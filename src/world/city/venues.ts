import type { Footprint } from './blocks.ts'

export interface Venue extends Footprint {
  name: string
  use: 'library' | 'school' | 'police' | 'council' | 'gallery'
  height: number
  ry: number
}

export function venue(use: Venue['use'], name: string, x: number, z: number, w: number, d: number, height: number, ry = 0): Venue {
  return { use, name, x, z, w, d, height, ry, cos: Math.cos(ry), sin: Math.sin(ry) }
}

export const library = venue('library', 'Alder Street Library', 632, -32, 17.6, 15.6, 4.74)
export const school = venue('school', 'Pine Park School', 904, -64, 42.8, 15.4, 4.18)
export const police = venue('police', '15th Precinct', 664, -32, 17.6, 15.4, 4.21)
export const council = venue('council', 'City Hall', 632, -1, 17.6, 14.6, 5.34, Math.PI)
export const gallery = venue('gallery', 'Alder Gallery', 664, -1, 17.6, 14.6, 5, Math.PI)
export const venues = [library, school, police, council, gallery]
