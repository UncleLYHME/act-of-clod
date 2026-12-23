import type { Cover } from './cover.ts'

/** Everything a finished fling can be judged on. */
export interface FlingFacts {
  total: number
  bestChain: number
  hardest: number
  partsHurt: number
  airTime: number
  height: number
  distance: number
  /** Rooms entered without knocking. */
  rooms: number
  doors: number
  signs: number
  /** Explosions, including your own. */
  blasts: number
  /** Times somebody hit back. */
  slaps: number
  /** Buildings brought down. */
  felled: number
  /** Things hit, counted per cover. */
  covers: ReadonlyMap<Cover, number>
  /** Named moments reported by the town: 'bell', 'doughnut', 'blimp', ... */
  marks: ReadonlySet<string>
}

export interface Clause {
  id: string
  title: string
  hint: string
  met(f: FlingFacts): boolean
}

const hits = (f: FlingFacts, c: Cover): number => f.covers.get(c) ?? 0

/** Permanent goals. They pay a one-off bonus and give the town a reason to be explored. */
export const CLAUSES: readonly Clause[] = [
  { id: 'bell', title: 'For Whom It Tolls', hint: 'Ring the clock tower bell with your body', met: (f) => f.marks.has('bell') },
  { id: 'doughnut', title: 'Hole in One', hint: 'Fly through the giant doughnut', met: (f) => f.marks.has('doughnut') },
  { id: 'office', title: 'Open-Plan Office', hint: 'Go in one side of the office and out of the other', met: (f) => f.marks.has('office') },
  { id: 'pane', title: 'Pane and Suffering', hint: 'Find the two men carrying a sheet of glass', met: (f) => f.marks.has('pane') },
  { id: 'piano', title: 'Forte', hint: 'Bring down the grand piano', met: (f) => f.marks.has('piano') },
  { id: 'blimp', title: 'Company Airship', hint: 'Grab hold of the blimp', met: (f) => f.marks.has('blimp') },
  { id: 'tram', title: 'Fare Dodger', hint: 'Cling to the tram for three seconds', met: (f) => f.marks.has('tram') },
  { id: 'duck', title: 'Bath Time', hint: 'Bounce off the fountain duck', met: (f) => f.marks.has('duck') },
  { id: 'geyser', title: 'Water Damage', hint: 'Be in the fountain when it goes off', met: (f) => f.marks.has('geyser') },
  { id: 'robot', title: 'Factory Reset', hint: 'Switch off the robot that is not following instructions', met: (f) => f.marks.has('robot') },
  { id: 'arrest', title: 'Citizen\'s Arrest', hint: 'Get in the way of somebody the police are after', met: (f) => f.marks.has('arrest') },
  { id: 'rescue', title: 'Uninvited Hero', hint: 'Land in a flat that is on fire', met: (f) => f.marks.has('rescue') },
  { id: 'fireworks', title: 'Duty of Care', hint: 'Set off the fireworks van', met: (f) => f.marks.has('fireworks') },
  { id: 'demolition', title: 'Structural Survey', hint: 'Bring down a whole building', met: (f) => f.felled >= 1 },
  { id: 'dominoes', title: 'Neighbourhood Watch', hint: 'Bring down two buildings in one fling', met: (f) => f.felled >= 2 },
  { id: 'burglar', title: 'Unannounced Visit', hint: 'Get into 3 rooms in one fling', met: (f) => f.rooms >= 3 },
  { id: 'gold', title: 'Bullion Dollar Baby', hint: 'Disturb the gold in the Old Bank', met: (f) => f.marks.has('gold') },
  { id: 'ripple', title: 'Ripple Effect', hint: 'Cause 8 explosions in one fling', met: (f) => f.blasts >= 8 },
  { id: 'slapped', title: 'Road Rage', hint: 'Get slapped 4 times by people you have upset', met: (f) => f.slaps >= 4 },
  { id: 'chain', title: 'Unforeseeable Chain of Events', hint: 'Link 10 objects in one chain', met: (f) => f.bestChain >= 10 },
  { id: 'motor', title: 'No Claims Bonus', hint: 'Hit 4 vehicles in one fling', met: (f) => hits(f, 'motor') >= 4 },
  { id: 'crowd', title: 'Meet the Public', hint: 'Involve 8 third parties', met: (f) => hits(f, 'people') >= 8 },
  { id: 'parts', title: 'Full Set', hint: 'Hurt all eleven body parts', met: (f) => f.partsHurt >= 11 },
  { id: 'air', title: 'Business Class', hint: 'Stay airborne for 8 seconds', met: (f) => f.airTime >= 8 },
  { id: 'big', title: 'Premium Customer', hint: 'Claim $50,000 in one fling', met: (f) => f.total >= 50000 },
]

export const CLAUSE_BONUS = 1500

export const newlyMet = (f: FlingFacts, done: ReadonlySet<string>): Clause[] => CLAUSES.filter((c) => !done.has(c.id) && c.met(f))
