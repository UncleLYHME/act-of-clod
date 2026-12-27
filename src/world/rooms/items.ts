import { BASE, ODD } from './basics.ts'
import { HOME } from './home.ts'
import type { Item } from './item.ts'
import { STRANGE } from './strange.ts'
import { TRADE } from './trade.ts'
import { WORK } from './work.ts'

const ALL = { ...BASE, ...ODD, ...HOME, ...WORK, ...STRANGE, ...TRADE }
export type ItemKey = keyof typeof ALL
export const ITEMS: Readonly<Record<ItemKey, Item>> = ALL
/** Seats a resident can watch the television from. */
export const SOFTS: ReadonlySet<ItemKey> = new Set(['sofa', 'armchair', 'deckchair', 'throne'])
