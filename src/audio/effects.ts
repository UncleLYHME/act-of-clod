import { HITS } from './hits.ts'
import { JINGLES } from './jingles.ts'
import { CREATURES } from './voices.ts'

export const EFFECTS = { ...HITS, ...CREATURES, ...JINGLES }
export type Effect = keyof typeof EFFECTS

/** `gap`: seconds before the same sound may start again. `room`: how much echo. `duck`: seconds the band stops for. */
interface Traits { gap: number; room: number; duck: number }
const USUAL: Traits = { gap: 0.045, room: 0.16, duck: 0 }
/** The balance: walls are louder than the people complaining about them. */
const LEVEL: Partial<Record<Effect, number>> = {
  twang: 1.4, thud: 1.8, crunch: 1.8, glass: 1.7, cubes: 1.6, crack: 2.2, snap: 2, slap: 2.6, door: 1.7, flop: 1.8, grab: 1.7, splash: 1.4, paper: 1.7, card: 3, pick: 2, coin: 1.2, boing: 1.3,
  oi: 0.75, moo: 0.7, honk: 0.65, quack: 0.7, yelp: 0.85, denied: 0.8, fanfare: 0.8, bell: 0.75, rumble: 0.8, adviser: 0.5, siren: 0.55, geyser: 0.75, trickle: 0.7,
}
export const level = (e: Effect): number => LEVEL[e] ?? 1
const DRY = { room: 0 }
const ODD: Partial<Record<Effect, Partial<Traits>>> = {
  boom: { gap: 0.09, room: 0.5, duck: 0.7 }, rumble: { gap: 0.6, room: 0.4, duck: 2.4 }, twang: { room: 0.3 }, creak: { gap: 0.5, room: 0.3 }, piano: { room: 0.35, duck: 0.6 },
  bell: { gap: 0.2, room: 0.45 }, glass: { gap: 0.06, room: 0.22 }, cubes: { gap: 0.05, room: 0.2 }, crack: { gap: 0.06, room: 0.25 }, slap: { room: 0.3 }, oi: { gap: 0.12, room: 0.25 }, yelp: { room: 0.25 }, moo: { room: 0.35 }, horn: { gap: 0.15, room: 0.3 },
  coin: { gap: 0.02, ...DRY }, stamp: { room: 0.06 }, card: DRY, pick: DRY, typewriter: { room: 0.04 }, denied: { duck: 1.6 }, fanfare: { duck: 1.6 }, found: { duck: 0.8 }, dial: DRY, adviser: { gap: 1.5, room: 0 }, disco: { gap: 0.4, duck: 1.4 },
  siren: { gap: 0.8, room: 0.35 }, alarm: { gap: 0.9, room: 0.3 }, whistle: { gap: 0.4, room: 0.3 }, skid: { gap: 0.3, room: 0.2 }, beep: { gap: 0.15, room: 0.2 }, geyser: { gap: 2, room: 0.25 }, trickle: { gap: 0.2 },
}
export const traits = (e: Effect): Traits => ({ ...USUAL, ...ODD[e] })
