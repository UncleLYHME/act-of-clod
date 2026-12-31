import { money } from '../core/math.ts'
import { refreshSave, sitter, storeSave, type Save } from '../core/save.ts'
import { speedText } from '../core/speed.ts'
import type { Showroom } from '../game/showroom.ts'
import { burst } from '../rules/nitrous.ts'
import { DEPARTMENTS, fitMotor, SLOTS, type Part, type Slot } from '../rules/tuning.ts'
import { button, h, svg } from './dom.ts'
import type { LivePage } from './hold.ts'

type Sound = (cue: 'cash' | 'pick' | 'denied') => void

function turntable(view: Showroom) {
  const field = h('div', { class: 'turntable', 'aria-label': 'Drag to turn the car' })
  const arrow = (way: number) => {
    const b = button('', () => view.turn(way * Math.PI / 4), { class: 'quiet' })
    b.setAttribute('aria-label', way < 0 ? 'Turn left' : 'Turn right')
    b.append(svg('svg', { viewBox: '0 0 32 24', 'aria-hidden': 'true' },
      svg('path', { d: 'M22 18c5-1 8-3 8-6 0-4-7-7-15-7S2 8 2 12c0 3 4 6 11 6m-5-5 6 5-6 5',
        fill: 'none', stroke: 'currentColor', 'stroke-linejoin': 'round', 'stroke-width': 2.5,
        transform: way > 0 ? 'translate(32 0) scale(-1 1)' : '' })))
    return b
  }
  let x = 0
  field.addEventListener('pointerdown', e => {
    field.setPointerCapture(e.pointerId)
    x = e.clientX
  })
  field.addEventListener('pointermove', e => {
    if (!field.hasPointerCapture(e.pointerId) || e.clientX === x) return
    view.turn((e.clientX - x) * 5 / field.clientWidth)
    x = e.clientX
  })
  return { field, left: arrow(-1), right: arrow(1) }
}

/** Try parts in any order. The till sees only what is on the car when
 * the player accepts the itemised bill. Leaving the page always refits
 * the last saved order, including purchases from another tab. */
