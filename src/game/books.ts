import type { Rng } from '../core/math.ts'
import { sitter, storeSave, type Save } from '../core/save.ts'
import { OUTFITS } from '../actor/outfits.ts'
import { rankName, rankOf, UNLOCKS } from '../rules/career.ts'
import { CLAUSE_BONUS, newlyMet } from '../rules/clauses.ts'
import { darePay, dareText, progress, topUp } from '../rules/dares.ts'
import type { Gear } from '../rules/gear.ts'
import { PEOPLE } from '../rules/people.ts'
import { weather } from '../rules/wear.ts'
import type { Town } from '../world/town.ts'
import type { Fling } from './fling.ts'
import { SKITTLE_BONUS, type Mode } from './modes.ts'

/** Lines under the damage: what for, and how much. */
export type Extras = [string, number][]

const fives = (n: number): number => Math.round(n / 5) * 5
/** What somebody gets on top, or loses, for being who they are. */
const tipOn = (total: number, { tip }: Gear): Extras => (Math.round(tip * 100) ? [[`${tip > 0 ? 'Bonus' : 'Uninsured'}, ${Math.round(tip * 100)}%`, fives(total * tip)]] : [])

/** Everything a fling was worth, into the wallet and the career of whoever flew it. */
export function settleFling(o: { save: Save; fling: Fling; town: Town; mode: Mode; round: number; banked: number; gear: Gear; bribed: boolean; rng: Rng }): { extras: Extras; payout: number; was: number; over: boolean; best: number; record: boolean } {
  const { save, fling, mode } = o, me = sitter(save), { claim } = fling
  const facts = fling.facts(), clauses = newlyMet(facts, new Set(save.clauses)), extras: Extras = clauses.map((c) => [`Clause: ${c.title}`, CLAUSE_BONUS])
  const won = save.dares.filter((d) => progress(d, facts) >= d.n)
  for (const d of won) extras.push([`Dare: ${dareText(d, save.settings.mph)}`, darePay(d)])
  let over = o.round + 1 >= mode.flings
  if (mode.id === 'strike') {
    const down = o.town.skittlesDown()
    over ||= down === 10
    if (over) {
      extras.push([`Skittles dispersed, ${down} of 10`, down * SKITTLE_BONUS])
      if (down === 10) extras.push([`Settled in ${o.round + 1}`, (mode.flings - o.round) * 5000])
    }
  }
  if (o.bribed) extras.push(['Biscuits, accepted', fives(claim.total * 0.25)])
  extras.push(...tipOn(claim.total, o.gear))
  const payout = claim.total + extras.reduce((a, [, n]) => a + n, 0), banked = o.banked + payout
  // secrets have been paid for already
  const before = save.lifetime - fling.advance, was = rankOf(before)
  save.lifetime = before + payout
  me.cash += payout - fling.advance
  save.clauses.push(...clauses.map((c) => c.id))
  me.wear = weather(me.wear, claim.hurt, o.gear.soft)
  save.daresDone += won.length
  save.dares = topUp(o.rng, save.dares.filter((d) => !won.includes(d)), rankOf(save.lifetime), won.map((d) => d.what))
  const old = save.best[mode.id] ?? 0, record = over && banked > old
  if (record) save.best[mode.id] = banked
  storeSave(save)
  return { extras, payout, was, over, best: Math.max(old, record ? banked : 0), record }
}

/** Back from a walk. Dares and firsts are for people who are thrown, and it is nobody's best fling. Null when there is nothing to pay. */
export function settleWalk(save: Save, { claim, advance }: Pick<Fling, 'claim' | 'advance'>, gear: Gear): { extras: Extras; payout: number; was: number } | null {
  // secrets have been paid for already, in full
  const me = sitter(save), due = claim.total - advance, extras = tipOn(due, gear), owed = due + extras.reduce((a, [, n]) => a + n, 0), was = rankOf(save.lifetime - advance)
  me.wear = weather(me.wear, claim.hurt, gear.soft, 0)
  save.lifetime += owed
  me.cash += owed
  storeSave(save)
  return due > 0 ? { extras, payout: advance + owed, was } : null
}

/** Promotions, and people who can suddenly be afforded. */
export function goodNews(save: Save, payout: number, was: number): string[] {
  const { cash } = sitter(save), rank = rankOf(save.lifetime)
  const news = OUTFITS.filter((o) => !save.hired.includes(o.id) && cash >= PEOPLE[o.id].fee && cash - payout < PEOPLE[o.id].fee).map((o) => `You can now afford to hire ${o.name}. See the store.`)
  if (rank > was) news.unshift(`Promoted to rank ${rank}: ${rankName(rank)}.`, ...UNLOCKS.filter((u) => u.rank > was && u.rank <= rank).map((u) => `${u.name}. ${u.what}.`))
  return news
}
