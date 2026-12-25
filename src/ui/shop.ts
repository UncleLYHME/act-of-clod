import { money } from '../core/math.ts'
import { OUTFITS, outfitOf } from '../actor/outfits.ts'
import { refreshSave, sitter, type Save } from '../core/save.ts'
import type { Photos, PropId } from '../game/photos.ts'
import { shelf, SLOTS, SLOT_NAMES, type Item, type Slot } from '../rules/catalogue.ts'
import { PEOPLE, type PersonId } from '../rules/people.ts'
import { buy, EXTRAS, onSale, priceOf, stockUp, upgrade, upgradePrice, UPGRADES, wear, type Worn } from '../rules/shop.ts'
import { condition, hospitalBill } from '../rules/wear.ts'
import { h, replay } from './dom.ts'
import type { LivePage } from './hold.ts'

export interface ShopActions {
  /** Show clothes on the doll, paid for or not. */
  tryOn(worn: Worn): void
  /** Which department is open, so the camera can look at the right end of the doll. */
  open(tab: Tab): void
  sound(kind: 'pick' | 'cash' | 'denied'): void
  /** Something was bought or put on. */
  changed(): void
  leave(): void
  /** False when they cost more than there is. */
  hire(id: PersonId): boolean
  seat(id: PersonId): void
  discharge(): void
  photos(): Photos
}
export type Tab = Slot | 'kit' | 'people'
const TABS: readonly (readonly [Tab, string])[] = [['people', 'People'], ...SLOTS.map((s) => [s, SLOT_NAMES[s]] as const), ['kit', 'Supplies']]
/** Over the door, and out of the mouth of whoever is behind the till. */
const SHOPS: Record<PersonId, { motto: string; says: readonly string[] }> = {
  gary: { motto: 'If nobody asks, it is yours.', says: ['Somebody left that on a bus.', 'Suits you. It suited him too.', 'No refunds. No questions.', 'That one still has a name in it.', 'We found that twice.'] },
  nana: { motto: 'Everything washed. Mostly.', says: ['Ooh, that brings out your bruises.', 'That was my sister\'s. She floated off.', 'I will wrap it. In itself.', 'You will want a bigger size for the bandages.', 'All proceeds go to me.'] },
  dusty: { motto: 'Breaks on purpose. Usually.', says: ['The last one to wear that was very brave.', 'It is only on fire sometimes.', 'Sugar glass. No, wait. Glass.', 'You sign here, here and on the plaster.', 'Looks great from forty metres.'] },
  unit: { motto: 'Previously somebody else.', says: ['Compatible. Probably.', 'That part is not in the manual.', 'Warranty void on contact with town.', 'It came off a perfectly good fridge.', 'Beep. That is the price.'] },
}

/** One thing on a shelf. */
interface Ware {
  id: string
  name: string
  /** Puts the picture in, now or as soon as it has been taken. */
  photo: (frame: HTMLImageElement) => void
  text: string | readonly [good: string, bad: string]
  tag?: string
  kind?: string
  /** Null when there is nothing to pay. */
  price: number | null
  was?: number
  label: string
  pressed?: boolean
  /** What gets stamped on it. */
  stamp?: string
  act: () => boolean
}

/** Nothing yet, in a frame of the right size. */
const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

