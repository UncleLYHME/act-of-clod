import { STUDIO } from '../layout.ts'

/** The painted sky is stretched between two half domes. The original
 * western curve still hugs the docks, stunt strip and fairground. */
export const LENGTH = 1032, DEPTH = 337
export const axis = (x: number): number => Math.max(0, Math.min(LENGTH, x))
export function depth(x: number): number {
  const t = Math.max(0, Math.min(1, x / 224))
  return STUDIO.rz + (DEPTH - STUDIO.rz) * t * t * (3 - 2 * t)
}

export function reach(x: number, z: number): number {
  return Math.hypot((x - axis(x)) / STUDIO.rx, (z - STUDIO.z) / depth(x))
}

const end = 48, flare = 20, straight = 16, side = flare + straight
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
