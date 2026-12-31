import { directory, jobNote, names, sectionOf, sections, subheading, type Section } from '../game/city-index.ts'
import type { Trail } from '../game/directions.ts'
import type { Destination, Guide } from '../game/guide.ts'
import { PORTLAND } from '../world/city/portland.ts'
import { colour } from './city-base.ts'
import { CityView } from './city-view.ts'
import { button, h } from './dom.ts'
import { services } from './map-services.ts'
import { ink, key } from './pictograms.ts'

const credit = '© OpenStreetMap contributors'
const copyright = 'https://www.openstreetmap.org/copyright'
const data = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({
  credit, copyright, licence: 'https://opendatacommons.org/licenses/odbl/1-0/',
  coordinates: 'Compressed game metres east and south. Unsuitable for real navigation.',
  fields: ['x1', 'z1', 'x2', 'z2', 'street'], streets: PORTLAND,
}))

function mapTools(view: CityView) {
  const minus = button('−', () => view.zoom(.6)), plus = button('+', () => view.zoom(1 / .6))
  minus.setAttribute('aria-label', 'Zoom out')
  plus.setAttribute('aria-label', 'Zoom in')
  return h('div', { class: 'map-tools' }, minus, plus, button('Here', () => view.here()), button('Fit', () => view.home()))
}

const hints: Record<Section, string> = {
  Explore: 'Pick a place for directions. Drag the map or tap a street to zoom in.',
  Buildings: 'Tap a roof or search by street, district or trade.',
  Services: 'Choose a pump, repair bay or tuning shop.',
  Trains: 'Pin a station for directions. Change at Grand Square or Pine Park.',
  Jobs: 'Pick a job to find the vehicle. Small dots show its stops.',
}

interface Actions {
  back: HTMLButtonElement
  set(a: Destination | null): void
  resume(): void
  routes(): void
  rooms?: () => void
  trail(a: Destination): Trail | null
}

/** One sheet for both banks. Filtering and sorting use straight-line
 * distances. Only the current preview needs the full street search. */