/** Everybody has their own gift shop. Point at something to see it on; the button is what costs money. */
export function shopPage(save: Save, act: ShopActions, start: Tab = 'people', justHired = false): LivePage {
  const me = sitter(save), items = shelf(save.outfit), { shop } = PEOPLE[save.outfit], owner = outfitOf(save.outfit).name.replace(' Clod', ''), { motto, says } = SHOPS[save.outfit], photos = act.photos()
  let tab = start, tried: string | null = null, shown = me.cash, words = 0, busy = 0
  const cash = h('output', { 'aria-label': `${owner} has` }, money(me.cash)), said = h('p', { class: 'patter', 'aria-live': 'polite' }, `${owner}'s own shop. Nobody else can wear any of it.`)
  const till = h('div', { class: 'till' }, h('div', { class: 'till-top' }, h('small', {}, `${owner} has`), cash), h('div', { class: 'drawer' }, h('i'), h('i'), h('i'), h('i')))
  const tabs = h('div', { class: 'shop-tabs', role: 'group', 'aria-label': 'Departments' }), list = h('ul', { class: 'shop-list' })
  const sale = onSale(items, me.owned, save.flings)

  const show = (i: Item | null): void => {
    if ((i?.id ?? null) === tried) return
    tried = i?.id ?? null
    if (i && busy <= 0) said.textContent = says[words++ % says.length] ?? ''
    act.tryOn(i ? { ...me.worn, [i.slot]: i.id } : me.worn)
  }
  /** Redraw after a purchase, and leave the keyboard where it was. */
  const done = (ok: boolean, o: Ware, short: number): void => {
    act.sound(!ok ? 'denied' : o.price === null ? 'pick' : 'cash')
    if (ok) act.changed()
    // whoever is in the chair now has a shop of their own on top of this one, and this one may not send for pictures any more
    if (!list.isConnected) return
    if (o.price !== null) {
      said.textContent = ok ? 'Sold. No receipts, no refunds.' : `${money(short)} short. Go and hit something.`
      busy = 2.5
      replay(till, ok ? 'ring' : 'short', ok ? 'short' : 'ring')
    }
    tried = null
    act.tryOn(me.worn)
    draw()
    const card = list.querySelector<HTMLElement>(`[data-id="${o.id}"]`)
    if (ok && o.stamp) card?.append(h('b', { class: 'sold', 'aria-hidden': true }, o.stamp))
    card?.querySelector('button')?.focus({ preventScroll: true })
  }
  const ware = (o: Ware): HTMLElement => {
    const short = o.price !== null && o.price > me.cash
    const b = h('button', { class: `btn ${o.price === null ? 'quiet' : 'main'}`, type: 'button', 'aria-label': `${o.label} ${o.name}${o.price === null ? '' : `, ${money(o.price)}`}`, 'aria-disabled': short ? 'true' : undefined, 'aria-pressed': o.pressed === undefined ? undefined : String(o.pressed) }, o.was ? h('s', {}, money(o.was)) : null, o.price === null ? o.label : money(o.price))
    b.addEventListener('click', () => {
      // another tab may have been shopping: show what things cost now, and let them think again
      refreshSave(save)
      if (stock() !== priced) return draw()
      done(!short && o.act(), o, (o.price ?? 0) - me.cash)
    })
    const text = typeof o.text === 'string' ? [h('span', {}, o.text)] : [h('span', { class: 'good' }, o.text[0]), h('span', { class: 'bad' }, o.text[1])]
    const frame = h('img', { src: EMPTY, alt: '', draggable: 'false' })
    o.photo(frame)
    return h('li', { class: `ware ${o.kind ?? ''}`, 'data-id': o.id }, h('div', { class: 'shelf' }, frame, o.tag ? h('em', {}, o.tag) : null), h('div', { class: 'about' }, h('strong', {}, o.name), ...text), b)
  }
  const prop = (id: PropId) => (frame: HTMLImageElement): void => photos.prop(id, frame)
  /** Everything a price depends on, and what it was when the shelves were last filled. */
  const stock = (): string => JSON.stringify([me.cash, me.owned, me.upgrades, me.stock, me.wear, save.hired])
  let priced = ''
  const draw = (): void => {
    const at = list.scrollTop
    priced = stock()
    photos.forget()
    tabs.replaceChildren(...TABS.map(([id, name]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(id === tab), 'data-tab': id }, name, sale && items.some((i) => i.id === sale && i.slot === id) ? h('i', { title: 'Something here is on sale' }, 'Sale') : null)
      b.addEventListener('click', () => {
        tab = id
        act.sound('pick')
        act.open(id)
        show(null)
        draw()
        list.scrollTop = 0
        const now = tabs.querySelector<HTMLElement>(`[data-tab="${id}"]`)
        now?.focus({ preventScroll: true })
        now?.scrollIntoView({ block: 'nearest', inline: 'center' })
      })
      return b
    }))
    if (tab === 'people') {
      const bill = hospitalBill(me.wear)
      list.replaceChildren(
        ...OUTFITS.map((o) => {
          const { fee, pro, con } = PEOPLE[o.id], hired = save.hired.includes(o.id), here = save.outfit === o.id
          return ware({ id: o.id, name: o.name, photo: (frame) => photos.person(o.id, save.people[o.id], frame), text: [pro, con], tag: hired && !here ? `Has ${money(save.people[o.id].cash)}` : '', kind: here ? 'on' : '', price: hired ? null : fee, label: here ? 'Playing' : hired ? 'Play as' : 'Hire', ...(hired ? { pressed: here } : {}), act: () => { if (!hired && !act.hire(o.id)) return false; act.seat(o.id); return true } })
        }),
        ...(bill ? [ware({ id: 'hospital', name: 'Night in hospital', photo: prop('hospital'), text: `${owner}: ${condition(me.wear)}. This heals everything.`, kind: 'wide', price: bill, label: 'Heal', stamp: 'Healed', act: () => { act.discharge(); return true } })] : []))
    } else if (tab === 'kit') {
      list.replaceChildren(
        h('li', { class: 'head' }, 'For the next fling'),
        ...EXTRAS.map((e) => {
          const n = me.stock[e.id] ?? 0
          return ware({ id: e.id, name: e.name, photo: prop(e.id), text: e.text, tag: n ? `You have ${n}` : '', price: n >= 9 ? null : e.price, label: n >= 9 ? 'Full' : 'Buy', stamp: 'Yours', act: () => stockUp(me, e) })
        }),
        h('li', { class: 'head' }, 'For good'),
        ...UPGRADES.map((u) => {
          const n = me.upgrades[u.id] ?? 0, full = n >= u.most
          return ware({ id: u.id, name: u.name, photo: prop(u.id), text: u.text, tag: n ? `Level ${n}` : '', price: full ? null : upgradePrice(u, n), label: full ? 'Maxed' : 'Buy', stamp: 'Better', act: () => upgrade(me, u) })
        }))
    } else {
      list.replaceChildren(...items.filter((i) => i.slot === tab).map((i) => {
        const own = me.owned.includes(i.id), on = me.worn[i.slot] === i.id, cheap = !own && i.id === sale
        const li = ware({ id: i.id, name: i.name, photo: (frame) => photos.item(i, frame), text: i.text, tag: cheap ? '40% off until you fling' : own ? 'Yours' : '', kind: `${on ? 'on' : ''} ${cheap ? 'cheap' : ''}`, price: own ? null : priceOf(i, sale), ...(cheap ? { was: i.price } : {}), label: own ? (on ? 'Take off' : 'Wear') : 'Buy', ...(own ? { pressed: on } : {}), ...(own ? {} : { stamp: 'Sold' }), act: () => { if (!own) return buy(me, i, sale); wear(me, i); return true } })
        li.addEventListener('pointerenter', () => show(i))
        li.addEventListener('click', () => show(i))
        li.addEventListener('focusin', () => show(i))
        return li
      }))
    }
    list.scrollTop = at
  }
  list.addEventListener('pointerleave', () => show(null))
  act.open(tab)
  draw()
  if (justHired) said.textContent = `${owner} is in the chair now. This is their shop.`
  const back = h('button', { class: 'btn', type: 'button', 'data-focus': true, 'data-back': true }, 'Back')
  back.addEventListener('click', act.leave)
  return {
    node: h('section', { class: `shop-page at-${save.outfit}`, 'aria-label': shop },
      h('div', { class: 'awning', 'aria-hidden': true }, h('i')),
      h('header', {}, h('h2', {}, shop), h('p', {}, motto)),
      tabs, list, h('footer', {}, back, said, till)),
    gone: () => photos.close(),
    tick(dt) {
      photos.tick()
      busy -= dt
      if (shown === me.cash) return
      // the drums on the till roll round
      shown = Math.abs(me.cash - shown) < 60 ? me.cash : shown + (me.cash - shown) * Math.min(1, dt * 9)
      cash.textContent = money(Math.round(shown))
    },
  }
}
