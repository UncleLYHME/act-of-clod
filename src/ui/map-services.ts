import { nearestFuel, nearestGarage, type Stop } from '../game/city-stops.ts'
import type { Guide } from '../game/guide.ts'
import { button } from './dom.ts'
import { key } from './pictograms.ts'

export function services(g: Guide, inside: boolean, resume: () => void, set: (a: Stop) => void,
  highlight: (a?: Stop) => void) {
  const wreck = !g.trial && g.recovery.offer
  const yard = wreck && g.town.garages.dispatch(wreck)
  const blocked = !!wreck && !yard
  const message = blocked ? 'Clear the repair bay before calling a tow.'
    : wreck && wreck.spec.axles?.tank?.empty ? 'Free tow and a quarter tank at the garage.'
    : yard ? 'Tow to ' + yard.name + ' for free.' : ''
  const garage = nearestGarage(g), pump = nearestFuel(g)
  const symbol = g.target && !g.target.building ? g.target.symbol : null
  const repairs = wreck ? button(blocked ? 'Bay busy' : 'Call tow', () => {
    if (g.requestTow(wreck)) resume()
  }, { class: 'repairs-button dispatch' }) :
    g.showGarage && symbol !== 'repairs' ? button('Repairs', () => set(garage), { class: 'repairs-button' }) : null
  const fuel = !g.trial && !inside && symbol !== 'fuel' && (!g.vehicle || g.vehicle.spec.axles?.tank)
    ? button(g.available(pump) ? 'Fuel' : 'Closed', () => set(pump), { class: 'fuel-button' }) : null
  const customs = !g.trial && !inside && !wreck && g.target !== g.customs
    ? button('Tune', () => set(g.customs), { class: 'customs-button' }) : null
  for (const [b, stop] of [[repairs, garage], [fuel, pump], [customs, g.customs]] as const) {
    if (!b) continue
    b.disabled = stop === garage ? blocked : !g.available(stop)
    if (b.disabled && stop === pump) b.setAttribute('aria-label', 'Petrol station closed')
    b.prepend(key(b === repairs ? 'repairs' : b === fuel ? 'fuel' : 'customs'))
    b.addEventListener('focus', () => highlight(stop))
    b.addEventListener('blur', () => highlight())
    b.addEventListener('pointerenter', () => highlight(stop))
    b.addEventListener('pointerleave', () => highlight())
  }
  return { buttons: [repairs, fuel, customs], message, garage }
}