export function cityPage(g: Guide, tabs: HTMLElement, actions: Actions) {
  const { back, set, resume, rooms, routes, trail } = actions
  const canvas = h('canvas', { 'aria-label': 'City map. Drag to pan or choose a stop in the directory.' })
  const view = new CityView(canvas, g, stop => highlight(stop), set)
  const service = services(g, !!rooms, resume, set, stop => highlight(stop, true))
  const caption = h('p', { class: 'byline', 'aria-live': 'polite' })
  const total = h('b', { 'aria-live': 'polite' })
  const list = h('ol', { class: 'directory', 'aria-label': 'City destinations' })
  const search = h('input', { type: 'search', class: 'city-search', 'aria-label': 'Search the city',
    placeholder: 'Find a place or street', autocomplete: 'off', enterkeyhint: 'go', maxlength: 80 })
  const selected = g.target ?? undefined
  const rows = new Map<Destination, HTMLButtonElement>()
  let tab = sectionOf(g.target), stops: Destination[] = [], lit: Destination | undefined, sent = 0
  const filters = sections.map(section => {
    const b = h('button', { type: 'button' }, section)
    b.addEventListener('click', () => {
      search.value = ''
      tab = section
      show()
    })
    return b
  })

  function description(a: Destination): string {
    if (service.message && a === service.garage) return service.message
    if (!g.available(a)) return a.name + ' is closed.'
    if (a.building) return subheading(a) + ' · ' + (a.visited ? 'Visited' : 'Go inside to collect a stamp')
    if ('icon' in a) {
      if (a.platform) return trail(a)?.rail?.summary ?? a.tip
      return a.area + ' · ' + a.tip
    }
    const next = jobNote(g, a)
    return next ? a.name + ' → ' + next : a.tip
  }

  function highlight(a?: Destination, reveal = false, refresh = false) {
    if (a === lit && !refresh) return
    if (lit) rows.get(lit)?.classList.remove('preview')
    lit = a
    const route = a ? trail(a) : g.trail
    if (a) {
      const row = rows.get(a)
      row?.classList.add('preview')
      const value = row?.querySelector('small')
      if (value && route) value.textContent = route.metres + ' m'
    }
    view.preview(a, route, reveal)
    const focus = a ?? (selected && stops.includes(selected) ? selected : undefined)
    caption.textContent = focus ? description(focus) : service.message || hints[tab]
  }

  function add(a: Destination) {
    const open = g.available(a), picked = a === selected
    const icon = h('b', { class: 'map-symbol' }, key(names(a)))
    icon.style.backgroundColor = !open ? '#696965' : 'icon' in a ? colour(a) : ink(names(a))
    const note = a.building || 'icon' in a ? undefined : jobNote(g, a)
    const route = picked && open ? trail(a) : null
    // The full itinerary folds away on short phones. The pinned row
    // always has room for the next boarding or transfer instruction.
    const detail = route?.rail ? subheading(a) + ' · ' + route.rail.hint : note ? 'Next · ' + note : subheading(a)
    const name = h('span', {}, a.name, h('em', {}, detail))
    const metres = route?.metres
    const distance = !open ? 'Closed' : metres === undefined ? '≈' + g.metres(a) + ' m' : metres + ' m'
    const b = h('button', { type: 'button', disabled: !open, 'aria-pressed': String(picked) },
      icon, name, h('small', {}, distance))
    rows.set(a, b)
    b.addEventListener('click', () => set(a))
    b.addEventListener('focus', () => {
      b.scrollIntoView({ block: 'nearest' })
      highlight(a, true)
    })
    b.addEventListener('blur', () => highlight())
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') highlight(a, true) })
    list.append(h('li', {}, b))
  }

  function more() {
    const start = sent
    sent = Math.min(stops.length, sent + 40)
    for (let i = start; i < sent; ++i) add(stops[i]!)
    if (sent >= stops.length) return
    const row = h('li', {})
    const b = h('button', { type: 'button', class: 'more' }, 'Show more · ' + (stops.length - sent))
    b.addEventListener('click', () => {
      const next = sent
      row.remove()
      more()
      const first = stops.slice(next, sent).find(a => g.available(a))
      if (first) rows.get(first)?.focus({ preventScroll: true })
    })
    row.append(b)
    list.append(row)
  }

  function show() {
    const query = search.value.trim()
    filters.forEach((b, i) => b.setAttribute('aria-pressed', String(!query && sections[i] === tab)))
    stops = directory(g, tab, query)
    // An Old Town visit can be pinned from either bank. Keep its
    // actual stamp-book entry, even when opening the larger sheet.
    if (selected && !query && tab !== 'Trains' && sectionOf(selected) === tab)
      stops = [selected, ...stops.filter(p => p !== selected)]
    total.textContent = !query && tab === 'Trains' ? stops.length + ' platforms' :
      stops.length + (stops.length === 1 ? ' stop' : ' stops')
    rows.clear()
    list.replaceChildren()
    sent = 0
    more()
    if (!sent) list.append(h('li', { class: 'no-stops' }, 'No stops found. Try a street or a shorter name.'))
    list.scrollTop = 0
    if (!query && selected && rows.has(selected)) {
      queueMicrotask(() => rows.get(selected)?.scrollIntoView({ block: 'nearest' }))
    }
    view.show(tab, stops, !!query)
    highlight(query && stops.length === 1 ? stops[0] : undefined, false, true)
  }
  list.addEventListener('pointerleave', () => highlight())
  search.addEventListener('input', show)
  search.addEventListener('keydown', e => {
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Escape' && !search.value) return
    // M, slash, digits and Enter are also game shortcuts.
    e.stopPropagation()
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault()
      if (stops[0] && !e.repeat && g.available(stops[0])) set(stops[0])
    }
  })
  const clear = button('Clear pin', () => set(null), { class: 'quiet' })
  clear.hidden = !g.target
  show()
  return h('section', { class: 'atlas survey city-map' },
    h('header', {}, h('h2', {}, 'City map'), tabs, total),
    h('div', { class: 'city-filters', role: 'group', 'aria-label': 'Show on map' }, ...filters),
    h('div', { class: 'fold' },
      h('div', { class: 'city-paper' }, canvas, mapTools(view),
        h('div', { class: 'map-credit' },
          h('a', { href: copyright, target: '_blank', rel: 'noopener noreferrer' }, credit), h('span', {}, '·'),
          h('a', { href: data, download: 'lower-premium-streets.json' }, 'Data'))),
      h('div', { class: 'city-lookup' }, search, caption, list)),
    h('footer', { class: 'row' }, back, ...service.buttons, rooms && button('Rooms', rooms),
      button('Routes', routes, { class: 'routes-button' }), clear,
      !rooms && h('span', {}, 'Solid line to drive, dots to walk.')))
}
