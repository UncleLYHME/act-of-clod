export const TAU = Math.PI * 2
export const clamp = (x: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, x))
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
/** Frame-rate independent approach to a target. */
export const damp = (a: number, b: number, rate: number, dt: number): number => lerp(b, a, Math.exp(-rate * dt))
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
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
