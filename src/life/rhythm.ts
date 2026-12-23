import type { TimeId, WeatherId } from '../rules/conditions.ts'
import type { Suite } from '../world/shell.ts'

/** What sort of hour it is for everybody who lives here. Shares are 0..1. */
export interface Rhythm {
  /** Of the people who could be out: to begin with, and after a couple of minutes. */
  out: number
  later: number
  cars: number
  /** How much faster than usual people walk. */
  hurry: number
  /** Out for a run, on purpose. */
  joggers: number
  /** On the way to work. */
  commuters: number
  /** Rooms with somebody in. */
  home: Record<Suite['tenants'], number>
  /** Of people with a bed: in it. */
  asleep: number
  /** Of people in bed who get up while you watch, and of people who are up who turn in. */
  rising: number
  retiring: number
  /** Empty rooms with a light left on. */
  left: number
  shops: boolean
  stalls: boolean
  /** Of people at home: at the window, looking at the weather. */
  staring: number
}

const TIME: Record<TimeId, Rhythm> = {
  // most of the town is in bed, and none of it stays there
  morning: { out: 0.45, later: 0.85, cars: 0.9, hurry: 1.15, joggers: 0.2, commuters: 0.5, home: { flats: 0.9, hotel: 0.85, offices: 0.4, bank: 0.3, council: 0.2 }, asleep: 0.72, rising: 0.75, retiring: 0, left: 0.2, shops: true, stalls: true, staring: 0.2 },
  day: { out: 1, later: 1, cars: 1, hurry: 1, joggers: 0.07, commuters: 0.25, home: { flats: 0.6, hotel: 0.55, offices: 0.92, bank: 0.92, council: 0.85 }, asleep: 0.12, rising: 0.3, retiring: 0.02, left: 0.5, shops: true, stalls: true, staring: 0.15 },
  // everybody is on the way home
  sunset: { out: 0.8, later: 0.5, cars: 0.85, hurry: 1.05, joggers: 0.08, commuters: 0.3, home: { flats: 0.85, hotel: 0.8, offices: 0.45, bank: 0.2, council: 0.15 }, asleep: 0.12, rising: 0, retiring: 0.08, left: 0.4, shops: true, stalls: true, staring: 0.25 },
  // owls, burglars and whoever works late
  night: { out: 0.26, later: 0.18, cars: 0.35, hurry: 1.1, joggers: 0.02, commuters: 0, home: { flats: 0.94, hotel: 0.86, offices: 0.2, bank: 0.12, council: 0.1 }, asleep: 0.52, rising: 0.03, retiring: 0.35, left: 0.24, shops: false, stalls: false, staring: 0.12 },
}
/** What the weather does to that: share still out, share still driving, and how fast people get it over with. */
const WEATHER: Record<WeatherId, { out: number; cars: number; hurry: number; staring: number; stalls: boolean }> = {
  clear: { out: 1, cars: 1, hurry: 1, staring: 0, stalls: true }, fog: { out: 0.7, cars: 0.75, hurry: 0.9, staring: 0.1, stalls: true }, rain: { out: 0.4, cars: 0.9, hurry: 1.3, staring: 0.25, stalls: true },
  snow: { out: 0.5, cars: 0.55, hurry: 0.85, staring: 0.3, stalls: true }, storm: { out: 0.16, cars: 0.5, hurry: 1.55, staring: 0.4, stalls: false },
}

export function rhythm(time: TimeId, weather: WeatherId): Rhythm {
  const t = TIME[time], w = WEATHER[weather], dry = weather === 'clear' || weather === 'fog'
  const home = { ...t.home, flats: Math.min(0.96, t.home.flats + (1 - w.out) * 0.3) }
  return { ...t, home, out: t.out * w.out, later: t.later * w.out, cars: t.cars * w.cars, hurry: t.hurry * w.hurry, joggers: t.joggers * (dry ? 1 : 0.35), stalls: t.stalls && w.stalls, staring: Math.min(0.8, t.staring + w.staring) }
}

/** How likely each thing is to happen, next to the usual 1. */
const MOOD: Record<string, Partial<Record<TimeId | WeatherId, number>>> = {
  chase: { night: 1.6, storm: 0.6 }, robbery: { night: 2.2, morning: 0.6 }, robot: {}, fire: { sunset: 1.4, rain: 0.6, storm: 0.6 }, quarrel: { morning: 0.6, sunset: 1.5 },
  ducks: { rain: 2.5, night: 0.3, storm: 1.5 }, funrun: { morning: 2, night: 0, sunset: 0.6, storm: 0, snow: 0.4 }, cheese: { day: 1.4, night: 0.4 }, party: { night: 1.4, sunset: 1.8, morning: 0, rain: 0.2, storm: 0, snow: 0.4 }, powercut: { night: 2, sunset: 1.4, storm: 3, day: 0.4, morning: 0.4 },
}
export const likely = (id: string, time: TimeId, weather: WeatherId): number => (MOOD[id]?.[time] ?? 1) * (MOOD[id]?.[weather] ?? 1)
