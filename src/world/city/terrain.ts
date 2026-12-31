import { reach } from './extent.ts'

/** The grid is shared by the renderer, the physics mesh and things
 * planted on it. Only the foothills need triangles. The old ground
 * collider continues through the city without a seam at the kerb. */
export const STEP = 4
export const WEST = 200, NORTH = -488, EAST = 1332, SOUTH = 448
export const COLUMNS = (EAST - WEST) / STEP + 1, ROWS = (SOUTH - NORTH) / STEP + 1
export const summit = { x: 1228, z: -88, top: 56 }
export const ascent = [
  [1098, -108], [1124, -108], [1152, -128], [1176, -104], [1160, -76],
  [1184, -48], [1212, -60], [summit.x, summit.z],
] as const

const { min, max, sin, cos, hypot, floor } = Math
function mix(t: number) {
  const u = min(1, max(0, t))
  return u * u * (3 - 2 * u)
}

const heights = [0, 5, 14, 23.5, 30.5, 38.5, 47, summit.top]

/** Distance from a switchback. Infinity outside the small rectangle
 * of the climb. Used for trail colour, and by the tree/rock planner. */
export function fromPath(x: number, z: number, grade?: { y: number }) {
  if (x < 1080 || z < -146 || x > 1260 || z > -30) return Infinity
  let d = Infinity
  for (let i = 1; i < ascent.length; i++) {
    const [a, b] = ascent[i - 1]!, [u, v] = ascent[i]!
    const dx = u - a, dz = v - b
    const t = max(0, min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)))
    const q = (x - a - t * dx) ** 2 + (z - b - t * dz) ** 2
    if (q >= d) continue
    d = q
    if (grade) {
      const u = i === 1 ? max(0, (x - 1108) / 16) : i === ascent.length - 1 ? min(1, t / .79) : t
      grade.y = heights[i - 1]! + (heights[i]! - heights[i - 1]!) * min(1, u)
    }
  }
  return Math.sqrt(d)
}

export const highlands = (x: number, z: number) =>
  x >= WEST && (z < -336 || z > 308 || x > 1108)

// Broken north and south ranges and a taller volcanic cone to the
// east. Distant folds give way to smooth climbing grades on the path.
function relief(x: number, z: number) {
  if (!highlands(x, z)) return 0
  const q = reach(x, z)
  const out = max(z - 308, -336 - z), east = x - 1108
  const t = max(out, east), lip = mix(t / 23)
  const a = x + 31 * sin(z * .068) + z * .65
  const crag = 4 * sin(.093 * x + .047 * z) + 2.22 * cos(.17 * x - .08 * z) + 1.31 * sin(.42 * x + .14 * z)
  const crown = 37 + 9 * sin(a * .043) + 5 * cos(x * .078 - z * .023)
  const rise = min(1, out / 80) * crown
  const divide = min(1, east / 117) * (31 + 10 * cos(z * .042) + 6 * sin(z * .1 + x * .062))
  const ridges = max(rise, divide) + crag * mix(t / 52)
  const distance = hypot(x - summit.x, (z - summit.z) * .86)
  const track = { y: 0 }
  const nearby = fromPath(x, z, track)
  const roughness = mix((nearby - 3.5) / 26)
  const volcano = summit.top - max(0, distance - 6) * .45 + crag * roughness * mix(distance / 43)
  const top = max(ridges, volcano)
  // A flat crown for the last few metres and a long, wooded saddle
  // where the two ranges run out at the river.
  const snow = top + (summit.top - top) * mix((13 - distance) / 7)
  const land = lip * mix((x - WEST) / 111) * max(0, snow)
  const y = land + mix((15 - nearby) / 11) * (track.y - land)
  // Stay below the painted dome even at the rounded eastern corners.
  // No vertical faces abut the sky or push a walker through it.
  // A rock shelf cuts away just below the west edge of the lookout.
  const shelf = mix((z + 105) / 10) * mix((-z - 84) / 3.6)
  const drop = shelf * mix((summit.x - x) / 16) * mix((x - summit.x + 38) / 20)
  return Math.min(y - 3.55 * drop, 23 + 33 * mix((1 - q) / .185))
}

const levels = new Float32Array(COLUMNS * ROWS)
for (let j = 0; j < ROWS; j++) {
  for (let i = 0; i < COLUMNS; i++) levels[j * COLUMNS + i] = relief(WEST + i * STEP, NORTH + j * STEP)
}

export const level = (i: number, j: number): number => levels[i + j * COLUMNS]!

/** Interpolate on exactly the two triangles of a grid cell, bisected
 * from the southwest to the northeast corner. */
export function terrain(x: number, z: number): number {
  if (!highlands(x, z) || x >= EAST || z < NORTH || z >= SOUTH) return 0
  const a = (x - WEST) / STEP, b = (z - NORTH) / STEP, i = floor(a), j = floor(b)
  const u = a - i, v = b - j
  const ne = level(i + 1, j), sw = level(i, j + 1)
  return u + v <= 1 ? level(i, j) * (1 - u - v) + ne * u + sw * v
    : level(i + 1, j + 1) * (u + v - 1) + ne * (1 - v) + sw * (1 - u)
}
