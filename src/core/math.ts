export const TAU = Math.PI * 2
/** The same angle, but between half a turn left and half a turn right. */
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))
export const clamp = (x: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, x))
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
/** Frame-rate independent approach to a target. */
export const damp = (a: number, b: number, rate: number, dt: number): number => lerp(b, a, Math.exp(-rate * dt))

/** Where a stick points on the ground: `x` to the right and `y` ahead of somebody facing `heading`. */
export const steer = (x: number, y: number, heading: number): { x: number; z: number } => {
  const s = Math.sin(heading), q = Math.cos(heading)
  return { x: x * q + y * s, z: x * s - y * q }
}

export interface Rng {
  (): number
  range(lo: number, hi: number): number
  int(lo: number, hi: number): number
  pick<T>(list: readonly [T, ...T[]]): T
  chance(p: number): boolean
}

/** Small seeded generator (splitmix32), so the town is identical on every load. */
export function makeRng(seed: number): Rng {
  let s = seed | 0
  const next = (): number => {
    s = (s + 0x9e3779b9) | 0
    let t = s ^ (s >>> 16)
    t = Math.imul(t, 0x21f0aaad)
    t ^= t >>> 15
    t = Math.imul(t, 0x735a2d97)
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296
  }
  return Object.assign(next, {
    range: (lo: number, hi: number) => lo + next() * (hi - lo),
    int: (lo: number, hi: number) => Math.floor(lo + next() * (hi - lo + 1)),
    pick: <T>(list: readonly [T, ...T[]]): T => list[Math.floor(next() * list.length)] ?? list[0],
    chance: (p: number) => next() < p,
  })
}

export const money = (n: number): string => `$${Math.round(n).toLocaleString('en-US')}`
