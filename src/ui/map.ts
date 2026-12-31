import { floorName, roomName, type Address, type Destination, type Guide, type Inside } from '../game/guide.ts'
import type { Suite } from '../world/shell.ts'
import { button, h } from './dom.ts'
import { drawFloor } from './floor-map.ts'
import { routesPage } from './routes.ts'
import { downtown, drawMap, hit, projection, type Area } from './atlas.ts'
import { ink, key } from './pictograms.ts'
import type { Landmark } from '../game/places.ts'
import type { Trail } from '../game/directions.ts'
import { PRIZES } from '../rules/outings.ts'
import { money } from '../core/math.ts'

const direction = (angle: number): number => angle * 180 / Math.PI

/** Only scroll the index. The floor buttons and the way back stay in view. */
export function revealPin(list: HTMLOListElement): void {
  queueMicrotask(() => {
    const row = list.querySelector<HTMLElement>('button:focus') ?? list.querySelector<HTMLElement>('[aria-pressed="true"]') ?? list.querySelector<HTMLElement>('.nearest')
    if (!row) return
    const a = list.getBoundingClientRect(), b = row.getBoundingClientRect()
    list.scrollTop += (b.top + b.bottom - a.top - a.bottom) / 2
  })
}

function routeNote(g: Guide): string {
  const next = g.room && !g.room.through ? roomName(g.room) : g.target?.name
  return `${g.trial?.course.route.name} · ${g.progress} → ${next}`
}

