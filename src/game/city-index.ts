import { morrison, type Line, type Stop as RailStop } from '../world/transit/lines.ts'
import { buildings, garages, highlights, platforms, stations, type CityStop } from './city-stops.ts'
import type { Destination, Guide } from './guide.ts'
import type { Landmark } from './places.ts'

export const sections = ['Explore', 'Trains', 'Services', 'Jobs', 'Buildings'] as const
export type Section = typeof sections[number]
export const isJob = (p: Landmark) => p.symbol === 'taxi' || p.symbol === 'ices' || p.symbol === 'post'
export const names = (p: Destination) => p.building ? 'shop' : 'icon' in p ? p.icon : p.symbol
export function sectionOf(p: Destination | null): Section {
  if (!p || p.building) return 'Explore'
  if (p.symbol === 'fuel' || p.symbol === 'repairs' || p.symbol === 'customs') return 'Services'
  if ('icon' in p) {
    if (p.platform) return 'Trains'
    if (p.listing && !highlights.includes(p)) return 'Buildings'
  } else if (isJob(p)) return 'Jobs'
  return 'Explore'
}

export function subheading(p: Destination) {
  if (p.building) return p.building.spec.name === p.name ? 'Old Town' : p.building.spec.name
  if (!('icon' in p)) {
    if (p.symbol === 'fuel') return 'Pump & Circumstance'
    if (p.symbol === 'repairs') return 'Rear End Repairs'
    if (p.symbol === 'customs') return 'Paint, parts & nitrous'
    if (!isJob(p)) return p.symbol === 'train' ? 'Garden railway · Loop' : 'Old Town'
    return p.symbol === 'taxi' ? '4 fares per round' : p.symbol === 'post' ? '5 letters per round' : '4 orders per round'
  }
  if (p.listing) return p.listing.address
  if (p.platform) {
    const { line, stop } = p.platform
    return line.name + (stop.change ? ' ↔ ' + stop.change : ' line')
  }
  return p.area
}

export function jobNote(g: Guide, a: Landmark) {
  const { post, taxi, ices } = g.town.districts
  if (a.symbol === 'post' && g.vehicle === post.van) return post.current?.name
  if (a.symbol === 'ices' && g.vehicle === ices.van) return ices.current?.name
  if (a.symbol === 'taxi' && taxi.serves(g.vehicle)) return taxi.current?.name
}

const simplify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
function searchText(p: Destination) {
  if (p.building) return simplify([p.name, p.building.spec.name, 'Old Town'].join(' '))
  const l = 'icon' in p && p.listing
  const topic = l ? [l.address, l.district, l.trade, l.kind] : []
  const other = p.symbol === 'fuel' ? 'gas gasoline petrol pumps' : p.symbol === 'repairs' ? 'mechanic garage workshop' :
    l && l.kind === 'library' ? 'books reading' : l && l.trade === 'Bookshop' ? 'bookstore books' : l && l.trade === 'Coffee house' ? 'cafe' :
    l && l.kind === 'house' ? 'home' : 'platform' in p ? 'railway station' : ''
  return simplify([p.name, p.tip, subheading(p), names(p), ...topic, other].join(' '))
}

const entries = new WeakMap<Destination, string>()

/** Keep stations in route order so the two changes are easy to find.
 * No pathfinding here. Only a single preview or the chosen pin needs it. */
export function directory(g: Guide, tab: Section, text = ''): Destination[] {
  const jobs = g.places.filter(isJob)
  const services: Destination[] = [g.fuel, ...stations, g.garage, ...garages, g.customs]
  const terms = simplify(text).split(' ').filter(Boolean)
  const distance = (p: Destination) => g.metres(p)
  if (terms.length) {
    const all: Destination[] = [...new Set<Destination>([...highlights, ...platforms, ...services, ...g.places, ...g.addresses, ...buildings])]
    const result = all.filter(p => {
      const info = entries.get(p) ?? searchText(p)
      entries.set(p, info)
      return terms.every(t => /^\d+(st|nd|rd|th)?$/.test(t) ? info.split(' ').includes(t) : info.includes(t))
    })
    const match = terms.join(' ')
    const rank = (s: Destination) => simplify(s.name) === match || simplify(subheading(s)) === match ? 0
      : simplify(s.name).includes(match) ? 1 : 2
    return result.sort((a, b) => rank(a) - rank(b) || distance(a) - distance(b))
  }
  if (tab === 'Jobs') return jobs
  if (tab === 'Trains') return platforms
  const stops: Destination[] = tab === 'Buildings' ? [...buildings] : tab === 'Explore' ? [...highlights] : services
  return stops.sort((a, b) => distance(a) - distance(b))
}

// Two north-south services meet the same cross-town line. Use the
// actual destination boards, skipping changes that amount to no ride.
export function trainAdvice(stop: CityStop, here: CityStop) {
  const to = stop.platform, from = here.platform
  if (!to || !from || to === from) return
  if (from.stop.name === to.stop.name) return 'Take the stairs to the ' + to.line.name + ' platform'
  const lines = from.line === to.line ? [from.line] : [from.line, morrison, to.line]
    .filter((l, i, all) => l !== all[i - 1])
  const change = (line: Line, other: Line): RailStop => line.stops.find(s => s.change === other.name)!
  const legs: string[] = []
  for (const [i, line] of lines.entries()) {
    const before = lines[i - 1], after = lines[i + 1]
    const start = before ? change(line, before) : from.stop
    const end = after ? change(line, after) : to.stop
    if (start === end) continue
    const board = line.stops.at(end.at > start.at ? -1 : 0)!
    legs.push(line.name + ' toward ' + board.name + (board === end ? '' : ' → ' + end.name))
  }
  return legs.join(' · ')
}
