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
export const CROSS = -8
export const STUNT = { x: -104.7, start: -18, end: -104, lip: -57, run: 10, height: 2.24, half: 3.62, lane: 4.23, goal: 15 } as const
/** Outer edge of a 2.4 m wide crossing, measured from the rails. */
export const ZEBRA = 10.2
export const YARD = 67.4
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

export function newRoad(x: number, z: number): boolean {
  const u = Math.abs(x)
  if (Math.abs(x - STUNT.x) <= STUNT.lane && z < CROSS - 4 && z >= STUNT.end) return true
  if (u > BORDER.end || z < LOOP.north - LOOP.half || z > LOOP.south + LOOP.half) return false
  if (u < LOOP.x && Math.abs(z - YARD) < 3) return true
  if (z >= YARD && z <= LOOP.south && Math.abs(u - SPURS.south) < 3.45) return true
  if (z <= SPURS.top && z >= LOOP.north && Math.abs(u - SPURS.north) < 3.45) return true
  if (u < SPURS.north + 3.45 && Math.abs(z - SPURS.top) < 2.24) return true
  if (u < LOOP.x - LOOP.bend && z > LOOP.north + LOOP.half && z < LOOP.south - LOOP.half) return false
  return fromLoop(x, z) < LOOP.half
}
