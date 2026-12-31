import { kerb } from './avenues.ts'
import type { Footprint } from './blocks.ts'

type Stop = readonly [name: string, x: number, z: number, quarterTurns: number]

/** Streets run through (x,z). Face with the traffic and put both the
 * customer and the open door on the pavement side of the parking box. */
function layBy([name, x, z, quarter]: Stop) {
  const yaw = quarter * Math.PI / 2, sin = Math.round(Math.sin(yaw)), cos = Math.round(Math.cos(yaw))
  const half = -kerb(x, z)
  const out = half + 1.97
  // Local right runs across the road. Reserve the passenger path
  // all along the longest painted bay (the 10.44 m ice cream stop).
  const apron: Footprint = { x: x + cos * (half + 4.13), z: z - sin * (half + 4.13), cos, sin, w: 8.3, d: 10.56 }
  return { name, x: x + out * cos, z: z - out * sin, yaw, half, apron }
}

export const ranks = ([
  ['Esplanade', 232, -86, 0], ['Couch Street', 378, -184, -1],
  ['Twelfth', 552, -19, 0], ['Davis Street', 841, -220, 1],
  ['Pine Park', 875, 14, -1], ['East Woods', 1032, 172, 0],
  ['Ladd’s Gardens', 621, 268, -1], ['South Dock', 328, 234, 0],
] as const).map(layBy)

export const pitches = ([
  ['Port Excess', 232, 240, 0], ['Division', 485, 268, -1],
  ['Rose Walk', 781, 204, -1], ['Grant Street', 968, 236, 1],
  ['Summit trail', 1064, -110, 2], ['Splash Park', 962, -48, 1],
  ['Ankeny', 726, -114, -1], ['North End', 488, -265, 0],
] as const).map(layBy)

export const aprons = [...ranks, ...pitches].map(s => s.apron)
// The bonnet swings across the kerb before the painted rectangle.
// Keep poles, bins and viaduct feet clear of both diagonals.
export const pullIns = aprons.map(a => ({ ...a, d: 21.6 }))

/** Turn the slot towards the van and keep the heavy ironwork on the
 * far side of the kerb. Aim inboard so even a van turning out of a
 * side street can brake without clipping the box with its front wing. */
function pillar([name, x, z, quarter]: Stop) {
  const yaw = quarter * Math.PI / 2 - Math.PI / 2
  const half = -kerb(x, z), d = half + .605
  return [name, x - Math.round(Math.sin(yaw)) * d, z - Math.round(Math.cos(yaw)) * d, yaw, d - .72] as const
}

export const collections = ([
  ['Esplanade', 232, -31, 2], ['Davis Street', 413, -220, 1],
  ['Flanders', 585, -292, 1], ['Couch Street', 894, -184, 1],
  ['Stark Street', 985, -48, 1], ['Twenty-eighth', 1064, 61, 0],
  ['Harrison', 872, 180, 0], ['Division', 705, 268, -1],
  ['City Hall', 630, -16, -1], ['Port Excess', 286, 140, -1],
] as const).map(pillar)
