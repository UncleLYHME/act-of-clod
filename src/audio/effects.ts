import { LATCHES } from './latches.ts'
import { RAIL_SOUNDS } from './rail.ts'
import { COACHWORK } from './coachwork.ts'
import { HITS } from './hits.ts'
import { JINGLES } from './jingles.ts'
import { CREATURES } from './voices.ts'

export const EFFECTS = { ...HITS, ...COACHWORK, ...RAIL_SOUNDS, ...LATCHES, ...CREATURES, ...JINGLES }
export type Effect = keyof typeof EFFECTS

/** Minimum interval between repeats, and how long to quiet the band, in seconds. */
const GAP: Partial<Record<Effect, number>> = {
  crumple: .139, scrape: .25, boom: 0.11, rumble: 0.85, creak: 0.6, bell: 0.35, glass: 0.08, cubes: 0.075,
  crack: 0.065, oi: 0.18, yelp: 0.14, moo: 0.45, swarm: 0.4, quack: 0.15, honk: 0.16,
  horn: 0.25, coin: 0.02, adviser: 1.5, disco: 0.4, siren: 0.8, alarm: 0.9,
  whistle: 0.4, skid: 0.3, beep: 0.15, geyser: 2, trickle: 0.2,
}
const DUCK: Partial<Record<Effect, number>> = {
  boom: 0.7, rumble: 2.4, piano: 0.6, denied: 1.6, fanfare: 1.6, found: 0.8, disco: 1.4,
}
export const traits = (e: Effect) => ({ gap: GAP[e] ?? 0.045, duck: DUCK[e] ?? 0 })
