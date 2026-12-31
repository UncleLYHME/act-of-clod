import { STUDIO } from '../layout.ts'

/** The painted sky is stretched between two half domes. The original
 * western curve still hugs the docks, stunt strip and fairground. */
export const LENGTH = 1200, DEPTH = 464

// Keep the original city boundary for parcel and garden generation.
export function cityLimit(x: number, z: number) {
  return Math.hypot(Math.max(0, x - 1032) / STUDIO.rx, (z - STUDIO.z) / width(x, 337))
}
export const axis = (x: number): number => Math.max(0, Math.min(LENGTH, x))
function width(x: number, edge: number): number {
  const t = Math.max(0, Math.min(1, x / 224))
  return STUDIO.rz + (edge - STUDIO.rz) * t * t * (3 - 2 * t)
}
export const depth = (x: number) => width(x, DEPTH)

export function reach(x: number, z: number): number {
  return Math.hypot((x - axis(x)) / STUDIO.rx, (z - STUDIO.z) / depth(x))
}

const end = 48, flare = 32, straight = 20, side = flare + straight
export const SIDES = 2 * (end + side)

/** One trip round a horizontal section of the set. Use shorter panels
 * where the roof changes width. At the ridge it closes along the x axis. */
export function rim(i: number, k: number) {
  i %= SIDES
  const first = i < end + side, n = i % (end + side)
  if (n < side) {
    const j = first ? n : side - n
    const x = j <= flare ? 224 * j / flare : 224 + (LENGTH - 224) * (j - flare) / straight
    return { x, z: STUDIO.z + (first ? 1 : -1) * k * depth(x) }
  }
  const t = Math.PI * (n - side) / end
  return {
    x: first ? LENGTH + Math.sin(t) * STUDIO.rx * k : -Math.sin(t) * STUDIO.rx * k,
    z: STUDIO.z + Math.cos(t) * (first ? DEPTH : -STUDIO.rz) * k,
  }
}

/** Measure along the actual wall, including the flared sides and elliptical
 * ends. Spread the rounding error so a whole number of panels closes the loop. */
export function wallPanels(): number[] {
  const distances = [0]
  let length = 0, prev = rim(0, 1)
  for (let i = 1; i <= SIDES; i++) {
    const p = rim(i, 1)
    length += Math.hypot(p.x - prev.x, p.z - prev.z)
    distances.push(length)
    prev = p
  }
  const panels = Math.round(length / 16)
  return distances.map(d => d / length * panels)
}
