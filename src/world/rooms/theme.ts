import type { StyleKey } from './decor.ts'
import type { ItemKey } from './items.ts'

/** A kind of room. Every title is one room somewhere in town, and no building has two rooms of the same kind. */
export interface Theme {
  /** What the room is about. Always there. */
  hero: readonly [ItemKey, ...ItemKey[]]
  /** One of these as well, a different one each time. */
  side: readonly ItemKey[]
  style: StyleKey
  value: number
  titles: readonly string[]
  /** Titles whose joke depends on the occupant being out. */
  vacant?: readonly number[]
}
export const theme = (hero: readonly [ItemKey, ...ItemKey[]], side: readonly ItemKey[], style: StyleKey, value: number, titles: string): Theme => ({ hero, side, style, value, titles: titles.split(';') })
