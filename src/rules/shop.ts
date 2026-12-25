/** Where the money goes: wallets, prices and what things do. The stock is in catalogue.ts. */
import { ITEMS, SLOTS, type Item, type Slot } from './catalogue.ts'
import { addGear, plainGear, type Gear } from './gear.ts'
import { PEOPLE, type PersonId } from './people.ts'

export type Worn = Partial<Record<Slot, string>>

/** Bought again and again, each time dearer. There is always a next one. */
export interface Upgrade {
  id: 'tape' | 'temper' | 'premium'
  name: string
  text: string
  price: number
  /** How much dearer each level is. */
  grows: number
  most: number
  apply: (g: Gear, level: number) => void
}
export const UPGRADES: readonly Upgrade[] = [
  { id: 'tape', name: 'Finer Red Tape', text: 'Launch 3% faster per level.', price: 15000, grows: 1.9, most: 8, apply: (g, n) => { g.boost *= 1 + n * 0.03 } },
  { id: 'temper', name: 'Anger Mismanagement', text: 'One more tantrum per level.', price: 60000, grows: 2.8, most: 3, apply: (g, n) => { g.tantrums += n } },
  { id: 'premium', name: 'Premium Membership', text: 'Every payout 2% bigger per level.', price: 25000, grows: 1.45, most: Infinity, apply: (g, n) => { g.tip += n * 0.02 } },
]

/** Used up by the next fling. */
export interface Extra {
  id: 'bomb' | 'bribe' | 'rage'
  name: string
  text: string
  price: number
}
export const EXTRAS: readonly Extra[] = [
  { id: 'bomb', name: 'Exploding Briefcase', text: 'Goes off at the first hard knock.', price: 4000 },
  { id: 'rage', name: 'Third Coffee', text: 'One extra tantrum.', price: 3000 },
  { id: 'bribe', name: 'Biscuits for the Adjuster', text: 'This claim pays 25% more.', price: 9000 },
]

/** What one person has. The shop may touch nothing else. */
export interface Wallet {
  cash: number
  owned: string[]
  worn: Worn
  upgrades: Partial<Record<Upgrade['id'], number>>
  stock: Partial<Record<Extra['id'], number>>
}
export const emptyWallet = (): Wallet => ({ cash: 0, owned: [], worn: {}, upgrades: {}, stock: {} })

/** What it costs to be dealt three other dares. */
export const REDEAL = 2000

/** One thing is always 40% off. It changes with every fling. */
export function onSale(stock: readonly Item[], owned: readonly string[], flings: number): string | null {
  const left = stock.filter((i) => !owned.includes(i.id))
  // no shelf is a multiple of 17, or the sale would stop moving
  return left[(flings * 17 + 3) % Math.max(1, left.length)]?.id ?? null
}
export const priceOf = (i: Item, sale: string | null): number => (i.id === sale ? Math.round((i.price * 0.6) / 100) * 100 : i.price)
export const upgradePrice = (u: Upgrade, level: number): number => Math.round((u.price * u.grows ** level) / 500) * 500

/** False, and nothing taken, if there is not enough. */
export function pay(w: Wallet, price: number): boolean {
  if (w.cash < price) return false
  w.cash -= price
  return true
}
export function buy(w: Wallet, i: Item, sale: string | null): boolean {
  if (w.owned.includes(i.id) || !pay(w, priceOf(i, sale))) return false
  w.owned.push(i.id)
  w.worn = { ...w.worn, [i.slot]: i.id }
  return true
}
/** What somebody has on in one line, whichever of it they put on first. */
export const wearing = (worn: Worn): string => SLOTS.map((s) => worn[s] ?? '').join()
/** Put on, or take off if it is already on. */
export function wear(w: Wallet, i: Item): void {
  if (!w.owned.includes(i.id)) return
  const { [i.slot]: now, ...rest } = w.worn
  w.worn = now === i.id ? rest : { ...rest, [i.slot]: i.id }
}
export function upgrade(w: Wallet, u: Upgrade): boolean {
  const level = w.upgrades[u.id] ?? 0
  if (level >= u.most || !pay(w, upgradePrice(u, level))) return false
  w.upgrades[u.id] = level + 1
  return true
}
export function stockUp(w: Wallet, e: Extra): boolean {
  if ((w.stock[e.id] ?? 0) >= 9 || !pay(w, e.price)) return false
  w.stock[e.id] = (w.stock[e.id] ?? 0) + 1
  return true
}
/** Take one of each extra out of the cupboard. */
export function useExtras(w: Wallet): Set<Extra['id']> {
  const used = new Set<Extra['id']>()
  for (const e of EXTRAS) {
    const n = w.stock[e.id] ?? 0
    if (n < 1) continue
    used.add(e.id)
    w.stock[e.id] = n - 1
  }
  return used
}

/** The person, plus what they have on, plus what has been done to the sling for them. */
export function gearOf(who: PersonId, w: Pick<Wallet, 'worn' | 'upgrades'>): Gear {
  const g = plainGear()
  addGear(g, PEOPLE[who].gear)
  for (const i of ITEMS) if (i.who === who && w.worn[i.slot] === i.id && i.does) addGear(g, i.does)
  for (const u of UPGRADES) u.apply(g, w.upgrades[u.id] ?? 0)
  return g
}
