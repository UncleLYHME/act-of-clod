import type { Rng } from '../core/math.ts'
import { speedIn, speedUnit } from '../core/speed.ts'
import type { FlingFacts } from './clauses.ts'
import type { Cover } from './cover.ts'

/** Something that can be counted during a fling. */
export type Tally = Cover | 'rooms' | 'doors' | 'signs' | 'blasts' | 'slaps' | 'chain' | 'parts' | 'distance' | 'height' | 'air' | 'speed' | 'felled'
export interface Dare {
  what: Tally
  n: number
}

interface Kind {
  what: Tally
  /** Easiest value, and how much each level of difficulty adds. */
  from: number
  step: number
  most: number
  pay: number
  text: (n: number, mph: boolean) => string
}
const s = (n: number): string => (n === 1 ? '' : 's')

const KINDS: readonly [Kind, ...Kind[]] = [
  { what: 'motor', from: 1, step: 0.6, most: 8, pay: 700, text: (n) => `Hit ${n} vehicle${s(n)}` },
  { what: 'glass', from: 2, step: 0.8, most: 14, pay: 450, text: (n) => `Break ${n} windows` },
  { what: 'food', from: 1, step: 0.5, most: 7, pay: 700, text: (n) => `Ruin ${n} lunch${n === 1 ? '' : 'es'}` },
  { what: 'people', from: 1, step: 0.6, most: 9, pay: 700, text: (n) => `Introduce yourself to ${n} stranger${s(n)}` },
  { what: 'street', from: 3, step: 1, most: 16, pay: 350, text: (n) => `Upset ${n} bits of council property` },
  { what: 'contents', from: 2, step: 1, most: 16, pay: 450, text: (n) => `Rearrange ${n} bits of furniture` },
  { what: 'hazard', from: 1, step: 0.4, most: 6, pay: 1000, text: (n) => `Disturb ${n} thing${s(n)} that go${n === 1 ? 'es' : ''} bang` },
  { what: 'rooms', from: 1, step: 0.4, most: 6, pay: 1300, text: (n) => `Visit ${n} room${s(n)} without an invitation` },
  { what: 'doors', from: 1, step: 0.3, most: 5, pay: 1300, text: (n) => `Take ${n} door${s(n)} off the hinges` },
  { what: 'signs', from: 1, step: 0.35, most: 5, pay: 1000, text: (n) => `Ignore ${n} sign${s(n)}, physically` },
  { what: 'blasts', from: 1, step: 0.6, most: 10, pay: 1100, text: (n) => `Cause ${n} explosion${s(n)}` },
  { what: 'slaps', from: 1, step: 0.3, most: 5, pay: 1300, text: (n) => `Get slapped ${n === 1 ? 'once' : `${n} times`}` },
  { what: 'chain', from: 5, step: 1.6, most: 40, pay: 260, text: (n) => `Link ${n} events in one chain` },
  { what: 'parts', from: 6, step: 0.6, most: 11, pay: 300, text: (n) => `Hurt ${n} different body parts` },
  { what: 'distance', from: 70, step: 6, most: 140, pay: 26, text: (n) => `End up ${n} m away` },
  { what: 'height', from: 24, step: 1.5, most: 45, pay: 110, text: (n) => `Get ${n} m off the ground` },
  { what: 'air', from: 3, step: 0.3, most: 8, pay: 700, text: (n) => `Stay in the air for ${n} seconds` },
  { what: 'speed', from: 90, step: 6, most: 170, pay: 26, text: (n, mph) => `Hit something at ${n} ${speedUnit(mph)}` },
  { what: 'felled', from: 1, step: 0.12, most: 3, pay: 5000, text: (n) => (n === 1 ? 'Bring down a building' : `Bring down ${n} buildings`) },
]
const kindOf = (d: Dare): Kind => KINDS.find((k) => k.what === d.what) ?? KINDS[0]

export const isDare = (v: unknown): v is Dare =>
  typeof v === 'object' && v !== null && 'what' in v && 'n' in v && KINDS.some((k) => k.what === v.what) && typeof v.n === 'number' && Number.isInteger(v.n) && v.n > 0

const target = (d: Dare, mph: boolean): number => d.what === 'speed' ? Math.round(speedIn(d.n, mph)) : d.n
export const dareText = (d: Dare, mph = false): string => kindOf(d).text(target(d, mph), mph)

/** A rounded conversion may land on the goal one impact early. The check
 * mark and sound must always agree with what the claims desk pays for. */
export function dareMeter(d: Dare, mph = false, facts?: FlingFacts) {
  const raw = facts ? progress(d, facts) : 0
  const need = target(d, mph)
  const have = d.what === 'speed' && mph && facts
    ? raw >= d.n ? need : Math.min(need - 1, Math.floor(speedIn(facts.hardest * 3.6, true)))
    : raw
  return { id: d.what, text: dareText(d, mph), have, need }
}
/** Harder versions pay more than proportionally. */
export function darePay(d: Dare): number {
  const k = kindOf(d)
  return Math.round((k.pay * d.n * (1 + (d.n - k.from) / Math.max(1, k.most))) / 50) * 50
}

export function progress(d: Dare, f: FlingFacts): number {
  switch (d.what) {
    case 'rooms': case 'doors': case 'signs': case 'blasts': case 'slaps': case 'felled': return f[d.what]
    case 'chain': return f.bestChain
    case 'parts': return f.partsHurt
    case 'distance': return Math.floor(f.distance)
    case 'height': return Math.floor(f.height)
    case 'air': return Math.floor(f.airTime)
    case 'speed': return Math.floor(f.hardest * 3.6)
    default: return f.covers.get(d.what) ?? 0
  }
}

/** Top the list up to three. Difficulty follows the rank, with enough spread that one of them is always doable. */
export function topUp(rng: Rng, list: readonly Dare[], rank: number, avoid: readonly Tally[] = []): Dare[] {
  const out = [...list]
  while (out.length < 3) {
    const free = KINDS.filter((k) => !out.some((d) => d.what === k.what) && !avoid.includes(k.what) && (rank > 1 || k.what !== 'felled'))
    const k = free[Math.floor(rng() * free.length)] ?? KINDS[0]
    const hard = rank * rng.range(0.25, 1.15)
    out.push({ what: k.what, n: Math.min(k.most, Math.round(k.from + k.step * hard)) })
  }
  return out
}