/** A pin in the index also works with the controller, without pointing at a canvas. */
export function mapPage(g: Guide, back: HTMLButtonElement, resume: () => void, view: 'here' | Area | 'routes' = 'here',
  trails = new Map<Destination, Trail | null>()): HTMLElement {
  const change = (to: typeof view): void => {
    const page = back.closest('.sheet')
    if (!page) return
    page.replaceChildren(mapPage(g, back, resume, to, trails))
    const focus = page.querySelector<HTMLButtonElement>('.survey header [aria-pressed=true]') ?? back
    focus.focus({ preventScroll: true })
  }
  const inside = !!g.here && !!g.inside && !g.gear
  if (view === 'routes') return routesPage(g, back, resume, () => change('street'))
  if (view === 'here' && !g.gear && g.here && g.inside) return floorPage(g, g.here, g.inside, back, resume, () => change('street'))
  // Always open on an active pin. Without one, the nearest sheet
  // should have the player on it, even at the far end of the pier.
  const out = !downtown(g.at.x, g.at.z)
  const wide = view === 'places' || view === 'here' && (g.target ? !g.target.building && g.target !== g.lookout : out)
  const area = wide ? 'places' : 'street'
  // The world is paused while the map is open. Reuse the same route
  // for the printed distance, the closest unvisited shops and the ink.
  const trail = (a: Destination): Trail | null => {
    if (!trails.has(a)) trails.set(a, g.available(a) ? g.routeTo(a) : null)
    return trails.get(a) ?? null
  }
  const metres = (a: Destination): number => trail(a)?.metres ?? g.metres(a)
  const range = (a: Destination): string => `${trail(a) ? '' : '≈'}${metres(a)} m`
  const spoken = (a: Destination): string => `${metres(a)} metres${trail(a) ? '' : ' in a straight line'}`
  const { width, height } = projection[area]
  const canvas = h('canvas', { width, height,
    'aria-label': wide ? 'Town map. Choose a place or use the list.' : 'Street map. Choose an address or use the list.' })
  const set = (a: Destination | null): void => {
    if (a && (g.trial || !g.available(a))) return
    g.pin(a)
    resume()
  }
  const list = h('ol', { class: 'directory', 'aria-label': g.trial ? 'Finish or end the route to move the pin.' : wide ? 'Pick a place to pin' : 'Pick an address to pin' })
  const progress = g.inspections
  const bonus = PRIZES.find(p => p.at > g.completed)
  const trip = bonus ? `Finish activities for stamps. ${money(bonus.fee)} at ${bonus.at}.` : 'Every place stamped! Pin one to play again.'
  const wreck = !g.trial && g.recovery.offer
  const towBay = wreck && g.town.garages.dispatch(wreck)
  const blocked = !!wreck && !towBay
  const service = blocked ? 'Clear the repair bay before calling a tow.'
    : wreck && wreck.spec.axles?.tank?.empty ? 'Free tow and a quarter tank at the garage.' : towBay ? 'Tow to ' + towBay.name + ' for free.' : ''
  const hint = wreck ? service : inside || g.tower ? '≈ Straight-line distances. Go outside for directions.'
    : g.target === g.garage || g.target === g.fuel || g.target === g.customs ? g.target.tip : wide ? trip
    : progress.count === progress.total ? `All ${progress.total} rooms inspected!`
    : progress.count ? `${progress.count}/${progress.total} rooms · Visit a whole floor for a bonus.` : 'Pin a stop. Walk through its door to earn a stamp.'
  const caption = h('p', { class: 'byline' }, g.trial ? routeNote(g) : hint)
  const heading = h('h2', {}, wide ? 'Town map' : 'Field visits')
  const tabs = g.trial ? null : h('div', { class: 'shop-tabs', role: 'group', 'aria-label': 'Street map' },
    ...([['street', 'Addresses'], ['places', 'Places']] as const).map(([id, name]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(area === id), class: id + '-button' }, name)
      b.addEventListener('click', () => { if (area !== id) change(id) })
      return b
    }))
  const clear = h('button', { type: 'button', class: 'btn quiet', hidden: !g.target }, g.trial ? 'End route' : 'Clear pin')
  clear.addEventListener('click', () => set(null))
  // The list doubles as a key, also while stepping through it on a pad.
  const rows = new Map<Destination, HTMLButtonElement>()
  let lit: Destination | undefined
  const paint = (): void => drawMap(canvas, g, area, lit, lit ? trail(lit) : g.trail)
  const highlight = (a?: Destination): void => {
    if (g.trial || a === lit) return
    if (lit) rows.get(lit)?.classList.remove('preview')
    lit = a
    if (lit) rows.get(lit)?.classList.add('preview')
    paint()
    caption.textContent = wreck && lit === g.garage ? service : lit === g.fuel && !g.available(lit) ? 'Petrol station closed'
      : lit && !lit.building ? lit.tip : hint
  }
  const row = (b: HTMLButtonElement, a: Destination): void => {
    rows.set(a, b)
    b.addEventListener('click', () => set(a))
    b.addEventListener('focus', () => {
      b.scrollIntoView({ block: 'nearest' })
      highlight(a)
    })
    b.addEventListener('blur', () => highlight())
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') highlight(a) })
    list.append(h('li', {}, b))
  }
  list.addEventListener('pointerleave', () => highlight())
  // Keep the numbers in street order. Open the directory at the closest missing stamp.
  const nearest = wide || g.target ? null : g.addresses.filter(a => !a.visited && a.building.structure.standing)
    .sort((a, b) => metres(a) - metres(b))[0]
  if (!wide) g.addresses.forEach((a, i) => {
    const selected = g.target === a
    const rooms = progress.progress(a)
    const status = !a.building.structure.standing ? 'Closed' : selected ? g.trial ? 'Next' : 'Pinned'
      : rooms || (a.visited ? 'Filed' : nearest === a ? g.count ? 'Nearest new' : 'Nearest' : '')
    const distance = status === 'Closed' ? '' : range(a)
    const label = `${i + 1}. ${a.name}, ${a.visited ? 'visited' : 'unvisited'}` + (distance ? ', ' + spoken(a) : '') +
      (rooms === '✓' ? ', all rooms' : rooms ? ', rooms ' + rooms : '') + (nearest === a ? ', nearest unvisited' : '')
    const b = h('button', { type: 'button', 'aria-pressed': String(selected), class: a.visited ? 'checked' : '', 'aria-label': selected || status === 'Closed' ? label + ', ' + status : label },
      h('b', {}, String(i + 1)), h('span', {}, a.name), h('small', {}, status, status && distance && ' · ', distance))
    b.disabled = !a.building.structure.standing
    if (nearest === a) b.classList.add('nearest')
    if (g.trial) b.setAttribute('aria-disabled', 'true')
    row(b, a)
  })
  const add = (a: Landmark): void => {
    const open = g.available(a), chosen = a === g.target
    const done = g.stamped(a)
    const tag = !open ? 'Closed' : chosen ? 'Pinned · ' : ''
    const icon = h('b', { class: 'map-symbol' }, key(a.symbol))
    icon.style.backgroundColor = open ? ink(a.symbol) : '#696965'
    const item = h('button', { type: 'button', disabled: !open, 'aria-pressed': String(chosen), class: done ? 'checked' : '',
      'aria-disabled': g.trial ? 'true' : undefined, 'aria-label': `${a.name}. ${a.tip}. ${done ? 'Completed. ' : ''}${tag}${open ? spoken(a) : ''}` },
      icon, h('span', {}, a.name), h('small', {}, done ? '✓ ' : '', tag, open && range(a)))
    row(item, a)
  }
  if (wide) g.places.forEach(add)
  else add(g.lookout)
  revealPin(list)
  canvas.addEventListener('click', (e) => {
    const a = hit(canvas, e, g, area)
    if (a) set(a)
  })
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') highlight(hit(canvas, e, g, area) ?? undefined)
  })
  canvas.addEventListener('pointerleave', () => highlight())
  // A large atlas reduced to a phone screen drops strokes from the icons.
  // Draw at twice the displayed resolution and keep rounding out of layout.
  canvas.style.aspectRatio = `${width} / ${height}`
  new ResizeObserver(([box], observer) => {
    if (!canvas.isConnected) return observer.disconnect()
    if (!box?.contentRect.width || !canvas.offsetWidth) return
    // The UI also zooms on large monitors. Measure that separately from
    // the screen density, which can differ from the compositor's.
    const zoom = canvas.getBoundingClientRect().width / canvas.offsetWidth
    const w = Math.min(1440, Math.round(box.contentRect.width * zoom * devicePixelRatio * 2))
    if (!w || w === canvas.width) return
    canvas.width = w
    canvas.height = Math.round(w * height / width)
    paint()
  }).observe(canvas)
  paint()
  const repairs = wreck ? button(blocked ? 'Bay busy' : 'Call tow', () => {
    if (g.requestTow(wreck)) resume()
  }, { class: 'repairs-button dispatch' }) :
    g.showGarage && g.target !== g.garage ? button('Repairs', () => set(g.garage), { class: 'repairs-button' }) : null
  const fuel = !g.trial && !inside && g.target !== g.fuel && (!g.vehicle || g.vehicle.spec.axles?.tank)
    ? button(g.available(g.fuel) ? 'Fuel' : 'Closed', () => set(g.fuel), { class: 'fuel-button' }) : null
  const customs = !g.trial && !inside && !wreck && g.target !== g.customs
    ? button('Tune', () => set(g.customs), { class: 'customs-button' }) : null
  for (const [b, stop] of [[repairs, g.garage], [fuel, g.fuel], [customs, g.customs]] as const) {
    if (!b) continue
    b.disabled = stop === g.garage ? blocked : !g.available(stop)
    if (b.disabled && stop === g.fuel) b.setAttribute('aria-label', 'Petrol station closed')
    b.prepend(key(stop.symbol))
    b.addEventListener('focus', () => highlight(stop))
    b.addEventListener('blur', () => highlight())
    b.addEventListener('pointerenter', () => highlight(stop))
    b.addEventListener('pointerleave', () => highlight())
  }
  const total = h('b', {}, h('span', {}, wide ? `${g.completed} / ${g.places.length}` : `${g.count} / ${g.addresses.length}`),
    wide ? ' places' : ' addresses')
  const arrow = g.trail ? 'Solid line to drive, dots to walk.' : wide ? 'Pin a place for directions.' : out ? 'Open Places to see your position.' : 'The red arrow shows where you are.'
  return h('section', { class: g.trial ? 'atlas survey on-route' : 'atlas survey' }, h('header', {}, heading, tabs, total),
    caption, h('div', { class: 'fold' }, canvas, list),
    h('footer', { class: 'row' }, back, repairs, fuel, customs, inside && button('Rooms', () => change('here')),
      !g.trial && button('Routes', () => change('routes'), { class: 'routes-button' }), clear,
      !inside && h('span', {}, g.trial ? 'Finish the route to move the pin.' : arrow)))
}