export function workshopPage(save: Save, view: Showroom, sound: Sound, resume: () => void): LivePage {
  const { vehicle } = view
  refreshSave(save)
  let bill = vehicle.quote(save.tuning)
  const slots = SLOTS.filter(s => bill.parts.some(p => p.slot === s))
  let slot: Slot = 'paint', review = false, paid = false
  const { field, left, right } = turntable(view)
  const zoom = button('Whole car', () => view.focus(slot, !view.detail), { class: 'quiet' })
  const area = h('div', { class: 'inspection' }, field, h('div', { class: 'angles' }, left, zoom, right))
  const tabs = h('div', { class: 'shop-tabs', role: 'group', 'aria-label': 'Parts' })
  const list = h('ul', { class: 'parts-list' })
  const stats = h('div', { class: 'figures', 'aria-label': 'Performance' })
  const cash = h('output', { 'aria-label': 'Cash' })
  const total = h('p', { class: 'balance', role: 'status' })
  const title = h('h2', {}, 'Clod Customs')
  const header = h('header', {}, h('div', {}, title, h('strong', {}, vehicle.car.spec.name)), cash)
  const back = button('Cancel', () => {
    sound('pick')
    if (!review) return resume()
    review = false
    view.focus(slot)
    display()
    action.focus()
  }, { class: 'quiet' })
  back.dataset.back = ''
  const action = button('Review', () => {
    if (paid || !bill.changed) return
    refreshSave(save)
    const wallet = sitter(save)
    if (!review || wallet.cash < bill.price) {
      review = wallet.cash >= bill.price
      sound(review ? 'pick' : 'denied')
      display()
      if (review) back.focus()
      return
    }
    const result = bill.confirm(save, wallet)
    if (result === 'fitted') {
      paid = true
      storeSave(save)
      sound('cash')
      resume()
    } else {
      sound('denied')
      bill = vehicle.quote(save.tuning)
      review = false
      display()
      total.textContent = 'Order changed in another tab. Try again.'
      total.classList.add('short')
    }
  }, { class: 'main' })
  const order = h('section', { class: 'work-order', 'aria-label': 'Clod Customs' }, header, tabs, list, stats, total,
    h('footer', { class: 'row' }, back, action))

  function department(s: Slot): HTMLButtonElement {
    const b = h('button', { type: 'button', 'data-tab': s, 'aria-pressed': String(s === slot) }, DEPARTMENTS[s])
    if (s === 'paint') b.dataset.focus = ''
    if (bill.modified(s)) b.classList.add('changed')
    b.addEventListener('click', () => {
      slot = s
      view.focus(s)
      sound('pick')
      display()
      list.scrollTop = 0
      tabs.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
    })
    return b
  }

  function partName(part: Part | undefined, refill: boolean): string {
    if (refill) return bill.fitted.boost ? 'Refill bottle' : 'Fit & refill'
    return part?.name ?? 'Factory'
  }

  function choice(part?: Part, refill = false): HTMLElement {
    const id = part?.id, fitted = bill.fitted[slot] === id
    const selected = refill ? bill.filling : (slot !== 'boost' || !bill.filling) && bill.fit[slot] === id
    const price = !part || !bill.cost(part) ? 'Free' : money(bill.cost(part))
    const label = refill ? money(bill.refillCost) : fitted ? 'Fitted' : part && bill.owns(part) ? 'Owned' : price
    const b = h('button', { type: 'button', 'data-part': refill ? 'refill' : id ?? 'stock', 'aria-pressed': String(selected) },
      h('strong', {}, partName(part, refill)), h('span', {}, label))
    if (slot === 'paint') {
      const swatch = h('i', { 'aria-hidden': 'true' })
      swatch.style.backgroundColor = '#' + (part?.colour ?? vehicle.car.spec.axles!.paint).toString(16).padStart(6, '0')
      b.prepend(swatch)
    }
    b.addEventListener('click', () => {
      const y = list.scrollTop
      if (refill) bill.refill()
      else bill.choose(slot, id)
      sound('pick')
      display()
      list.scrollTop = y
      list.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
    })
    return h('li', {}, b)
  }

  function receipt(s: Slot): HTMLElement {
    const part = bill.parts.find(p => p.id === bill.fit[s])
    const refill = s === 'boost' && bill.filling
    return h('li', {}, h('span', {}, DEPARTMENTS[s]), h('strong', {}, partName(part, refill)),
      h('b', {}, money(refill ? bill.refillCost : part ? bill.cost(part) : 0)))
  }
  function display(): void {
    const { cash: funds } = sitter(save), left = funds - bill.price
    cash.textContent = money(funds)
    title.textContent = review ? 'Work order' : 'Clod Customs'
    list.classList.toggle('invoice', review)
    tabs.hidden = review
    tabs.replaceChildren(...(review ? [] : slots.map(department)))
    list.replaceChildren(...(review ? slots.filter(s => bill.modified(s)).map(receipt) :
      [choice(), ...bill.parts.filter(p => p.slot === slot).map(p => choice(p))]))
    if (!review && slot === 'boost' && bill.refillCost) list.append(choice(undefined, true))
    vehicle.show(bill.fit)
    if (review) {
      list.scrollTop = 0
      view.focus('paint')
    }
    zoom.hidden = review || slot === 'paint'
    const was = fitMotor(vehicle.motor, bill.fitted), now = fitMotor(vehicle.motor, bill.fit)
    const speed = (v: number) => speedText(v, save.settings.mph)
    const change = (name: string, old: string, next: string) =>
      h('div', {}, h('span', {}, name), old !== next && h('s', {}, old), h('b', {}, next))
    if (!review && slot === 'boost') {
      const seconds = (s: number) => s > 0 && s < .1 ? '<0.1 s' : s.toFixed(1) + ' s'
      const left = bill.fitted.boost ? seconds(bill.remaining ?? 0) : 'None'
      stats.replaceChildren(change('Nitrous', left, bill.fit.boost ? seconds(bill.charge) : 'None'),
        change('Under boost', speed(now.top), speed(bill.fit.boost ? burst(now).top : now.top)))
    } else {
      stats.replaceChildren(change('Top speed', speed(was.top), speed(now.top)),
        change('Acceleration', was.pull.toFixed(1) + ' m/s²', now.pull.toFixed(1) + ' m/s²'))
    }
    total.textContent = left < 0 ? money(-left) + ' short' : bill.changed ? money(left) + ' left after fitting' : 'Preview parts for free'
    total.classList.toggle('short', left < 0)
    back.textContent = review ? 'Edit' : 'Cancel'
    action.textContent = (review ? 'Fit' : 'Review') + (bill.changed ? ' · ' + money(bill.price) : '')
    action.disabled = !bill.changed
    action.setAttribute('aria-disabled', String(!bill.changed || left < 0))
  }
  display()
  return {
    node: h('div', { class: 'customs' }, area, order),
    tick(dt) {
      view.frame(field, dt)
      const label = view.detail ? 'Whole car' : 'Detail'
      if (zoom.textContent !== label) zoom.textContent = label
    },
    gone() {
      refreshSave(save)
      vehicle.restore(save.tuning)
      view.close()
    },
  }
}
