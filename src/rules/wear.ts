import { clamp } from '../core/math.ts'
import { PARTS, type Part } from './claim.ts'

/** Old injuries, carried from one fling to the next. 0 is fine, 1 a plaster, 2 a bandage, 3 a cast. */
export type Wear = Partial<Record<Part, number>>
export type Stage = 0 | 1 | 2 | 3

const HEAL = 0.22, MOST = 3.6

/** What one fling adds, after a night in bed takes a little off everything. A walk is no night in bed: `heal` is 0. */
export function weather(wear: Wear, hurt: ReadonlyMap<Part, number>, soft = 1, heal = HEAL): Wear {
  const out: Wear = {}
  for (const p of PARTS) {
    const v = Math.max(0, (wear[p] ?? 0) - heal) + clamp((hurt.get(p) ?? 0) / 36) * 1.3 * soft
    if (v > 0.01) out[p] = Math.round(Math.min(MOST, v) * 100) / 100
  }
  return out
}
export const stageOf = (v: number | undefined): Stage => (!v || v < 0.4 ? 0 : v < 1.2 ? 1 : v < 2.6 ? 2 : 3)

/** Hitting a part that is already bandaged is an aggravated injury, and pays like one. */
export const aggravation = (v: number | undefined): number => 1 + stageOf(v) * 0.15

/** What a night in hospital costs. Not covered, obviously. */
export const hospitalBill = (wear: Wear): number => PARTS.reduce((a, p) => a + stageOf(wear[p]) ** 2 * 150, 0)

export function condition(wear: Wear): string {
  const stages = PARTS.map((p) => stageOf(wear[p])), sum = stages.reduce<number>((a, b) => a + b, 0)
  if (sum === 0) return 'In perfect health. Give it a minute.'
  if (sum < 5) return 'A bit scuffed'
  if (sum < 11) return 'Walking wounded'
  if (sum < 18) return 'Mostly bandage'
  if (sum < 26) return 'Held together by tape'
  return 'Technically a mummy'
}
