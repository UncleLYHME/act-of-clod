import type { Footprint } from './blocks.ts'

/** Take the long way between the north and south ends of the towpath.
 * Leave the quay and landing in the middle free for the working boats. */
export const longWalk = [
  [198, -239], [198, -286], [234, -324], [588, -324], [594, -327], [755, -327],
  [761, -324], [1058, -324], [1098, -281], [1098, 257], [1080, 283], [1064, 296], [821, 296],
  [812, 299], [782, 299], [777, 296], [244, 296], [198, 268], [198, 221],
] as const

/** Keep the bends, entrances from side streets, and viewpoints clear. */
export const promenades = [
  longWalk,
  [[229, -220], [201, -220], [196, -220]],
  [[809, -291], [809, -326]],
  [[1065, -114], [1099, -114]],
  [[1065, 45], [1099, 45]],
  [[712, 267], [712, 297]],
  [[232, 236], [199, 236]],
] as const

export const trail: Footprint[] = []
for (const route of promenades) {
  for (const [i, [x, z]] of route.entries()) {
    const next = route[i + 1]
    if (!next) break
    const [u, v] = next, length = Math.hypot(u - x, v - z)
    trail.push({ x: (x + u) / 2, z: (z + v) / 2, cos: (u - x) / length, sin: (z - v) / length, w: length + 2.91, d: 3.1 })
  }
}
