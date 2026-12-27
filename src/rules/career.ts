/** What lifetime payouts turn into. There is no last rank. */
export interface Perks {
  /** Launch speed multiplier. */
  tape: number
  tantrums: number
  /** Share of the normal nerve cost of a flop. */
  flop: number
}
export interface Unlock {
  rank: number
  name: string
  what: string
  apply: (p: Perks) => void
}

const NAMES = ['Accident-Prone', 'Clumsy', 'Known to Staff', 'Frequent Faller', 'Liability', 'Repeat Offender', 'Red Flag', 'Act of Clod', 'Force Majeure', 'Uninsurable'] as const

export const UNLOCKS: readonly Unlock[] = [
  { rank: 2, name: 'Spring-loaded stationery', what: 'Launch 6% faster', apply: (p) => { p.tape += 0.06 } },
  { rank: 3, name: 'Second tantrum', what: 'Lose your temper twice per fling', apply: (p) => { p.tantrums++ } },
  { rank: 4, name: 'Thick skin', what: 'Flops cost a third less nerve', apply: (p) => { p.flop *= 0.67 } },
  { rank: 6, name: 'Rocket pencils', what: 'Launch another 6% faster', apply: (p) => { p.tape += 0.06 } },
  { rank: 8, name: 'Third tantrum', what: 'Three per fling. Get help', apply: (p) => { p.tantrums++ } },
  { rank: 10, name: 'Industrial tape', what: 'Launch another 8% faster', apply: (p) => { p.tape += 0.08 } },
]

/** Lifetime payout needed to reach a rank. Rank 1 is free. */
export const needed = (rank: number): number => (rank <= 1 ? 0 : Math.round((16000 * (rank - 1) ** 1.55) / 1000) * 1000)

export function rankOf(lifetime: number): number {
  let r = 1
  while (lifetime >= needed(r + 1)) r++
  return r
}
/** How far along to the next rank, 0 to 1. */
export function toNext(lifetime: number): number {
  const rank = rankOf(lifetime)
  return (lifetime - needed(rank)) / (needed(rank + 1) - needed(rank))
}
export function rankName(rank: number): string {
  const i = rank - 1, name = NAMES[Math.min(i, NAMES.length - 1)] ?? NAMES[0]
  return i < NAMES.length ? name : `${name}, page ${i - NAMES.length + 2}`
}
export function perksAt(rank: number): Perks {
  const p: Perks = { tape: 1, tantrums: 1, flop: 1 }
  for (const u of UNLOCKS) if (u.rank <= rank) u.apply(p)
  return p
}