/** A directory that uses the same floor plans, doors and visit records as the pocket map. */
function floorPage(g: Guide, address: Address, at: Inside, back: HTMLButtonElement, resume: () => void, street: () => void): HTMLElement {
  const floors = address.floors.filter(f => !f.rooms.length || f.rooms.some(r => !r.lost))
  let index = Math.max(0, floors.findIndex(f => f.level === at.level))
  const canvas = h('canvas', { width: 832, height: 832 })
  const list = h('ol', { class: 'directory', 'aria-label': g.trial ? 'Rooms along the route. Finish or end the route to move the pin.' : 'Pick a room to pin' })
  const heading = h('h2', { 'aria-live': 'polite' })
  const note = h('p', { class: 'byline', 'aria-live': 'polite' })
  const pin = (room: Suite | null): void => {
    if (room && g.trial) return
    g.pin(room ? address : null, room)
    resume()
  }
  const below = button('Down', () => turn(-1)), above = button('Up', () => turn(1))
  function turn(step: number): void {
    const floor = floors[index + step]
    if (!floor) return
    index += step
    const count = drawFloor(canvas, g, at, floor, pin)
    below.disabled = index === 0
    above.disabled = index + 1 >= floors.length
    heading.textContent = floorName(floor.level)
    note.textContent = g.trial ? routeNote(g) : `${address.name} · ${count}`
    list.replaceChildren()
    if (!floor.rooms.length) list.append(h('li', { class: 'byline' }, 'Open boardroom. The stairs continue on the far side of the rail.'))
    for (const room of floor.rooms) {
      if (room.lost) continue
      const checked = g.inspections.has(room)
      const title = !checked && room.room.secret ? 'Private room' : room.room.name
      const label = room.through ? roomName(room) : title
      const mark = room === g.room ? g.trial ? 'Next' : 'Pinned' : room === at.suite ? 'Here' : checked ? '✓' : ''
      const row = h('button', { type: 'button', class: checked ? 'checked' : '', 'aria-pressed': String(room === g.room),
        'aria-label': `${g.trial ? '' : 'Pin '}${roomName(room)}, ${title}, ${room === at.suite ? 'you are here' : checked ? 'visited' : 'unvisited'}${room === g.room ? ', ' + mark : ''}` },
      h('b', {}, room.through ? '↗' : String(room.number)), h('span', {}, label), h('small', {}, mark))
      if (g.trial) row.setAttribute('aria-disabled', 'true')
      row.addEventListener('click', () => pin(room))
      row.addEventListener('focus', () => row.scrollIntoView({ block: 'nearest' }))
      list.append(h('li', {}, row))
    }
    list.scrollTop = 0
    revealPin(list)
    if (step && (above.disabled || below.disabled)) (above.disabled ? below : above).focus()
  }
  turn(0)
  return h('section', { class: g.trial ? 'atlas floor-plan on-route' : 'atlas floor-plan' },
    h('header', {}, heading, below, above), note,
    h('div', { class: 'fold' }, canvas, list),
    h('footer', { class: 'row' }, back, button('Street', street),
      g.target ? button(g.trial ? 'End route' : 'Clear pin', () => pin(null), { class: 'quiet' }) : h('span', {}, 'Pick a room to pin it.')))
}

export function bearing(g: Guide): number {
  if (!g.target) return 0
  const p = g.trail?.aim ?? g.door(g.target)
  return direction(Math.atan2(p.x - g.at.x, g.at.z - p.z) - g.heading)
}
