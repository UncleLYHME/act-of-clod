import type { Mood } from '../gfx/lights.ts'
import type { ItemKey } from '../world/rooms/items.ts'
import type { Act } from './acts.ts'
import type { Prop } from './body.ts'
import type { Order } from './looks.ts'

/** What somebody does with a piece of furniture. `on` it, in `front` of it, or `behind` it. */
export interface Job {
  act: Act
  where: 'on' | 'front' | 'behind'
  /** What it says on the claim. */
  name: string
  /** How far off the floor, for things you get on. */
  lift?: number
  lie?: boolean
  /** Sat across it, rather than facing the way it does. */
  side?: boolean
  prop?: Prop
  order?: Order
  mood?: Mood
}
const COOK: Order = { hat: 'chef', garment: 'apron' }, GYM: Order = { garment: 'none', hat: 'none', shorts: true, fit: 0.9 }, BED: Order = { wear: 'bed' }

/** Not everything in a room is for something. What is not on this list is only there to be walked round. */
export const JOBS: Partial<Record<ItemKey, Job>> = {
  bed: { act: 'sleep', where: 'on', lift: 0, lie: true, name: 'Somebody asleep', order: BED, mood: 'off' },
  waterbed: { act: 'sleep', where: 'on', lift: 0, lie: true, name: 'Somebody asleep, floating', order: BED, mood: 'off' },
  fourposter: { act: 'sleep', where: 'on', lift: 0, lie: true, name: 'Somebody asleep, expensively', order: BED, mood: 'candle' },
  bunk: { act: 'sleep', where: 'on', lift: 0, lie: true, name: 'Somebody on the bottom bunk', order: BED, mood: 'off' },
  nappod: { act: 'sleep', where: 'on', lift: 0, lie: true, name: 'Somebody on a "conference call"', order: { wear: 'office' }, mood: 'off' },
  coffin: { act: 'sleep', where: 'on', lift: -0.1, lie: true, name: 'Somebody trying it for size', mood: 'candle' },
  sofa: { act: 'sit', where: 'on', lift: 0.07, name: 'Somebody on a sofa' },
  armchair: { act: 'read', where: 'on', lift: 0.07, name: 'Somebody in an armchair', prop: 'paper', mood: 'lamp' },
  throne: { act: 'slump', where: 'on', lift: 0.16, name: 'Somebody on a throne', order: { hat: 'crown', garment: 'gown' } },
  loo: { act: 'read', where: 'on', lift: 0.07, name: 'Somebody on the loo', prop: 'paper' },
  goldloo: { act: 'read', where: 'on', lift: 0.07, name: 'Somebody on the gold loo', prop: 'paper', order: { hat: 'top' } },
  deckchair: { act: 'slump', where: 'on', lift: 0, name: 'Somebody on holiday', order: { hat: 'sun', shorts: true, garment: 'none' } },
  bath: { act: 'bathe', where: 'on', lift: -0.22, side: true, name: 'Somebody in the bath', order: { hat: 'none', garment: 'none' } },
  hottub: { act: 'bathe', where: 'on', lift: -0.18, name: 'Somebody in the hot tub', order: { hat: 'party', garment: 'none' }, mood: 'party' },
  ballpit: { act: 'hail', where: 'on', lift: 0, name: 'Grown adult in a ball pit' },
  horse: { act: 'cheer', where: 'on', lift: 0.42, name: 'Grown adult on a rocking horse' },
  cow: { act: 'cheer', where: 'on', lift: 0.95, name: 'Somebody riding a cow', order: { hat: 'sun' } },
  dinghy: { act: 'cheer', where: 'on', lift: 0.05, name: 'Somebody lost at sea' },
  ergoball: { act: 'sit', where: 'on', lift: 0.44, name: 'Somebody with good posture' },
  trampoline: { act: 'jumps', where: 'on', lift: 0.5, name: 'Somebody on a trampoline', order: GYM },
  treadmill: { act: 'jog', where: 'on', lift: 0.2, name: 'Somebody getting nowhere', order: GYM },
  weights: { act: 'lift', where: 'front', name: 'Somebody very strong', order: { ...GYM, build: 4 } },
  punchbag: { act: 'box', where: 'front', name: 'Somebody with issues', order: GYM },
  bear: { act: 'box', where: 'front', name: 'Somebody fighting a stuffed bear', order: GYM },
  oven: { act: 'cook', where: 'front', name: 'Somebody making dinner', prop: 'spoon', order: { garment: 'apron' } },
  cauldron: { act: 'cook', where: 'front', name: 'Somebody making soup', prop: 'spoon', order: { hat: 'top', garment: 'gown' }, mood: 'candle' },
  feast: { act: 'drink', where: 'behind', name: 'Somebody eating for two', prop: 'mug' },
  dining: { act: 'drink', where: 'behind', name: 'Somebody having supper', prop: 'mug', mood: 'candle' },
  fridge: { act: 'scratch', where: 'front', name: 'Somebody looking in the fridge', order: { wear: 'home' }, mood: 'lamp' },
  washer: { act: 'peer', where: 'front', name: 'Somebody watching the washing' },
  laundry: { act: 'toss', where: 'front', name: 'Somebody doing the laundry' },
  desk: { act: 'type', where: 'front', name: 'Somebody working late', order: { wear: 'office' } },
  typists: { act: 'type', where: 'front', name: 'Somebody typing', order: { wear: 'office' } },
  boardroom: { act: 'present', where: 'behind', name: 'Somebody in a meeting', order: { wear: 'office', garment: 'tie' } },
  whiteboard: { act: 'present', where: 'front', name: 'Somebody with a strategy', order: { wear: 'office', garment: 'tie' } },
  podium: { act: 'present', where: 'behind', name: 'Public speaker', order: { garment: 'tie' } },
  copier: { act: 'bang', where: 'front', name: 'Somebody fixing the copier', order: { wear: 'office' } },
  vending: { act: 'bang', where: 'front', name: 'Somebody owed a chocolate bar', order: { wear: 'office' } },
  servers: { act: 'scratch', where: 'front', name: 'Somebody from IT', prop: 'mug', order: { wear: 'office', hat: 'headphones' }, mood: 'cool' },
  phonebank: { act: 'call', where: 'front', name: 'Somebody on hold', prop: 'phone', order: { wear: 'office' } },
  cooler: { act: 'drink', where: 'front', name: 'Somebody at the water cooler', prop: 'mug', order: { wear: 'office' } },
  coffee: { act: 'drink', where: 'front', name: 'Somebody on their ninth coffee', prop: 'mug', order: { wear: 'office' } },
  cabinet: { act: 'peer', where: 'front', name: 'Somebody filing', order: { wear: 'office' } },
  papers: { act: 'bang', where: 'front', name: 'Somebody behind on the paperwork', order: { wear: 'office' } },
  redtape: { act: 'bang', where: 'front', name: 'Somebody cutting red tape' },
  bigstamp: { act: 'bang', where: 'front', name: 'Somebody approving things' },
  planning: { act: 'peer', where: 'front', name: 'Town planner', order: { hat: 'glasses' } },
  ballot: { act: 'read', where: 'front', name: 'Undecided voter', prop: 'paper' },
  globe: { act: 'point', where: 'front', name: 'Somebody planning a holiday' },
  gong: { act: 'bang', where: 'front', name: 'Somebody with a gong', prop: 'mallet' },
  safe: { act: 'peer', where: 'front', name: 'Somebody who forgot the code' },
  hoard: { act: 'flex', where: 'behind', name: 'Somebody rich', order: { hat: 'top' } },
  slots: { act: 'bang', where: 'front', name: 'Somebody due a win' },
  arcade: { act: 'bang', where: 'front', name: 'Local high scorer', mood: 'telly' },
  roulette: { act: 'toss', where: 'behind', name: 'Croupier', order: { garment: 'tie' } },
  easel: { act: 'paint', where: 'front', name: 'Artist at work', prop: 'brush', order: { garment: 'apron' } },
  telescope: { act: 'peer', where: 'behind', name: 'Astronomer, supposedly', mood: 'off' },
  upright: { act: 'music', where: 'front', name: 'Pianist' },
  drums: { act: 'music', where: 'behind', name: 'Drummer, unfortunately' },
  gramophone: { act: 'twist', where: 'front', name: 'Somebody dancing alone' },
  speaker: { act: 'dance', where: 'front', name: 'Somebody dancing alone' },
  disco: { act: 'disco', where: 'front', name: 'Dancing queen', mood: 'party' },
  bookcase: { act: 'read', where: 'front', name: 'Somebody reading', prop: 'paper', mood: 'lamp' },
  bookpile: { act: 'read', where: 'front', name: 'Somebody reading', prop: 'paper', mood: 'lamp' },
  tank: { act: 'gawp', where: 'front', name: 'Somebody watching the fish' },
  parrot: { act: 'argue', where: 'front', name: 'Somebody losing to a parrot' },
  robot: { act: 'argue', where: 'front', name: 'Somebody arguing with a robot' },
  statue: { act: 'scratch', where: 'front', name: 'Somebody who does not get it' },
  pool: { act: 'play', where: 'front', name: 'Pool shark', prop: 'broom' },
  pingpong: { act: 'play', where: 'front', name: 'Table tennis champion', order: GYM },
  railway: { act: 'cheer', where: 'behind', name: 'Train driver', order: { hat: 'cap' } },
  cake: { act: 'cheer', where: 'front', name: 'Birthday guest', order: { hat: 'party' }, mood: 'candle' },
  jelly: { act: 'peer', where: 'front', name: 'Somebody suspicious of jelly' },
  candles: { act: 'sulk', where: 'behind', name: 'Somebody having a seance', order: { garment: 'gown' }, mood: 'candle' },
  crystal: { act: 'present', where: 'behind', name: 'Fortune teller', order: { garment: 'scarf' }, mood: 'candle' },
  ghost: { act: 'cower', where: 'front', name: 'Somebody seeing things', order: BED, mood: 'dodgy' },
  mummy: { act: 'cower', where: 'front', name: 'Somebody seeing things', mood: 'dodgy' },
  dino: { act: 'hail', where: 'front', name: 'Somebody shouting at a dinosaur' },
  tesla: { act: 'cheer', where: 'front', name: 'Mad scientist', order: { hat: 'glasses', garment: 'gown' }, mood: 'dodgy' },
  brain: { act: 'present', where: 'front', name: 'Mad scientist', order: { hat: 'glasses', garment: 'gown' }, mood: 'cool' },
  sawbox: { act: 'present', where: 'behind', name: 'Magician', order: { hat: 'top', garment: 'coat' } },
  still: { act: 'drink', where: 'front', name: 'Home brewer', prop: 'mug' },
  xmas: { act: 'gawp', where: 'front', name: 'Somebody shaking presents' },
  // shops
  till: { act: 'type', where: 'behind', name: 'Shopkeeper', order: { garment: 'apron' } },
  counter: { act: 'present', where: 'behind', name: 'Shopkeeper', order: { garment: 'apron' } },
  bar: { act: 'toss', where: 'behind', name: 'Bartender', order: { garment: 'tie' } },
  mixer: { act: 'cook', where: 'front', name: 'Baker', prop: 'spoon', order: COOK },
  pizzaoven: { act: 'toss', where: 'front', name: 'Pizza chef', prop: 'pan', order: COOK },
  fishcounter: { act: 'present', where: 'behind', name: 'Fishmonger', order: { garment: 'apron' } },
  flowers: { act: 'peer', where: 'front', name: 'Florist', order: { garment: 'apron' } },
  suitrail: { act: 'scratch', where: 'front', name: 'Difficult customer' },
  shoes: { act: 'scratch', where: 'front', name: 'Difficult customer' },
  engine: { act: 'bang', where: 'front', name: 'Mechanic', prop: 'mallet', order: { garment: 'dungarees' } },
}
/** Things two people can be sat on, a telly apart. */
export const SOFTS: ReadonlySet<ItemKey> = new Set<ItemKey>(['sofa', 'armchair', 'deckchair', 'throne'])
