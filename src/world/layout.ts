import { kerb } from './city/avenues.ts'

/** Metres. Keep downtown and the sling where they were. Both horizontal
 * radii grow by √3 so the enclosed area triples at the original scale. */
const SCALE = Math.sqrt(3)
export const STUDIO = { z: -20, rx: 74 * SCALE, rz: 122 * SCALE, wall: 34, top: 80 } as const
export const BORDER = {
  portal: STUDIO.rx - 6.5,
  end: STUDIO.rx,
  rail: STUDIO.rx - 12,
} as const
export const LOOP = { x: 81, north: -148, south: 108, bend: 17, half: 4.7, lane: 2.14 }
export const APPLES = [[53, -46], [59, -52], [54, -60], [60, -68], [54, -76], [58, -84], [44, -94], [50, -92], [38, -104], [45, -103], [52, -101]] as const
export const TRAMPOLINE = { x: 29.5, z: 31 }
export const GLASSHOUSE = { x: 38, z: 33 }
export const GLASSWORKS = { x: -25, z: -71.5, halfWidth: 4.15, halfDepth: 4, aisle: 1.95, door: .77, height: 2.84 }
export const GARDEN_COWS = [[-41,43,1], [-46,36,2.4], [-39,48,4], [47,34,5], [41,46,.6]] as const
export const PITCH_COWS = [[-42,-118,-42], [42,-124,42], [49,-116,49]] as const
export const ORCHARD_COWS = [[57,-63,2], [49,-97,1]] as const
export const LAWNS = [{ x: -61, z: 56.84 }, { x: -20, z: 98.46 }] as const
export const CLIPPINGS = 60
export const CROSS = -8
export const PETROL = { x: 55, z: -24 } as const
/** Centre of the crossing between Crumbs and Slice of Life. */
export const BAKERY_ZEBRA = 31
export const WASH = { x: 105.4, z: -40.6, start: -18.6, gate: 6.56, exit: -65.5, bend: 9, half: 3.35 } as const
export const STUNT = { x: -104.7, start: -18, end: -104, lip: -57, run: 10, height: 2.24, half: 3.62, lane: 4.23, goal: 15 } as const
/** Outer edge of a 2.4 m wide crossing, measured from the rails. */
export const ZEBRA = 10.2
export const YARD = 67.4
export const REPAIRS = { x: -30, z: 78.25, span: 2.14, turn: 9.51 } as const
export const CUSTOMS = { x: REPAIRS.x, z: 96, halfWidth: 1.55, halfLength: 2 } as const
export function onPad(at: { x: number; y: number; z: number }): boolean {
  return Math.abs(at.x - CUSTOMS.x) <= CUSTOMS.halfWidth && Math.abs(at.z - CUSTOMS.z) <= CUSTOMS.halfLength && at.y < 2
}
export const SPURS = { south: 41, north: 29, top: -114.4 }

/** Point on the oval at angle `t`, `k` of the way out, and the way it faces (inwards). */
export const oval = (t: number, k: number): { x: number; z: number; ry: number } => {
  const x = Math.sin(t) * STUDIO.rx * k, z = STUDIO.z + Math.cos(t) * STUDIO.rz * k
  return { x, z, ry: Math.atan2(-Math.sin(t) / STUDIO.rx, -Math.cos(t) / STUDIO.rz) }
}

/** 1 at the painted wall, less inside. */
export const reach = (x: number, z: number): number => Math.hypot(x / STUDIO.rx, (z - STUDIO.z) / STUDIO.rz)

/** Absolute distance to the centre line, including the four bends. */
export function fromLoop(x: number, z: number): number {
  const u = Math.abs(x) - LOOP.x + LOOP.bend
  const v = Math.max(LOOP.north - z, z - LOOP.south) + LOOP.bend
  return Math.abs(Math.hypot(Math.max(0, u), Math.max(0, v)) + Math.min(0, Math.max(u, v)) - LOOP.bend)
}

/** A one-way lane from the east tram stop, curving back between
 * two poplars. The straight sections meet the arc at its tangents. */
export function washLane(x: number, z: number): boolean {
  if (x < LOOP.x || x > WASH.x + WASH.half || z < WASH.exit - WASH.half || z > CROSS - 4.2) return false
  const dx = x - (WASH.x - WASH.bend), dz = z - (WASH.exit + WASH.bend)
  if (dz >= 0) return Math.abs(x - WASH.x) <= WASH.half
  if (dx <= 0) return Math.abs(z - WASH.exit) <= WASH.half
  return Math.abs(Math.hypot(dx, dz) - WASH.bend) <= WASH.half
}

export function newRoad(x: number, z: number): boolean {
  const u = Math.abs(x)
  if (Math.abs(x - STUNT.x) <= STUNT.lane && z < CROSS - 4 && z >= STUNT.end) return true
  if (x >= 60 && kerb(x, z) <= 0) return true
  if (washLane(x, z)) return true
  if (u > BORDER.end || z < LOOP.north - LOOP.half || z > LOOP.south + LOOP.half) return false
  if (u < LOOP.x && Math.abs(z - YARD) < 3) return true
  if (z >= YARD && z <= LOOP.south && Math.abs(u - SPURS.south) < 3.45) return true
  if (z <= SPURS.top && z >= LOOP.north && Math.abs(u - SPURS.north) < 3.45) return true
  if (u < SPURS.north + 3.45 && Math.abs(z - SPURS.top) < 2.24) return true
  if (u < LOOP.x - LOOP.bend && z > LOOP.north + LOOP.half && z < LOOP.south - LOOP.half) return false
  return fromLoop(x, z) < LOOP.half
}
