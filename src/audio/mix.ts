import type { Effect } from './effects.ts'

/** Trim before compression, street reverb send, and one broad EQ band in Hz and dB. */
type Mix = readonly [gain: number, room: number, hz: number, db: number]

export const MIX = {
  // Leave space below the impact for the collapse that follows it.
  thud: [1.52, 0.09, 185, 2],
  putter: [1.06, .12, 346, 1.5],
  kick: [1.82, .11, 145, 3],
  roar: [1.2, .21, 970, 1],
  crunch: [1.32, 0.13, 1350, 2.5],
  glass: [1.95, 0.19, 5400, -3],
  cubes: [1.85, 0.1, 3900, -2],
  boom: [0.65, 0.34, 72, -3],
  crack: [2.5, 0.16, 950, 2],
  creak: [1.1, 0.24, 440, 2.5],
  rumble: [0.43, 0.28, 58, -4],
  door: [1.58, 0.12, 310, 2.5],
  latch: [2.1, .07, 1820, 1.5],
  hinge: [2.2, .1, 590, 1.5],
  shut: [1.72, .13, 220, 2],
  carShut: [.96, .095, 145, 2.5],
  tick: [1.68, 0.21, 860, 1.5],
  snap: [2.3, 0.09, 1800, 2],
  swish: [1.75, .065, 880, 1.5],
  slap: [2.45, 0.17, 740, 3],
  wash: [1.32, .18, 1180, 1.1],
  splash: [1.42, 0.13, 950, 2],
  trickle: [1.25, 0.08, 1150, 3],
  geyser: [0.56, 0.2, 2300, -2],
  fizz: [0.94, 0.08, 5200, -3],
  // Keep feet close and the release wide.
  step: [1.8, 0.045, 580, 2.5],
  hop: [1.25, 0.07, 350, 2],
  flop: [1.92, 0.1, 260, 3],
  grab: [1.95, 0.045, 800, 2],
  boing: [0.74, 0.17, 310, 2],
  twang: [1.16, 0.23, 320, 2],
  // Pull the edge off sustained calls, especially in a crowd.
  yelp: [0.68, 0.17, 2450, -3],
  oi: [0.65, 0.18, 1800, -2],
  meow: [0.9, 0.11, 950, 2],
  moo: [0.45, 0.24, 350, -2],
  swarm: [1.12, .12, 620, 1],
  quack: [0.68, 0.11, 1850, -2.5],
  honk: [0.59, 0.16, 1250, -2],
  horn: [0.9, 0.21, 1450, -2],
  skid: [1.15, 0.12, 2100, -2],
  siren: [0.52, 0.23, 860, -2],
  alarm: [1.48, 0.18, 4100, -3],
  whistle: [0.84, 0.19, 2450, -3],
  beep: [1.28, 0.09, 1700, -2],
  // Paper and controls should still read over falling masonry.
  paper: [2.35, 0.03, 1900, 2],
  card: [4.7, 0, 1500, 3],
  pick: [3.1, 0, 650, 3],
  stamp: [0.82, 0.04, 820, 2.5],
  typewriter: [1.16, 0.025, 2900, -2],
  coin: [1.66, 0, 4800, -3],
  cash: [1.09, 0.055, 3200, -2],
  dial: [0.8, 0, 1350, -1.5],
  adviser: [0.76, 0, 1550, 2],
  ring: [1.38, 0.08, 3300, -2.5],
  warble: [0.86, 0.12, 1250, -2],
  toll: [1.07, .245, 735, 1.5],
  foghorn: [.87, .515, 512, -1.5],
  bell: [0.47, 0.32, 190, -2.5],
  piano: [0.66, 0.23, 280, -2],
  drums: [0.74, 0.12, 130, -2],
  disco: [0.81, 0.1, 2400, -2],
  fanfare: [0.61, 0.14, 1750, -2],
  denied: [0.72, 0.12, 750, -1.5],
  found: [1.08, 0.17, 4200, -3],
} satisfies Record<Effect, Mix>

export const PLAYER = {
  plea: [1.13, 0.065, 1400, 1.5],
  scream: [0.82, 0.14, 2300, -3],
  grunt: [1.12, 0.09, 400, 2],
  tape: [0.78, 0.06, 2500, -2.5],
} satisfies Record<string, Mix>

export type { Mix }
