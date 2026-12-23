import type { Gear } from './gear.ts'
import type { PersonId } from './people.ts'

export const SLOTS = ['hair', 'eyes', 'hat', 'body', 'feet', 'back'] as const
export type Slot = (typeof SLOTS)[number]
export const SLOT_NAMES: Record<Slot, string> = { hair: 'Hair', eyes: 'Eyewear', hat: 'Hats', body: 'Armour', feet: 'Footwear', back: 'Flight' }

export interface Item {
  id: string
  /** Whose shop it is in. Nobody borrows. */
  who: PersonId
  slot: Slot
  name: string
  price: number
  text: string
  does?: Partial<Gear>
}

export const ITEMS: readonly Item[] = [
  { id: 'bald', who: 'gary', slot: 'hair', name: 'Nothing At All', price: 2000, text: 'Aerodynamic. Honest.' },
  { id: 'toupee', who: 'gary', slot: 'hair', name: 'Toupee, Crooked', price: 6000, text: 'Nobody will notice.' },
  { id: 'mullet', who: 'gary', slot: 'hair', name: 'Mullet', price: 18000, text: 'Claims in the front, party in the back.' },
  { id: 'quiff', who: 'gary', slot: 'hair', name: 'Quiff Pro Quo', price: 24000, text: 'Rock, roll, and roll, and roll.' },
  { id: 'reading', who: 'gary', slot: 'eyes', name: 'Reading Glasses', price: 4000, text: 'For the small print.' },
  { id: 'shades', who: 'gary', slot: 'eyes', name: 'Plausible Deniability', price: 20000, text: 'You saw nothing.' },
  { id: 'cone', who: 'gary', slot: 'hat', name: 'Traffic Cone', price: 8000, text: 'Found it. Kept it.' },
  { id: 'saucepan', who: 'gary', slot: 'hat', name: 'Saucepan', price: 26000, text: 'Injuries build up 15% slower.', does: { soft: 0.85 } },
  { id: 'crown', who: 'gary', slot: 'hat', name: 'Crown', price: 500000, text: 'Every payout is 10% bigger. Because.', does: { tip: 0.1 } },
  { id: 'cardboard', who: 'gary', slot: 'body', name: 'Cardboard Armour', price: 10000, text: 'Injuries build up 10% slower. This way up.', does: { soft: 0.9 } },
  { id: 'hivis', who: 'gary', slot: 'body', name: 'Hi-Vis Vest', price: 22000, text: 'So they see you coming. Steer 5% better.', does: { steer: 1.05 } },
  { id: 'skates', who: 'gary', slot: 'feet', name: 'Roller Skates', price: 32000, text: 'Launch 4% faster.', does: { boost: 1.04 } },
  { id: 'cape', who: 'gary', slot: 'back', name: 'Bath Towel Cape', price: 40000, text: 'Steer 15% better, look 100% better.', does: { steer: 1.15 } },

  { id: 'rinse', who: 'nana', slot: 'hair', name: 'Blue Rinse', price: 5000, text: 'Set on Tuesday. Will not move until Friday.' },
  { id: 'beehive', who: 'nana', slot: 'hair', name: 'Beehive', price: 28000, text: 'Occupied.' },
  { id: 'rainbow', who: 'nana', slot: 'hair', name: 'Clown Perm', price: 45000, text: 'The hairdresser retired the same day.' },
  { id: 'monocle', who: 'nana', slot: 'eyes', name: 'Monocle', price: 15000, text: 'Falls out when surprised. You will be.' },
  { id: 'stars', who: 'nana', slot: 'eyes', name: 'Star Quality', price: 30000, text: 'You were always going to see stars.' },
  { id: 'chicken', who: 'nana', slot: 'hat', name: 'Rubber Chicken', price: 16000, text: 'It is called Kevin.' },
  { id: 'teacosy', who: 'nana', slot: 'hat', name: 'Tea Cosy', price: 34000, text: 'Injuries build up 20% slower.', does: { soft: 0.8 } },
  { id: 'knit', who: 'nana', slot: 'body', name: 'Chain Mail, Knitted', price: 48000, text: 'Go through walls 10% easier. Hand wash.', does: { breach: 0.9 } },
  { id: 'bubble', who: 'nana', slot: 'body', name: 'Bubble Wrap', price: 65000, text: 'Injuries build up 35% slower.', does: { soft: 0.65 } },
  { id: 'slippers', who: 'nana', slot: 'feet', name: 'Bunny Slippers', price: 22000, text: 'Flops are 15% stronger. Hop.', does: { spring: 1.15 } },
  { id: 'brolly', who: 'nana', slot: 'back', name: 'Practically Perfect Umbrella', price: 140000, text: 'Fall another 25% slower.', does: { glide: 0.25 } },

  { id: 'mohawk', who: 'dusty', slot: 'hair', name: 'Mohawk', price: 14000, text: 'HR has been informed.' },
  { id: 'afro', who: 'dusty', slot: 'hair', name: 'The Full Globe', price: 32000, text: 'Not rated for impact, sadly.' },
  { id: 'patch', who: 'dusty', slot: 'eyes', name: 'Eye Patch', price: 9000, text: 'Halves what you see coming.' },
  { id: 'goggles', who: 'dusty', slot: 'eyes', name: 'Pilot Goggles', price: 38000, text: 'Steer 20% better.', does: { steer: 1.2 } },
  { id: 'propeller', who: 'dusty', slot: 'hat', name: 'Propeller Cap', price: 48000, text: 'Steer 30% better.', does: { steer: 1.3 } },
  { id: 'viking', who: 'dusty', slot: 'hat', name: 'Viking Helmet', price: 85000, text: 'Go through walls 15% easier.', does: { breach: 0.85 } },
  { id: 'mat', who: 'dusty', slot: 'body', name: 'Crash Mat', price: 42000, text: 'Injuries build up 25% slower.', does: { soft: 0.75 } },
  { id: 'plate', who: 'dusty', slot: 'body', name: 'Knight\'s Breastplate', price: 160000, text: 'Go through walls 25% easier.', does: { breach: 0.75, soft: 0.9 } },
  { id: 'springs', who: 'dusty', slot: 'feet', name: 'Spring Boots', price: 95000, text: 'Flops are 40% stronger.', does: { spring: 1.4 } },
  { id: 'rocket', who: 'dusty', slot: 'back', name: 'Second-Hand Rocket', price: 280000, text: 'Launch 12% faster. One extra tantrum.', does: { boost: 1.12, tantrums: 1 } },

  { id: 'mop', who: 'unit', slot: 'hair', name: 'Mop', price: 6000, text: 'Slightly damp.' },
  { id: 'brush', who: 'unit', slot: 'hair', name: 'Scrubbing Brush', price: 18000, text: 'A number two, all over.' },
  { id: 'cinema', who: 'unit', slot: 'eyes', name: '3D Glasses', price: 12000, text: 'The town is already in 3D.' },
  { id: 'visor', who: 'unit', slot: 'eyes', name: 'Targeting Visor', price: 55000, text: 'Steer 25% better.', does: { steer: 1.25 } },
  { id: 'bucket', who: 'unit', slot: 'hat', name: 'Bucket', price: 15000, text: 'Injuries build up 10% slower. Echoes.', does: { soft: 0.9 } },
  { id: 'beacon', who: 'unit', slot: 'hat', name: 'Warning Light', price: 40000, text: 'Warns people about you. Paid 4% more.', does: { tip: 0.04 } },
  { id: 'door', who: 'unit', slot: 'body', name: 'Fridge Door', price: 45000, text: 'Go through walls 10% easier. Holds a shopping list.', does: { breach: 0.9 } },
  { id: 'boiler', who: 'unit', slot: 'body', name: 'Boiler Plate', price: 150000, text: 'Go through walls 25% easier.', does: { breach: 0.75, soft: 0.9 } },
  { id: 'flippers', who: 'unit', slot: 'feet', name: 'Flippers', price: 28000, text: 'Steer 15% better.', does: { steer: 1.15 } },
  { id: 'wings', who: 'unit', slot: 'back', name: 'Cardboard Wings', price: 130000, text: 'Fall 25% slower.', does: { glide: 0.25 } },
  { id: 'fan', who: 'unit', slot: 'back', name: 'Desk Fan, Large', price: 220000, text: 'Launch 10% faster. Three settings, all of them off.', does: { boost: 1.1 } },
]
export const shelf = (who: PersonId): readonly Item[] => ITEMS.filter((i) => i.who === who)
