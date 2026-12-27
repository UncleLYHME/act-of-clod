import { money } from '../core/math.ts'
import type { Guide } from '../game/guide.ts'
import { closed } from '../game/trial.ts'
import { stopwatch } from '../rules/routes.ts'
import { button, h } from './dom.ts'

/** Choosing a route is free. The first door starts the clock. */
export function routesPage(g: Guide, back: HTMLButtonElement, resume: () => void, street: () => void): HTMLElement {
  const choices = g.courses.map(course => {
    const { route, stops } = course, best = g.best(route)
    const path = stops.map(({ address, room }, i) => i && room ? `Room ${room.number}` : address.name).join(' → ')
    const shut = stops.some(closed)
    const reward = shut ? 'Closed for repairs' : best ? `Best ${stopwatch(best)}` : `First finish ${money(route.fee)}`
    const b = h('button', { type: 'button', class: 'choice', 'data-route': route.id, disabled: shut },
      h('strong', {}, route.name), h('span', {}, path), h('b', {}, reward))
    b.addEventListener('click', () => { g.start(course); resume() })
    return b
  })
  return h('section', { class: 'atlas routes' },
    h('header', {}, h('h2', {}, 'Timed routes'), h('b', {}, `${g.courses.filter(c => g.best(c.route)).length} / ${g.courses.length}`)),
    h('p', { class: 'byline' }, 'Walk into the first stop to start the clock. Follow the pins in order.'),
    h('div', { class: 'stops' }, ...choices),
    h('footer', { class: 'row' }, back, button('Street', street), h('span', {}, 'Beat your best time on each route.')))
}
